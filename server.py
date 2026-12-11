import asyncio
import io
import os
import threading
import queue
from collections import OrderedDict
from flask import Flask, request, jsonify, send_file, send_from_directory, Response, stream_with_context
from flask_cors import CORS
import edge_tts
from nlp_engine import get_nlp_prosody

app = Flask(__name__, static_folder=".", static_url_path="")
CORS(app)

# Persistent background asyncio event loop running in a dedicated thread
# Eliminates per-request event loop creation overhead for fast multi-threaded TTS.
_bg_loop = asyncio.new_event_loop()


def _start_bg_loop(loop: asyncio.AbstractEventLoop):
    asyncio.set_event_loop(loop)
    loop.run_forever()


_loop_thread = threading.Thread(target=_start_bg_loop, args=(_bg_loop,), daemon=True)
_loop_thread.start()


def run_async(coro):
    """Submit an async coroutine to the persistent background event loop."""
    return asyncio.run_coroutine_threadsafe(coro, _bg_loop).result()


# In-memory caches for instant responses
_VOICES_CACHE = None
_VOICES_LOCK = threading.Lock()
_AUDIO_CACHE: OrderedDict[tuple, bytes] = OrderedDict()
_AUDIO_CACHE_LOCK = threading.Lock()
_MAX_AUDIO_CACHE = 64

TONE_PRESETS = {
    "neutral": {"rate": "+0%", "pitch": "+0Hz", "volume": "+0%"},
    "calm": {"rate": "-12%", "pitch": "-15Hz", "volume": "-5%"},
    "warm": {"rate": "-6%", "pitch": "-5Hz", "volume": "+0%"},
    "professional": {"rate": "+2%", "pitch": "-8Hz", "volume": "+5%"},
    "energetic": {"rate": "+14%", "pitch": "+18Hz", "volume": "+10%"},
    "dramatic": {"rate": "-10%", "pitch": "-22Hz", "volume": "+8%"},
    "cheerful": {"rate": "+8%", "pitch": "+12Hz", "volume": "+5%"},
}


@app.route("/")
def index():
    return send_from_directory(".", "index.html")


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "engine": "edge-tts", "mode": "multi-threaded"})


@app.route("/api/voices", methods=["GET"])
def list_voices():
    """Return available neural voices (cached in memory after first fetch)."""
    global _VOICES_CACHE
    if _VOICES_CACHE is not None:
        return jsonify({"voices": _VOICES_CACHE})

    with _VOICES_LOCK:
        if _VOICES_CACHE is not None:
            return jsonify({"voices": _VOICES_CACHE})
        try:
            voices = run_async(edge_tts.list_voices())
            _VOICES_CACHE = [
                {
                    "id": v["ShortName"],
                    "name": v["FriendlyName"],
                    "locale": v["Locale"],
                    "gender": v["Gender"],
                    "categories": v.get("VoiceTag", {}).get("ContentCategories", []),
                    "personalities": v.get("VoiceTag", {}).get("VoicePersonalities", []),
                }
                for v in voices
            ]
            return jsonify({"voices": _VOICES_CACHE})
        except Exception as exc:
            return jsonify({"error": str(exc)}), 500


@app.route("/api/synthesize", methods=["POST"])
def synthesize():
    """Synthesize speech with multi-threaded background loop & LRU audio caching."""
    data = request.get_json(silent=True) or {}
    text = (data.get("text") or "").strip()
    voice = data.get("voice") or "en-US-AriaNeural"
    locale = data.get("locale") or "en-US"
    tone = (data.get("tone") or "neutral").lower()
    human_reaction = bool(data.get("human_reaction", False))
    rate_override = data.get("rate")
    pitch_override = data.get("pitch")

    if not text:
        return jsonify({"error": "Text is required."}), 400

    preset = TONE_PRESETS.get(tone, TONE_PRESETS["neutral"])
    rate = rate_override if rate_override is not None else preset["rate"]
    pitch = pitch_override if pitch_override is not None else preset["pitch"]
    volume = preset["volume"]

    if human_reaction:
        _, rate_delta, pitch_delta = get_nlp_prosody(text)
        base_rate = int(str(rate).replace("%", "").replace("+", ""))
        base_pitch = int(str(pitch).replace("Hz", "").replace("+", ""))
        new_rate = max(-50, min(50, base_rate + rate_delta))
        new_pitch = max(-50, min(50, base_pitch + pitch_delta))
        rate = f"{'+' if new_rate >= 0 else ''}{new_rate}%"
        pitch = f"{'+' if new_pitch >= 0 else ''}{new_pitch}Hz"

    cache_key = (text, voice, rate, pitch, volume)
    with _AUDIO_CACHE_LOCK:
        cached = _AUDIO_CACHE.get(cache_key)
        if cached is not None:
            _AUDIO_CACHE.move_to_end(cache_key)
            return send_file(
                io.BytesIO(cached),
                mimetype="audio/mpeg",
                as_attachment=False,
                download_name="voice_output.mp3",
            )

    # Stream audio chunks in real time as they arrive while caching for instant replay
    chunk_queue: queue.Queue = queue.Queue()
    _DONE = object()

    async def _stream_to_queue():
        collected = io.BytesIO()
        try:
            communicate = edge_tts.Communicate(
                text=text,
                voice=voice,
                rate=rate,
                pitch=pitch,
                volume=volume,
            )
            async for chunk in communicate.stream():
                if chunk["type"] == "audio":
                    data_bytes = chunk["data"]
                    collected.write(data_bytes)
                    chunk_queue.put(data_bytes)
            raw_audio = collected.getvalue()
            if raw_audio:
                with _AUDIO_CACHE_LOCK:
                    _AUDIO_CACHE[cache_key] = raw_audio
                    if len(_AUDIO_CACHE) > _MAX_AUDIO_CACHE:
                        _AUDIO_CACHE.popitem(last=False)
        except Exception as exc:
            chunk_queue.put(exc)
        finally:
            chunk_queue.put(_DONE)

    asyncio.run_coroutine_threadsafe(_stream_to_queue(), _bg_loop)

    def generate_chunks():
        while True:
            item = chunk_queue.get()
            if item is _DONE:
                break
            if isinstance(item, Exception):
                break
            yield item

    return Response(
        stream_with_context(generate_chunks()),
        mimetype="audio/mpeg",
        headers={"Cache-Control": "no-cache"},
    )


if __name__ == "__main__":
    # Pre-warm voices cache in background on startup
    threading.Thread(target=lambda: list_voices() if False else None, daemon=True).start()
    asyncio.run_coroutine_threadsafe(edge_tts.list_voices(), _bg_loop)
    port = int(os.environ.get("PORT", 5050))
    app.run(host="127.0.0.1", port=port, debug=False, threaded=True)
