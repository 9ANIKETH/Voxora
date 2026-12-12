import { getNlpProsody } from "../backend/nlp.js";

const TRUSTED_CLIENT_TOKEN = "6A5AA1D4EAFF4E9FB37E23D68491D6F4";
const VOICES_URL = `https://speech.platform.bing.com/consumer/speech/synthesize/readaloud/voices/list?trustedclienttoken=${TRUSTED_CLIENT_TOKEN}`;
const WSS_HTTPS_URL = "https://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1";
const OUTPUT_FORMAT = "audio-24khz-48kbitrate-mono-mp3";
const EDGE_ORIGIN = "chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold";
const EDGE_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0";

const EDGE_COPYRIGHT = "Copyright (C) Microsoft Corporation. All rights reserved.";
const SWAP_FIRST_WORD = { swappedWord: 0xef0569fb, swappedSum: 0x76f50f34, swappedProduct: 0xc3efea97 };
const SWAP_SECOND_WORD = { swappedWord: 0xc31713db, swappedSum: 0x1881ce3c, swappedProduct: 0x35bd1ec9 };
const MIX_FIRST_WORD = [0xcf98b111, 0x87085b9f, 0x12ceb96d, 0x257e1d83];
const MIX_SECOND_WORD = [0xa27416f5, 0xd38396ff, 0x7c932b89, 0xbfa49f69];

const TONE_PRESETS = {
  neutral: { rate: "+0%", pitch: "+0Hz", volume: "+0%" },
  calm: { rate: "-12%", pitch: "-15Hz", volume: "-5%" },
  warm: { rate: "-6%", pitch: "-5Hz", volume: "+0%" },
  professional: { rate: "+2%", pitch: "-8Hz", volume: "+5%" },
  energetic: { rate: "+14%", pitch: "+18Hz", volume: "+10%" },
  dramatic: { rate: "-10%", pitch: "-22Hz", volume: "+8%" },
  cheerful: { rate: "+8%", pitch: "+12Hz", volume: "+5%" },
};

let cachedVoices = null;

function swapHalves(v) {
  return (((v & 0xffff) << 16) | ((v >>> 16) & 0xffff)) >>> 0;
}

function swapTerm(value, key, mult) {
  const sum = Math.imul(value, key) + Math.imul(swapHalves(value), mult.swappedWord);
  const product = Math.imul(swapHalves(sum), mult.swappedSum) >>> 0;
  return (Math.imul(swapHalves(product), mult.swappedProduct) + product) >>> 0;
}

function swapAndMultiply(value, multipliers) {
  let out = value;
  for (const m of multipliers) {
    out = Math.imul(swapHalves(out), m) >>> 0;
  }
  return out;
}

function cs64(message, digest) {
  const dv = new DataView(digest.buffer, digest.byteOffset, digest.byteLength);
  const firstKey = (dv.getUint32(0, true) | 1) >>> 0;
  const secondKey = (dv.getUint32(4, true) | 1) >>> 0;
  const padded = new Uint8Array(Math.ceil(message.length / 8) * 8);
  padded.set(message);
  const words = new DataView(padded.buffer);
  let swapSum = 0;
  let lastSwap = 0;
  let mix = 0;
  let mixSum = 0;

  for (let offset = 0; offset < padded.length; offset += 8) {
    const w1 = words.getUint32(offset, true);
    const w2 = words.getUint32(offset + 4, true);
    const f1 = swapTerm(w1, firstKey, SWAP_FIRST_WORD);
    lastSwap = swapTerm(w2, secondKey, SWAP_SECOND_WORD);
    swapSum = (swapSum + f1 + lastSwap) >>> 0;
    mix = swapAndMultiply(Math.imul(mix + w1, firstKey), MIX_FIRST_WORD);
    mixSum = (mixSum + mix) >>> 0;
    mix = swapAndMultiply(Math.imul(mix + w2, secondKey), MIX_SECOND_WORD);
    mixSum = (mixSum + mix) >>> 0;
  }

  const out = new Uint8Array(8);
  const ov = new DataView(out.buffer);
  ov.setUint32(0, lastSwap ^ mix, true);
  ov.setUint32(4, swapSum ^ mixSum, true);
  return out;
}

function toUpperHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}

async function generateSecMsGec() {
  const ticks = Math.floor(Date.now() / 1000) + 11644473600;
  const rounded = ticks - (ticks % 300);
  const windowsTicks = rounded * 10000000;
  const msg = new TextEncoder().encode(`${EDGE_COPYRIGHT}${windowsTicks}${TRUSTED_CLIENT_TOKEN}`);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", msg));
  return `${toUpperHex(cs64(msg, digest))}-${toUpperHex(digest)}`;
}

function randomHex16() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function escapeXml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function findSubarray(haystack, needle) {
  outer: for (let i = 0; i <= haystack.length - needle.length; i++) {
    for (let j = 0; j < needle.length; j++) {
      if (haystack[i + j] !== needle[j]) continue outer;
    }
    return i;
  }
  return -1;
}

async function synthesizeEdgeAudio({ text, voice, locale, rate, pitch, volume }) {
  const reqId = randomHex16();
  const secMsGec = await generateSecMsGec();
  const url = `${WSS_HTTPS_URL}?TrustedClientToken=${TRUSTED_CLIENT_TOKEN}&Sec-MS-GEC=${secMsGec}&Sec-MS-GEC-Version=2-143.0.3650.96&ConnectionId=${reqId}`;

  const resp = await fetch(url, {
    headers: {
      Upgrade: "websocket",
      "User-Agent": EDGE_UA,
      Origin: EDGE_ORIGIN,
    },
  });

  const ws = resp.webSocket;
  if (!ws) {
    throw new Error(`WebSocket upgrade failed (${resp.status})`);
  }
  ws.accept();
  if ("binaryType" in ws) {
    try { ws.binaryType = "arraybuffer"; } catch (_) {}
  }

  const audioDelim = new TextEncoder().encode("Path:audio\r\n");
  const decoder = new TextDecoder();
  const audioChunks = [];
  let queue = Promise.resolve();

  return await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      try { ws.close(); } catch (_) {}
      reject(new Error("Synthesis timed out"));
    }, 15000);

    const finalize = () => {
      clearTimeout(timer);
      try { ws.close(); } catch (_) {}
      const totalLen = audioChunks.reduce((acc, c) => acc + c.length, 0);
      const merged = new Uint8Array(totalLen);
      let offset = 0;
      for (const c of audioChunks) {
        merged.set(c, offset);
        offset += c.length;
      }
      resolve(merged);
    };

    ws.addEventListener("message", (event) => {
      queue = queue.then(async () => {
        const data = event.data;
        if (typeof data === "string") {
          if (data.includes("Path:turn.end")) {
            finalize();
          }
          return;
        }

        let bytes = null;
        if (data instanceof ArrayBuffer) {
          bytes = new Uint8Array(data);
        } else if (ArrayBuffer.isView(data)) {
          bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
        } else if (data && typeof data.arrayBuffer === "function") {
          bytes = new Uint8Array(await data.arrayBuffer());
        }

        if (!bytes) return;
        const idx = findSubarray(bytes, audioDelim);
        if (idx !== -1) {
          audioChunks.push(bytes.subarray(idx + audioDelim.length));
        } else {
          const textHead = decoder.decode(bytes.subarray(0, Math.min(200, bytes.length)));
          if (textHead.includes("Path:turn.end")) {
            finalize();
          }
        }
      });
    });

    ws.addEventListener("error", () => {
      clearTimeout(timer);
      reject(new Error("Edge TTS WebSocket error"));
    });

    const configMsg =
      `Content-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n` +
      JSON.stringify({
        context: {
          synthesis: {
            audio: {
              metadataoptions: {
                sentenceBoundaryEnabled: "false",
                wordBoundaryEnabled: "false",
              },
              outputFormat: OUTPUT_FORMAT,
            },
          },
        },
      });
    ws.send(configMsg);

    const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="${escapeXml(locale)}"><voice name="${escapeXml(voice)}"><prosody pitch="${escapeXml(pitch)}" rate="${escapeXml(rate)}" volume="${escapeXml(volume)}">${escapeXml(text)}</prosody></voice></speak>`;
    const ssmlMsg =
      `X-RequestId:${reqId}\r\nContent-Type:application/ssml+xml\r\nPath:ssml\r\n\r\n` +
      ssml;
    ws.send(ssmlMsg);
  });
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const p = url.pathname.toLowerCase();

    if (
      p.endsWith(".map") ||
      p.endsWith(".db") ||
      p.endsWith(".py") ||
      p.startsWith("/backend") ||
      p.startsWith("/src") ||
      p.startsWith("/.env") ||
      p.startsWith("/.git")
    ) {
      return jsonResponse({ error: "Forbidden" }, 403);
    }

    if (url.pathname === "/api/health" && request.method === "GET") {
      return jsonResponse({
        status: "ok",
        engine: "cloudflare-edge-tts",
        mode: "cloudflare-worker",
      });
    }

    if (url.pathname === "/api/voices" && request.method === "GET") {
      try {
        if (!cachedVoices) {
          const res = await fetch(VOICES_URL, {
            headers: { "User-Agent": EDGE_UA },
          });
          if (!res.ok) throw new Error(`Voices fetch failed (${res.status})`);
          const raw = await res.json();
          cachedVoices = raw.map((v) => ({
            id: v.ShortName,
            name: v.FriendlyName || v.ShortName,
            locale: v.Locale,
            gender: v.Gender || "",
          }));
        }
        return jsonResponse({ voices: cachedVoices });
      } catch (err) {
        return jsonResponse({ error: err.message || "Failed to load voices" }, 500);
      }
    }

    if (url.pathname === "/api/synthesize" && request.method === "POST") {
      try {
        const body = await request.json().catch(() => null);
        if (!body || typeof body !== "object" || Array.isArray(body)) {
          return jsonResponse({ error: "Invalid JSON payload." }, 400);
        }
        if (typeof body.text !== "string") {
          return jsonResponse({ error: "Text must be a string." }, 400);
        }

        const text = body.text
          .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
          .replace(/[<>]/g, "")
          .trim();
        const voice = String(body.voice || "en-US-AriaNeural").trim();
        const locale = String(body.locale || "en-US").trim();
        const rawTone = typeof body.tone === "string" ? body.tone.toLowerCase().trim() : "neutral";
        const tone = Object.hasOwn(TONE_PRESETS, rawTone) ? rawTone : "neutral";
        const humanReaction = Boolean(body.human_reaction);

        if (!text) return jsonResponse({ error: "Text is required." }, 400);
        if (text.length > 2500) return jsonResponse({ error: "Text exceeds 2,500 character limit." }, 400);
        if (!/^[a-zA-Z0-9-]{4,64}$/.test(voice) || !/^[a-zA-Z0-9-]{2,16}$/.test(locale)) {
          return jsonResponse({ error: "Invalid voice or locale identifier." }, 400);
        }

        const preset = TONE_PRESETS[tone];
        let rateNum = parseInt(String(body.rate || preset.rate).replace("%", "").replace("+", ""), 10);
        let pitchNum = parseInt(String(body.pitch || preset.pitch).replace("Hz", "").replace("+", ""), 10);
        if (Number.isNaN(rateNum)) rateNum = 0;
        if (Number.isNaN(pitchNum)) pitchNum = 0;
        rateNum = Math.max(-50, Math.min(50, rateNum));
        pitchNum = Math.max(-50, Math.min(50, pitchNum));

        if (humanReaction) {
          const { rateDelta, pitchDelta } = getNlpProsody(text);
          rateNum = Math.max(-50, Math.min(50, rateNum + rateDelta));
          pitchNum = Math.max(-50, Math.min(50, pitchNum + pitchDelta));
        }

        const rate = `${rateNum >= 0 ? "+" : ""}${rateNum}%`;
        const pitch = `${pitchNum >= 0 ? "+" : ""}${pitchNum}Hz`;

        const audioBytes = await synthesizeEdgeAudio({
          text,
          voice,
          locale,
          rate,
          pitch,
          volume: preset.volume,
        });

        return new Response(audioBytes, {
          status: 200,
          headers: {
            "Content-Type": "audio/mpeg",
            "Cache-Control": "no-cache",
          },
        });
      } catch (err) {
        return jsonResponse({ error: err.message || "Synthesis failed" }, 500);
      }
    }

    if (url.pathname === "/api/history" && request.method === "GET") {
      return jsonResponse({ items: [] });
    }

    if (url.pathname.startsWith("/api/history/") && request.method === "DELETE") {
      return jsonResponse({ deleted: true });
    }

    return env.ASSETS.fetch(request);
  },
};
