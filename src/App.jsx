import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AVATAR_CLASSES,
  SAMPLE_TEXTS,
  TONE_PRESETS,
  buildBrowserVoicesWithGender,
  extractActorName,
  formatLocaleName,
} from "./utils/languages";

const API_BASE = (import.meta.env.VITE_API_BASE || "").replace(/\/$/, "");

const BASE_WAVE_HEIGHTS = [
  22, 34, 48, 28, 60, 76, 52, 88, 94, 66, 44, 70, 86, 54,
  38, 64, 92, 74, 48, 82, 58, 40, 68, 52, 34, 46, 30, 20,
];

const FEATURED_VOICES = [
  {
    actor: "Aria",
    initials: "AR",
    avatarClass: "av-coral",
    locale: "en-US",
    meta: "English (US) • Female • Warm",
    tone: "warm",
    sample: "en",
    desc: "Balanced, approachable narration well suited for product demos, training courses, and spoken articles.",
  },
  {
    actor: "Madhur",
    initials: "MD",
    avatarClass: "av-violet",
    locale: "hi-IN",
    meta: "Hindi (India) • Male • Pro",
    tone: "professional",
    sample: "hi",
    desc: "Crisp, steady Hindi vocal delivery tailored for documentaries, tutorials, and news briefings.",
  },
  {
    actor: "Tanishaa",
    initials: "TN",
    avatarClass: "av-amber",
    locale: "bn-IN",
    meta: "Bengali (India) • Female • Calm",
    tone: "calm",
    sample: "bn",
    desc: "Gentle Bengali phrasing with natural rhythm for audio stories, poetry readings, and guided lessons.",
  },
  {
    actor: "Nanami",
    initials: "NN",
    avatarClass: "av-rose",
    locale: "ja-JP",
    meta: "Japanese • Female • Energetic",
    tone: "energetic",
    sample: "ja",
    desc: "Lively, expressive Japanese articulation built for video reels, character lines, and trailers.",
  },
];

export default function App() {
  const [view, setView] = useState(() =>
    window.location.hash === "#/studio" ? "studio" : "landing"
  );
  const [introState, setIntroState] = useState("showing"); // showing -> leaving -> done
  const [studioTab, setStudioTab] = useState("tts");
  const [neuralOnline, setNeuralOnline] = useState(false);
  const [engineLabel, setEngineLabel] = useState("Connecting...");

  const [allVoices, setAllVoices] = useState([]);
  const [selectedLocale, setSelectedLocale] = useState("hi-IN");
  const [studioGender, setStudioGender] = useState("all");
  const [selectedVoiceId, setSelectedVoiceId] = useState("");
  const [currentTone, setCurrentTone] = useState("neutral");
  const [ratePct, setRatePct] = useState(0);
  const [pitchHz, setPitchHz] = useState(0);

  const [text, setText] = useState("");
  const [enterToSpeak, setEnterToSpeak] = useState(true);
  const [humanReaction, setHumanReaction] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [statusMsg, setStatusMsg] = useState("Ready to synthesize");

  const [audioUrl, setAudioUrl] = useState("");
  const [downloadName, setDownloadName] = useState("voice_output.mp3");
  const [historyItems, setHistoryItems] = useState([]);

  const [voiceSearch, setVoiceSearch] = useState("");
  const [genderFilter, setGenderFilter] = useState("all");

  const [heroPlaying, setHeroPlaying] = useState(false);
  const [heroGender, setHeroGender] = useState("Female");
  const [heroLocale, setHeroLocale] = useState("en-US");
  const [heroSeconds, setHeroSeconds] = useState(0);
  const [waveHeights, setWaveHeights] = useState(BASE_WAVE_HEIGHTS);
  const [isListening, setIsListening] = useState(false);

  const audioPlayerRef = useRef(null);
  const heroAudioRef = useRef(null);
  const recognitionRef = useRef(null);
  const textRef = useRef(null);

  // Page-open branded intro curtain reveal
  useEffect(() => {
    const t1 = setTimeout(() => setIntroState("leaving"), 620);
    const t2 = setTimeout(() => setIntroState("done"), 1280);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  // Sync URL hash <-> React view
  useEffect(() => {
    const onHash = () => {
      setView(window.location.hash === "#/studio" ? "studio" : "landing");
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  // Scroll-triggered reveals on Landing Page
  useEffect(() => {
    if (view !== "landing") return;
    const targets = document.querySelectorAll(
      "#landingView .section-head, #landingView .usecase-card, #landingView .voice-card, #landingView .free-suite-card, #landingView .free-perk, #landingView .faq-item, #landingView .site-footer"
    );
    if (!targets.length) return;

    const parentCounts = new Map();
    targets.forEach((node) => {
      const parent = node.parentElement;
      const idx = parentCounts.get(parent) || 0;
      node.style.setProperty("--stagger", String(idx));
      parentCounts.set(parent, idx + 1);
      node.classList.add("reveal-item");
    });

    if (!("IntersectionObserver" in window)) {
      targets.forEach((n) => n.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -30px 0px" }
    );
    targets.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [view]);

  // Initial load: health, voices, and SQLite history
  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      try {
        const res = await fetch(`${API_BASE}/api/health`, { signal: AbortSignal.timeout(2500) });
        const ct = res.headers.get("content-type") || "";
        if (res.ok && ct.includes("application/json") && !cancelled) {
          const healthData = await res.json();
          if (healthData?.status === "ok") {
            setNeuralOnline(true);
            setEngineLabel("Neural Engine Online");
            const [voicesRes, histRes] = await Promise.all([
              fetch(`${API_BASE}/api/voices`),
              fetch(`${API_BASE}/api/history`),
            ]);
            const voicesData = await voicesRes.json();
            const histData = await histRes.json();
            if (!cancelled) {
              const list = (voicesData.voices || []).map((v) => ({
                ...v,
                actorName: extractActorName(v),
              }));
              setAllVoices(list);
              setHistoryItems(histData.items || []);
              const hasHi = list.some((v) => v.locale === "hi-IN");
              const defaultLoc = hasHi ? "hi-IN" : list[0]?.locale || "en-US";
              setSelectedLocale(defaultLoc);
            }
            return;
          }
        }
      } catch (_) {}

      if (!cancelled) {
        setNeuralOnline(false);
        setEngineLabel("Browser Speech Mode");
        const loadWeb = () => {
          const raw = window.speechSynthesis ? window.speechSynthesis.getVoices() : [];
          const mapped = buildBrowserVoicesWithGender(raw);
          setAllVoices(mapped);
          if (mapped.length > 0) {
            const hasEn = mapped.some((v) => v.locale === "en-US");
            setSelectedLocale(hasEn ? "en-US" : mapped[0].locale);
          }
        };
        loadWeb();
        if (window.speechSynthesis && window.speechSynthesis.onvoiceschanged !== undefined) {
          window.speechSynthesis.onvoiceschanged = loadWeb;
        }
      }
    }
    bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  // Hero waveform & live timer animation loop
  useEffect(() => {
    if (!heroPlaying) {
      setWaveHeights(BASE_WAVE_HEIGHTS);
      setHeroSeconds(0);
      return;
    }
    const waveId = setInterval(() => {
      setWaveHeights(BASE_WAVE_HEIGHTS.map(() => 18 + Math.floor(Math.random() * 80)));
    }, 130);
    const secId = setInterval(() => {
      setHeroSeconds((s) => s + 1);
    }, 1000);
    return () => {
      clearInterval(waveId);
      clearInterval(secId);
    };
  }, [heroPlaying]);

  // Grouped locales for dropdown
  const { indianLocales, worldLocales } = useMemo(() => {
    const uniq = [...new Set(allVoices.map((v) => v.locale))];
    const indian = uniq.filter((l) => l.endsWith("-IN")).sort();
    const world = uniq
      .filter((l) => !l.endsWith("-IN"))
      .sort((a, b) => formatLocaleName(a).localeCompare(formatLocaleName(b)));
    return { indianLocales: indian, worldLocales: world };
  }, [allVoices]);

  // Voices for currently selected locale + gender in Studio
  const localeVoices = useMemo(() => {
    const byLoc = allVoices.filter((v) => v.locale === selectedLocale);
    if (studioGender === "all") return byLoc;
    const filtered = byLoc.filter((v) => v.gender === studioGender);
    return filtered.length > 0 ? filtered : byLoc;
  }, [allVoices, selectedLocale, studioGender]);

  useEffect(() => {
    if (localeVoices.length === 0) return;
    if (!localeVoices.some((v) => v.id === selectedVoiceId)) {
      setSelectedVoiceId(localeVoices[0].id);
    }
  }, [localeVoices, selectedVoiceId]);

  // Filtered voices for All Voices directory (all 315 voices searchable & filterable)
  const directoryVoices = useMemo(() => {
    const q = voiceSearch.trim().toLowerCase();
    return allVoices.filter((v) => {
      if (genderFilter !== "all" && v.gender !== genderFilter) return false;
      if (!q) return true;
      return (
        v.actorName.toLowerCase().includes(q) ||
        v.locale.toLowerCase().includes(q) ||
        formatLocaleName(v.locale).toLowerCase().includes(q)
      );
    });
  }, [allVoices, voiceSearch, genderFilter]);

  function openStudio(tab = "tts") {
    setStudioTab(tab);
    setView("studio");
    window.scrollTo({ top: 0, behavior: "instant" });
    if (window.location.hash !== "#/studio") {
      window.history.pushState(null, "", "#/studio");
    }
  }

  function openLanding() {
    setView("landing");
    window.scrollTo({ top: 0, behavior: "instant" });
    if (window.location.hash) {
      window.history.pushState(null, "", window.location.pathname);
    }
  }

  function applyTone(tone) {
    setCurrentTone(tone);
    const p = TONE_PRESETS[tone] || TONE_PRESETS.neutral;
    setRatePct(p.ratePct);
    setPitchHz(p.pitchHz);
  }

  function selectPreset(locale, tone, sampleKey, actorName = "") {
    const matchLoc =
      allVoices.find((v) => v.locale === locale)?.locale ||
      allVoices.find((v) => v.locale.startsWith(locale.split("-")[0]))?.locale ||
      locale;
    setStudioGender("all");
    setSelectedLocale(matchLoc);

    if (actorName) {
      const matchVoice = allVoices.find(
        (v) =>
          v.locale === matchLoc &&
          (v.actorName.toLowerCase().includes(actorName.toLowerCase()) ||
            v.id.toLowerCase().includes(actorName.toLowerCase()))
      );
      if (matchVoice) setSelectedVoiceId(matchVoice.id);
    }

    applyTone(tone);
    if (SAMPLE_TEXTS[sampleKey]) {
      setText(SAMPLE_TEXTS[sampleKey]);
    }
    setStatusMsg(`Loaded ${actorName || matchLoc} • ${tone} tone (Free)`);
    openStudio("tts");
  }

  function stopHeroAudio() {
    if (heroAudioRef.current) {
      heroAudioRef.current.pause();
      heroAudioRef.current.currentTime = 0;
    }
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    setHeroPlaying(false);
  }

  // Hero preview active actor & NLP sample
  const heroDemoVoice = useMemo(() => {
    const byLoc = allVoices.filter((v) => v.locale === heroLocale);
    const pool = byLoc.length > 0 ? byLoc : allVoices;
    if (heroGender !== "all") {
      const gendered = pool.find((v) => v.gender === heroGender);
      if (gendered) return gendered;
    }
    return pool[0] || { id: "en-US-AriaNeural", actorName: "Aria", gender: "Female", locale: "en-US" };
  }, [allVoices, heroLocale, heroGender]);

  const heroDemoText = useMemo(() => {
    const prefix = (heroLocale || "en").split("-")[0];
    return (
      SAMPLE_TEXTS[prefix] ||
      "Switch seamlessly across every world language while preserving natural NLP cadence."
    );
  }, [heroLocale]);

  const heroNlpTag = useMemo(() => {
    const t = heroDemoText.trim();
    if (t.includes("?") || t.includes("？")) return "NLP: Question";
    if (t.includes("!") || t.includes("！")) return "NLP: Expressive";
    return "NLP: Natural";
  }, [heroDemoText]);

  async function toggleHeroPreview() {
    if (heroPlaying) {
      if (heroAudioRef.current) {
        heroAudioRef.current.pause();
        heroAudioRef.current.currentTime = 0;
      }
      if (window.speechSynthesis) window.speechSynthesis.cancel();
      setHeroPlaying(false);
      return;
    }

    setHeroPlaying(true);

    if (neuralOnline) {
      try {
        const res = await fetch(`${API_BASE}/api/synthesize`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: heroDemoText,
            voice: heroDemoVoice.id,
            locale: heroDemoVoice.locale || heroLocale,
            tone: "warm",
            human_reaction: true,
          }),
        });
        if (!res.ok) throw new Error("Preview unavailable");
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        heroAudioRef.current = audio;
        audio.onended = () => setHeroPlaying(false);
        await audio.play();
        return;
      } catch (_) {}
    }

    if (window.speechSynthesis) {
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        setHeroPlaying(false);
      };

      const sysVoices = window.speechSynthesis.getVoices();
      const langPrefix = (heroLocale || "en").split("-")[0].toLowerCase();
      const matchedRaw =
        heroDemoVoice?._raw ||
        sysVoices.find((v) => v.lang.toLowerCase() === (heroLocale || "").toLowerCase()) ||
        sysVoices.find((v) => v.lang.toLowerCase().startsWith(langPrefix)) ||
        sysVoices.find((v) => v.default) ||
        sysVoices[0] ||
        null;

      const utter = new SpeechSynthesisUtterance(heroDemoText);
      if (matchedRaw) utter.voice = matchedRaw;
      utter.lang = matchedRaw ? matchedRaw.lang : heroLocale;
      utter.rate = 0.96;
      utter.pitch = heroDemoVoice?._pitchScale || (heroGender === "Male" ? 0.8 : 1.05);
      utter.onend = finish;
      utter.onerror = finish;

      const wasBusy = window.speechSynthesis.speaking || window.speechSynthesis.pending;
      if (wasBusy) window.speechSynthesis.cancel();
      setTimeout(() => {
        if (!finished) window.speechSynthesis.speak(utter);
      }, wasBusy ? 50 : 0);

      setTimeout(() => {
        if (!finished && !window.speechSynthesis.speaking) {
          finish();
        }
      }, 3500);
    } else {
      setTimeout(() => setHeroPlaying(false), 3000);
    }
  }

  async function generateSpeech(overrideText = null) {
    const content = (overrideText !== null ? overrideText : text).trim();
    if (!content) {
      setStatusMsg("Please enter some text to synthesize.");
      textRef.current?.focus();
      return;
    }

    const activeVoice = allVoices.find((v) => v.id === selectedVoiceId);
    const actorLabel = activeVoice ? activeVoice.actorName : selectedVoiceId;

    setIsGenerating(true);
    setStatusMsg(`Synthesizing ${actorLabel} (${currentTone})...`);

    if (neuralOnline) {
      try {
        const res = await fetch(`${API_BASE}/api/synthesize`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: content,
            voice: selectedVoiceId || "en-US-AriaNeural",
            locale: selectedLocale,
            tone: currentTone,
            human_reaction: humanReaction,
            rate: `${ratePct >= 0 ? "+" : ""}${ratePct}%`,
            pitch: `${pitchHz >= 0 ? "+" : ""}${pitchHz}Hz`,
          }),
        });
        if (!res.ok) throw new Error("Synthesis failed");
        const blob = await res.blob();
        if (audioUrl && audioUrl.startsWith("blob:")) URL.revokeObjectURL(audioUrl);
        const nextUrl = URL.createObjectURL(blob);
        setAudioUrl(nextUrl);
        setDownloadName(`${actorLabel}_${selectedLocale}_${currentTone}.mp3`);
        setStatusMsg(`Generated ${actorLabel} (${selectedLocale} • ${currentTone})`);

        setTimeout(() => {
          if (audioPlayerRef.current) {
            audioPlayerRef.current.play().catch(() => {});
          }
        }, 50);

        // Refresh persistent SQLite history
        const histRes = await fetch(`${API_BASE}/api/history`);
        const histData = await histRes.json();
        setHistoryItems(histData.items || []);
      } catch (err) {
        setStatusMsg(`Error: ${err.message}`);
      } finally {
        setIsGenerating(false);
      }
    } else if (window.speechSynthesis) {
      const sysVoices = window.speechSynthesis.getVoices();
      const langPrefix = (selectedLocale || "en").split("-")[0].toLowerCase();
      const matchedRaw =
        activeVoice?._raw ||
        sysVoices.find((v) => v.lang.toLowerCase() === (selectedLocale || "").toLowerCase()) ||
        sysVoices.find((v) => v.lang.toLowerCase().startsWith(langPrefix)) ||
        sysVoices.find((v) => v.default) ||
        sysVoices[0] ||
        null;

      const utter = new SpeechSynthesisUtterance(content);
      if (matchedRaw) utter.voice = matchedRaw;
      utter.lang = matchedRaw ? matchedRaw.lang : selectedLocale;
      utter.rate = Math.max(0.5, Math.min(2.0, 1 + ratePct / 100));
      const basePitch = 1 + pitchHz / 100;
      const genderScale = activeVoice?._pitchScale || 1;
      utter.pitch = Math.max(0.5, Math.min(2.0, basePitch * genderScale));
      utter.onend = () => {
        setIsGenerating(false);
        setStatusMsg(`Played ${actorLabel} via Browser (${selectedLocale} • ${currentTone})`);
      };
      utter.onerror = () => setIsGenerating(false);

      const wasBusy = window.speechSynthesis.speaking || window.speechSynthesis.pending;
      if (wasBusy) window.speechSynthesis.cancel();
      setTimeout(() => {
        window.speechSynthesis.speak(utter);
      }, wasBusy ? 50 : 0);

      setHistoryItems((prev) => [
        {
          id: Date.now(),
          text: content,
          locale: selectedLocale,
          actor_name: actorLabel,
          tone: currentTone,
          voice_id: selectedVoiceId,
          pitchScale: genderScale,
          ratePct,
          pitchHz,
          isBrowser: true,
        },
        ...prev.slice(0, 49),
      ]);
      setTimeout(() => setIsGenerating(false), 4000);
    } else {
      setIsGenerating(false);
      setStatusMsg("Browser speech synthesis is not supported in this browser.");
    }
  }

  function toggleLiveMic() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setStatusMsg("Live Mic requires Chrome/Edge SpeechRecognition.");
      return;
    }
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }

    const rec = new SpeechRec();
    rec.lang = selectedLocale || "en-US";
    rec.interimResults = false;
    rec.continuous = true;
    rec.onstart = () => {
      setIsListening(true);
      setStatusMsg(`Listening (${rec.lang})... speak now!`);
    };
    rec.onresult = (event) => {
      const last = event.results[event.results.length - 1];
      if (last.isFinal) {
        const transcript = last[0].transcript.trim();
        if (transcript) {
          setText(transcript);
          generateSpeech(transcript);
        }
      }
    };
    rec.onerror = (e) => setStatusMsg(`Mic error: ${e.error}`);
    rec.onend = () => setIsListening(false);

    recognitionRef.current = rec;
    rec.start();
  }

  async function handleDeleteHistory(id) {
    if (neuralOnline) {
      await fetch(`${API_BASE}/api/history/${id}`, { method: "DELETE" }).catch(() => {});
    }
    setHistoryItems((prev) => prev.filter((item) => item.id !== id));
  }

  function playHistoryClip(item) {
    if (item.isBrowser) {
      const utter = new SpeechSynthesisUtterance(item.text);
      const match = allVoices.find((v) => v.id === item.voice_id);
      if (match?._raw) utter.voice = match._raw;
      utter.lang = item.locale;
      utter.rate = Math.max(0.5, Math.min(2.0, 1 + (item.ratePct || 0) / 100));
      utter.pitch = Math.max(0.5, Math.min(2.0, (1 + (item.pitchHz || 0) / 100) * (item.pitchScale || 1)));
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utter);
      setStatusMsg(`Replaying ${item.actor_name} via Browser (${item.locale})`);
      setStudioTab("tts");
      return;
    }
    const url = `${API_BASE}/api/history/${item.id}/audio`;
    setAudioUrl(url);
    setDownloadName(`${item.actor_name}_${item.locale}_${item.tone}.mp3`);
    setStudioTab("tts");
    setTimeout(() => {
      if (audioPlayerRef.current) {
        audioPlayerRef.current.load();
        audioPlayerRef.current.play().catch(() => {});
      }
    }, 60);
  }

  return (
    <>
      {introState !== "done" && (
        <div
          className={`page-open-curtain ${introState === "leaving" ? "is-leaving" : ""}`}
          aria-hidden="true"
        >
          <div className="curtain-inner">
            <div className="curtain-bars">
              <span /><span /><span /><span /><span />
            </div>
            <div className="curtain-brand">Voxora</div>
            <div className="curtain-sub">Neural Voice Studio</div>
          </div>
        </div>
      )}

      {/* =========================================================
          VIEW 1: LANDING PAGE
      ========================================================== */}
      <div id="landingView" hidden={view !== "landing"}>
        <div className="hero-backdrop">
          <div className="hero-shell">
            <header className="top-nav">
              <a
                href="#home"
                className="brand-logo"
                aria-label="Voxora Home"
                onClick={(e) => {
                  e.preventDefault();
                  window.scrollTo({ top: 0, behavior: "smooth" });
                  if (window.location.hash) {
                    window.history.replaceState(null, "", window.location.pathname);
                  }
                }}
              >
                <span className="brand-mark">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <rect x="3" y="8" width="3" height="8" rx="1.5" fill="currentColor" />
                    <rect x="8.5" y="4" width="3" height="16" rx="1.5" fill="currentColor" />
                    <rect x="14" y="6" width="3" height="12" rx="1.5" fill="currentColor" />
                    <rect x="19.5" y="9" width="3" height="6" rx="1.5" fill="currentColor" />
                  </svg>
                </span>
                <span className="brand-name">Voxora</span>
              </a>

              <nav className="nav-links" aria-label="Primary">
                <a href="#how-it-works">Workflow</a>
                <a href="#voices">Voice Cast</a>
                <a href="#use-cases">Applications</a>
                <a href="#free-access">Open Access</a>
                <a href="#faq">Questions</a>
              </nav>

              <div className="nav-actions">
                <div className="engine-pill" title="Node.js + SQLite TTS Backend Status">
                  <span id="engineDot" className={`dot ${neuralOnline ? "online" : ""}`} />
                  <span id="engineText">{engineLabel}</span>
                </div>
                <button
                  type="button"
                  className="nav-studio-btn open-studio-trigger"
                  onClick={() => openStudio("tts")}
                >
                  <span>Open Studio</span>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <line x1="5" y1="12" x2="19" y2="12" />
                    <polyline points="12 5 19 12 12 19" />
                  </svg>
                </button>
              </div>
            </header>

            <section id="home" className="hero-grid">
              <div className="hero-copy">
                <div className="hero-free-badge">
                  <span className="free-pulse" />
                  <span>Open &amp; Free Access &bull; 300+ Neural Voice Actors</span>
                </div>
                <h1 className="hero-title">
                  <span className="gradient-text">Natural speech</span>
                  <br />
                  across every language
                  <br />
                  you create in
                </h1>
                <p className="hero-subtitle">
                  Turn written scripts into clear, expressive narration, dubbing, and live dialogue across 140+ regional dialects&mdash;keeping one consistent vocal style from start to finish.
                </p>

                <div className="hero-cta-row">
                  <button
                    type="button"
                    className="btn-gradient open-studio-trigger"
                    onClick={() => openStudio("tts")}
                  >
                    <span className="btn-icon-circle">
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <polygon points="6 4 20 12 6 20 6 4" />
                      </svg>
                    </span>
                    Launch Voice Studio
                  </button>
                  <button
                    type="button"
                    className="btn-outline open-voices-trigger"
                    onClick={() => openStudio("voices")}
                  >
                    Explore Voice Cast
                  </button>
                </div>

                <p className="hero-trust">
                  <span>300+ named actors</span>
                  <span className="sep">&bull;</span>
                  <span>Zero paywalls</span>
                  <span className="sep">&bull;</span>
                  <span>Instant MP3 export</span>
                </p>
              </div>

              <div className="hero-visual">
                <svg className="connector-svg" viewBox="0 0 520 420" fill="none" aria-hidden="true">
                  <path d="M98 112 C150 112, 165 155, 200 170" stroke="#0D9488" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.5" />
                  <path d="M98 310 C150 310, 165 265, 200 250" stroke="#0284C7" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.5" />
                  <path d="M425 112 C375 112, 355 155, 320 170" stroke="#2563EB" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.5" />
                  <path d="M425 310 C375 310, 355 265, 320 250" stroke="#06B6D4" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.5" />
                </svg>

                <button
                  type="button"
                  className="voice-node node-tl"
                  onClick={() => selectPreset("en-US", "warm", "en", "Aria")}
                  aria-label="Open Aria Warm Voice in Studio"
                >
                  <span className="node-avatar av-coral">AR</span>
                  <span className="node-info">
                    <strong>Aria</strong>
                    <small>Warm &bull; EN-US</small>
                  </span>
                  <span className="node-bars" aria-hidden="true"><i /><i /><i /></span>
                </button>

                <button
                  type="button"
                  className="voice-node node-tr"
                  onClick={() => selectPreset("hi-IN", "professional", "hi", "Swara")}
                  aria-label="Open Swara Hindi Voice in Studio"
                >
                  <span className="node-avatar av-violet">SW</span>
                  <span className="node-info">
                    <strong>Swara</strong>
                    <small>Pro &bull; HI-IN</small>
                  </span>
                  <span className="node-bars" aria-hidden="true"><i /><i /><i /></span>
                </button>

                <button
                  type="button"
                  className="voice-node node-bl"
                  onClick={() => selectPreset("bn-IN", "calm", "bn", "Tanishaa")}
                  aria-label="Open Tanishaa Bengali Voice in Studio"
                >
                  <span className="node-avatar av-amber">TN</span>
                  <span className="node-info">
                    <strong>Tanishaa</strong>
                    <small>Calm &bull; BN-IN</small>
                  </span>
                  <span className="node-bars" aria-hidden="true"><i /><i /><i /></span>
                </button>

                <button
                  type="button"
                  className="voice-node node-br"
                  onClick={() => selectPreset("ja-JP", "energetic", "ja", "Nanami")}
                  aria-label="Open Nanami Japanese Voice in Studio"
                >
                  <span className="node-avatar av-rose">NN</span>
                  <span className="node-info">
                    <strong>Nanami</strong>
                    <small>Energetic &bull; JA</small>
                  </span>
                  <span className="node-bars" aria-hidden="true"><i /><i /><i /></span>
                </button>

                <div className="hero-device-card">
                  <div className="device-dark-top">
                    <div className="device-header">
                      <span className="device-title">NLP Voice Preview</span>
                      <span className={`device-live-dot ${heroPlaying ? "playing" : ""}`}>
                        {heroPlaying ? "PLAYING" : "READY"}
                      </span>
                    </div>

                    {/* Gender + All-Language Quick Controls */}
                    <div className="hero-demo-controls">
                      <div className="hero-gender-pills" role="group" aria-label="Voice Gender">
                        {["Female", "Male", "all"].map((g) => (
                          <button
                            key={g}
                            type="button"
                            className={`hg-pill ${heroGender === g ? "active" : ""}`}
                            onClick={() => {
                              stopHeroAudio();
                              setHeroGender(g);
                            }}
                          >
                            {g === "all" ? "All" : g}
                          </button>
                        ))}
                      </div>
                      <select
                        aria-label="Preview Language"
                        className="hero-lang-select"
                        value={heroLocale}
                        onChange={(e) => {
                          stopHeroAudio();
                          setHeroLocale(e.target.value);
                        }}
                      >
                        {indianLocales.length > 0 && (
                          <optgroup label="Indian Languages">
                            {indianLocales.map((loc) => (
                              <option key={loc} value={loc}>
                                {formatLocaleName(loc)}
                              </option>
                            ))}
                          </optgroup>
                        )}
                        <optgroup label="All World Languages">
                          {worldLocales.map((loc) => (
                            <option key={loc} value={loc}>
                              {formatLocaleName(loc)}
                            </option>
                          ))}
                        </optgroup>
                      </select>
                    </div>

                    <div className={`hero-waveform ${heroPlaying ? "is-playing" : "is-idle"}`} aria-hidden="true">
                      {waveHeights.map((h, i) => (
                        <span
                          key={i}
                          className="hero-wave-bar"
                          style={{
                            height: `${h}%`,
                            animationDelay: `${(i % 7) * 0.12}s`,
                          }}
                        />
                      ))}
                    </div>
                    <div className="device-timer-row">
                      <span className="mono-time">
                        00:00:{String(heroSeconds).padStart(2, "0")}
                      </span>
                      <button
                        type="button"
                        id="heroDemoPlayBtn"
                        className={`device-play-chip ${heroPlaying ? "active" : ""}`}
                        onClick={toggleHeroPreview}
                      >
                        <span>{heroPlaying ? "❚❚" : "▶"}</span> {heroPlaying ? "Stop" : "Preview"}
                      </button>
                    </div>
                  </div>

                  <div className="device-transcript-bubble">
                    <div className="bubble-header">
                      <span className="bubble-avatar">
                        {(heroDemoVoice.actorName || "V").slice(0, 1).toUpperCase()}
                      </span>
                      <span className="bubble-name">
                        {heroDemoVoice.actorName}
                        {heroDemoVoice.gender ? ` (${heroDemoVoice.gender})` : ""} &bull; Voxora
                      </span>
                      <span className="bubble-tag">{heroNlpTag}</span>
                    </div>
                    <p className="bubble-text">&ldquo;{heroDemoText}&rdquo;</p>
                  </div>

                  <div className="device-bottom-strip">
                    <div className="mini-line">
                      <span className="mini-dot" />
                      <span>NLP Prosody Active &bull; {heroLocale}</span>
                    </div>
                    <button
                      type="button"
                      className="device-mic-btn open-studio-trigger"
                      onClick={() => openStudio("tts")}
                      aria-label="Open Voice Studio"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                        <line x1="12" y1="19" x2="12" y2="23" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            </section>

            <div className="hero-footer-bar">
              <div className="promo-strip">
                <span>Every voice actor, dialect, and MP3 download is open and free to use</span>
                <button
                  type="button"
                  className="promo-link open-studio-trigger"
                  onClick={() => openStudio("tts")}
                >
                  <span className="promo-plus">+</span> Open Speech Studio
                </button>
              </div>
              <div className="partner-logos" aria-label="Trusted by creative teams">
                <span className="partner-item">AudioCraft</span>
                <span className="partner-item">StoryGrid</span>
                <span className="partner-item">CastWave</span>
                <span className="partner-item">DubFlow</span>
                <span className="partner-item">EchoFrame</span>
              </div>
            </div>
          </div>
        </div>

        <main className="page-main">
          <section id="how-it-works" className="section-wrap">
            <div className="section-head">
              <span className="eyebrow">Simple Workflow</span>
              <h2 className="section-title">Written draft to studio audio in three steps</h2>
              <p className="section-desc">
                Built for independent creators, educators, and software teams who want natural speech without studio overhead.
              </p>
            </div>

            <div className="usecase-grid">
              <div className="usecase-card">
                <div className="uc-badge">STEP 01 &bull; SELECT ACTOR</div>
                <h3>Pick a Named Voice</h3>
                <p>Choose from over 300 regional and global voice actors including Aria, Madhur, Tanishaa, and Nanami.</p>
              </div>
              <div className="usecase-card">
                <div className="uc-badge">STEP 02 &bull; SET CADENCE</div>
                <h3>Lock Vocal Style</h3>
                <p>Apply Calm, Warm, Professional, Energetic, or Dramatic presets so your tone stays steady across languages.</p>
              </div>
              <div className="usecase-card">
                <div className="uc-badge">STEP 03 &bull; SAVE AUDIO</div>
                <h3>Render &amp; Export MP3</h3>
                <p>Preview speech with automatic punctuation pacing and download clean MP3 files directly to your device.</p>
              </div>
            </div>
          </section>

          <section id="voices" className="section-wrap">
            <div className="section-head">
              <span className="eyebrow">Voice Cast</span>
              <h2 className="section-title">Distinctive voices for every project</h2>
              <p className="section-desc">
                Select any featured actor below to open the studio with their language and cadence preset ready.
              </p>
            </div>

            <div className="voice-cards-grid">
              {FEATURED_VOICES.map((v) => (
                <article key={v.actor} className="voice-card">
                  <div className="vc-top">
                    <span className={`vc-avatar ${v.avatarClass}`}>{v.initials}</span>
                    <div>
                      <h3>
                        {v.actor} <span className="free-chip">FREE</span>
                      </h3>
                      <span className="vc-meta">{v.meta}</span>
                    </div>
                  </div>
                  <p>{v.desc}</p>
                  <button
                    type="button"
                    className="btn-soft use-voice-btn"
                    onClick={() => selectPreset(v.locale, v.tone, v.sample, v.actor)}
                  >
                    Load {v.actor} &rarr;
                  </button>
                </article>
              ))}
            </div>

            <div className="center-cta-row">
              <button
                type="button"
                className="btn-outline open-voices-trigger"
                onClick={() => openStudio("voices")}
              >
                Explore All 300+ Voice Actors &rarr;
              </button>
            </div>
          </section>

          <section id="use-cases" className="section-wrap">
            <div className="section-head">
              <span className="eyebrow">Applications</span>
              <h2 className="section-title">Built for creators, educators, and builders</h2>
            </div>

            <div className="usecase-grid">
              <div className="usecase-card">
                <div className="uc-badge">LOCALIZATION</div>
                <h3>Cross-Border Localization</h3>
                <p>Adapt video scripts into Bengali, Hindi, Spanish, or Japanese while keeping your pacing and vocal warmth consistent.</p>
              </div>
              <div className="usecase-card">
                <div className="uc-badge">PUBLISHING</div>
                <h3>Long-Form Narration</h3>
                <p>Produce chapter-length audio for lessons, newsletters, and podcasts with punctuation-aware rhythm.</p>
              </div>
              <div className="usecase-card">
                <div className="uc-badge">PROTOTYPING</div>
                <h3>Interactive Voice Flows</h3>
                <p>Test spoken responses in real time using Live Mic Conversation and Enter-to-Speak directly in your browser.</p>
              </div>
            </div>
          </section>

          <section id="free-access" className="section-wrap">
            <div className="free-suite-card">
              <div className="free-suite-left">
                <span className="eyebrow">Open Access</span>
                <h2 className="section-title">Full studio access without subscriptions.</h2>
                <p className="section-desc">
                  Create without character quotas, credit packs, or locked tiers. Every dialect, cadence preset, and MP3 export stays open.
                </p>
                <div className="free-cta-group">
                  <button
                    type="button"
                    className="btn-gradient open-studio-trigger"
                    onClick={() => openStudio("tts")}
                  >
                    Launch Speech Studio &rarr;
                  </button>
                </div>
              </div>
              <div className="free-suite-grid">
                <div className="free-perk">
                  <strong>Always Free</strong>
                  <span>No usage caps or sign-up</span>
                </div>
                <div className="free-perk">
                  <strong>300+ Actors</strong>
                  <span>Named voices across 140+ locales</span>
                </div>
                <div className="free-perk">
                  <strong>7 Cadence Locks</strong>
                  <span>Consistent rate &amp; pitch presets</span>
                </div>
                <div className="free-perk">
                  <strong>Direct MP3</strong>
                  <span>Saved in SQLite &amp; one-click export</span>
                </div>
              </div>
            </div>
          </section>

          <section id="faq" className="section-wrap faq-section">
            <div className="section-head">
              <span className="eyebrow">Questions</span>
              <h2 className="section-title">Frequently asked</h2>
            </div>

            <div className="faq-list">
              <details className="faq-item" open>
                <summary>Is every voice actor on Voxora free to use?</summary>
                <p>Yes. All 300+ voice actors across English, Hindi, Bengali, Tamil, Japanese, Spanish, and 140+ locales are available without subscriptions or credit limits.</p>
              </details>
              <details className="faq-item">
                <summary>How does Same-Tone Lock work across languages?</summary>
                <p>Same-Tone Lock keeps your chosen speaking rate, pitch offset, and volume profile steady when switching from one language to another.</p>
              </details>
              <details className="faq-item">
                <summary>What does Human Reaction (NLP) add to the audio?</summary>
                <p>It inspects punctuation and sentence emphasis on the Node.js server to subtly vary pitch and speed so lines sound natural and conversational.</p>
              </details>
            </div>
          </section>
        </main>

        <footer className="site-footer">
          <div className="footer-inner">
            <div className="footer-brand">
              <span className="brand-name">Voxora</span>
              <p>Open Multilingual Voice &amp; Speech Studio (React + Node.js + SQLite).</p>
            </div>
            <div className="footer-links">
              <button type="button" className="footer-link-btn open-studio-trigger" onClick={() => openStudio("tts")}>
                Studio
              </button>
              <button type="button" className="footer-link-btn open-voices-trigger" onClick={() => openStudio("voices")}>
                Voice Cast
              </button>
              <a href="#use-cases">Applications</a>
              <a href="#free-access">Open Access</a>
            </div>
          </div>
        </footer>
      </div>

      {/* =========================================================
          VIEW 2: DEDICATED REACT SPEECH STUDIO (#/studio)
      ========================================================== */}
      <div id="studioView" className="studio-page" hidden={view !== "studio"}>
        <aside className="app-sidebar">
          <div className="sidebar-top">
            <button type="button" className="brand-logo sidebar-brand" onClick={openLanding} title="Back to Landing Page">
              <span className="brand-mark">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <rect x="3" y="8" width="3" height="8" rx="1.5" fill="currentColor" />
                  <rect x="8.5" y="4" width="3" height="16" rx="1.5" fill="currentColor" />
                  <rect x="14" y="6" width="3" height="12" rx="1.5" fill="currentColor" />
                  <rect x="19.5" y="9" width="3" height="6" rx="1.5" fill="currentColor" />
                </svg>
              </span>
              <span className="brand-name">Voxora</span>
            </button>

            <button type="button" className="back-home-btn" onClick={openLanding}>
              &larr; Home
            </button>
          </div>

          <nav className="sidebar-nav" aria-label="Studio Workspace">
            <button
              type="button"
              className={`sidebar-tab ${studioTab === "tts" ? "active" : ""}`}
              onClick={() => setStudioTab("tts")}
            >
              <span>Text to Speech</span>
            </button>
            <button
              type="button"
              className={`sidebar-tab ${studioTab === "voices" ? "active" : ""}`}
              onClick={() => setStudioTab("voices")}
            >
              <span>All Voices</span>
              <span id="totalVoicesCount" className="sidebar-badge">{allVoices.length}</span>
            </button>
            <button
              type="button"
              className={`sidebar-tab ${studioTab === "history" ? "active" : ""}`}
              onClick={() => setStudioTab("history")}
            >
              <span>History</span>
              <span id="historyCount" className="sidebar-badge">{historyItems.length}</span>
            </button>
          </nav>

          <div className="sidebar-footer">
            <div className="sidebar-engine-card">
              <div className="engine-row">
                <span className={`dot ${neuralOnline ? "online" : ""}`} />
                <strong>{engineLabel}</strong>
              </div>
              <small>Node.js + SQLite Persistent Studio</small>
            </div>
          </div>
        </aside>

        <div className="app-main">
          <header className="app-topbar">
            <div className="topbar-title-group">
              <h1>
                {studioTab === "voices"
                  ? "All Named Voices"
                  : studioTab === "history"
                  ? "Generation History"
                  : "Text to Speech"}
              </h1>
              <span className="topbar-sub">
                {studioTab === "voices"
                  ? "Browse, search, and select any voice actor — 100% Free"
                  : studioTab === "history"
                  ? "Saved in SQLite database — replay or download anytime"
                  : "Synthesize lifelike speech across all world languages — 100% Free"}
              </span>
            </div>
            <div className="topbar-presets">
              <button type="button" className="preset-chip" onClick={() => selectPreset("en-US", "warm", "en", "Aria")}>Aria (EN)</button>
              <button type="button" className="preset-chip" onClick={() => selectPreset("hi-IN", "professional", "hi", "Madhur")}>Madhur (HI)</button>
              <button type="button" className="preset-chip" onClick={() => selectPreset("bn-IN", "calm", "bn", "Tanishaa")}>Tanishaa (BN)</button>
              <button type="button" className="preset-chip" onClick={() => selectPreset("ja-JP", "energetic", "ja", "Nanami")}>Nanami (JA)</button>
            </div>
          </header>

          {/* Tab 1: Text to Speech */}
          <div id="tabTTS" className="studio-workspace-grid" hidden={studioTab !== "tts"}>
            <section className="studio-canvas-card">
              <div className="label-row">
                <label htmlFor="textInput">Script / Text</label>
                <div className="script-quick-actions">
                  <span id="charCount" className="char-counter">
                    {text.length.toLocaleString()} / 2,500 chars
                  </span>
                  <button
                    id="sampleBtn"
                    type="button"
                    className="chip-btn"
                    onClick={() => {
                      const prefix = (selectedLocale || "en").split("-")[0];
                      setText(SAMPLE_TEXTS[prefix] || SAMPLE_TEXTS.en);
                    }}
                  >
                    Load Sample
                  </button>
                </div>
              </div>

              <textarea
                id="textInput"
                ref={textRef}
                maxLength={2500}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && enterToSpeak) {
                    e.preventDefault();
                    generateSpeech();
                  }
                }}
                placeholder="Start typing here or paste any script... Switch languages anytime while keeping your vocal tone locked."
              />

              <div className="studio-toggles-row">
                <button
                  id="liveMicBtn"
                  type="button"
                  className={`btn-soft ${isListening ? "recording" : ""}`}
                  onClick={toggleLiveMic}
                >
                  <span className="mic-dot" />
                  {isListening ? "Stop Live Mic" : "Live Mic Conversation"}
                </button>
                <label className="toggle-pill">
                  <input
                    id="enterToSpeak"
                    type="checkbox"
                    checked={enterToSpeak}
                    onChange={(e) => setEnterToSpeak(e.target.checked)}
                  />
                  <span>Enter to Speak Live</span>
                </label>
                <label className="toggle-pill">
                  <input
                    id="humanReactionToggle"
                    type="checkbox"
                    checked={humanReaction}
                    onChange={(e) => setHumanReaction(e.target.checked)}
                  />
                  <span>Human Reaction (NLP)</span>
                </label>
              </div>

              <div className="studio-generate-bar">
                <span id="statusMsg" className="status-msg" role="status" aria-live="polite">
                  {statusMsg}
                </span>
                <button
                  id="generateBtn"
                  type="button"
                  className="btn-gradient btn-generate"
                  disabled={isGenerating}
                  onClick={() => generateSpeech()}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <polygon points="5 3 19 12 5 21 5 3" />
                  </svg>
                  {isGenerating ? "Generating..." : "Generate Voice"}
                </button>
              </div>

              {audioUrl && (
                <div id="playerWrap" className="player-wrap visible">
                  <div className="player-top">
                    <span className="player-label">Generated Audio</span>
                    <a id="downloadLink" className="download-pill" href={audioUrl} download={downloadName}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 10 12 15 17 10" />
                        <line x1="12" y1="15" x2="12" y2="3" />
                      </svg>
                      Download MP3
                    </a>
                  </div>
                  <audio ref={audioPlayerRef} src={audioUrl} controls />
                </div>
              )}
            </section>

            <aside className="studio-settings-pane">
              <div className="field-group">
                <label htmlFor="languageSelect">Language / Locale</label>
                <select
                  id="languageSelect"
                  value={selectedLocale}
                  onChange={(e) => setSelectedLocale(e.target.value)}
                >
                  {indianLocales.length > 0 && (
                    <optgroup label={`Indian Languages (${indianLocales.length})`}>
                      {indianLocales.map((loc) => (
                        <option key={loc} value={loc}>
                          {formatLocaleName(loc)}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  <optgroup label={`All World Languages (${worldLocales.length})`}>
                    {worldLocales.map((loc) => (
                      <option key={loc} value={loc}>
                        {formatLocaleName(loc)}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>

              <div className="field-group">
                <div className="label-row">
                  <label htmlFor="voiceSelect">Voice Actor (All Free)</label>
                  <div className="studio-gender-pills" role="group" aria-label="Filter Voice Gender">
                    {["all", "Female", "Male"].map((g) => (
                      <button
                        key={g}
                        type="button"
                        className={`sg-pill ${studioGender === g ? "active" : ""}`}
                        onClick={() => setStudioGender(g)}
                      >
                        {g === "all" ? "All" : g}
                      </button>
                    ))}
                  </div>
                </div>
                <select
                  id="voiceSelect"
                  value={selectedVoiceId}
                  onChange={(e) => setSelectedVoiceId(e.target.value)}
                >
                  {localeVoices.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.actorName}
                      {v.gender ? ` (${v.gender})` : ""} — Free
                    </option>
                  ))}
                </select>
              </div>

              <div className="pane-block">
                <div className="label-row">
                  <label>Same-Tone Lock</label>
                  <span className="pane-hint">Locked across languages</span>
                </div>
                <div className="tone-grid">
                  {Object.keys(TONE_PRESETS).map((tone) => (
                    <button
                      key={tone}
                      type="button"
                      className={`tone-btn ${currentTone === tone ? "active" : ""}`}
                      onClick={() => applyTone(tone)}
                    >
                      {tone.charAt(0).toUpperCase() + tone.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pane-block sliders-stack">
                <div className="slider-card">
                  <div className="slider-header">
                    <span>Speaking Rate</span>
                    <span className="mono-val">
                      {ratePct >= 0 ? "+" : ""}
                      {ratePct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="-40"
                    max="40"
                    value={ratePct}
                    onChange={(e) => setRatePct(Number(e.target.value))}
                  />
                  <div className="slider-scale">
                    <span>Slower</span>
                    <span>Normal</span>
                    <span>Faster</span>
                  </div>
                </div>

                <div className="slider-card">
                  <div className="slider-header">
                    <span>Vocal Pitch</span>
                    <span className="mono-val">
                      {pitchHz >= 0 ? "+" : ""}
                      {pitchHz}Hz
                    </span>
                  </div>
                  <input
                    type="range"
                    min="-40"
                    max="40"
                    value={pitchHz}
                    onChange={(e) => setPitchHz(Number(e.target.value))}
                  />
                  <div className="slider-scale">
                    <span>Deeper</span>
                    <span>Natural</span>
                    <span>Brighter</span>
                  </div>
                </div>
              </div>
            </aside>
          </div>

          {/* Tab 2: All Voices Directory */}
          <div id="tabVoices" className="voices-directory-card" hidden={studioTab !== "voices"}>
            <div className="directory-toolbar">
              <input
                id="voiceSearchInput"
                type="search"
                className="directory-search"
                value={voiceSearch}
                onChange={(e) => setVoiceSearch(e.target.value)}
                placeholder="Search by voice name (e.g. Aria, Madhur, Tanishaa) or language (hi-IN, bn-IN, Arabic)..."
              />
              <div className="directory-filters">
                {["all", "Female", "Male"].map((g) => (
                  <button
                    key={g}
                    type="button"
                    className={`filter-pill ${genderFilter === g ? "active" : ""}`}
                    onClick={() => setGenderFilter(g)}
                  >
                    {g === "all" ? "All" : g}
                  </button>
                ))}
              </div>
            </div>
            <div className="voices-directory-grid">
              {directoryVoices.length === 0 ? (
                <div className="history-empty">No matching voices found. Try another name or locale.</div>
              ) : (
                directoryVoices.map((v, idx) => (
                  <div key={v.id} className="dir-voice-card">
                    <div className="dir-voice-head">
                      <span className={`vc-avatar ${AVATAR_CLASSES[idx % AVATAR_CLASSES.length]}`}>
                        {v.actorName.slice(0, 2).toUpperCase()}
                      </span>
                      <div>
                        <h4>
                          {v.actorName} <span className="free-chip">FREE</span>
                        </h4>
                        <div className="dir-voice-sub">
                          {formatLocaleName(v.locale)}
                          {v.gender ? ` • ${v.gender}` : ""}
                        </div>
                      </div>
                    </div>
                    <div className="dir-voice-actions">
                      <button
                        type="button"
                        className="btn-soft"
                        onClick={() =>
                          selectPreset(v.locale, currentTone, v.locale.split("-")[0], v.actorName)
                        }
                      >
                        Use in Studio &rarr;
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Tab 3: SQLite Persistent History */}
          <div id="tabHistory" className="history-view-card" hidden={studioTab !== "history"}>
            <div className="history-header">
              <div>
                <h3>{neuralOnline ? "Generation History (SQLite)" : "Generation History (Session)"}</h3>
                <p>
                  {neuralOnline
                    ? "Saved automatically to local SQLite database — replay or delete any clip."
                    : "Saved for this browser session — click Play to replay via Browser Speech."}
                </p>
              </div>
            </div>
            <div className="history-list">
              {historyItems.length === 0 ? (
                <div className="history-empty">
                  No clips saved in SQLite yet. Switch to Text to Speech and click Generate Voice.
                </div>
              ) : (
                historyItems.map((item) => (
                  <div key={item.id} className="history-item">
                    <div>
                      <div className="history-text">
                        {item.text.length > 72 ? `${item.text.slice(0, 72)}...` : item.text}
                      </div>
                      <div className="history-meta">
                        <strong>{item.actor_name}</strong> &bull; {item.locale} &bull; Tone:{" "}
                        <strong>{item.tone}</strong>
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: "8px" }}>
                      <button type="button" className="btn-soft" onClick={() => playHistoryClip(item)}>
                        Play
                      </button>
                      <button
                        type="button"
                        className="btn-soft"
                        onClick={() => handleDeleteHistory(item.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
