const API_BASE = window.location.protocol === "file:" ? "http://127.0.0.1:5050" : "";

const TONE_PRESETS = {
  neutral:      { ratePct: 0,   pitchHz: 0,   webRate: 1.0,  webPitch: 1.0 },
  calm:         { ratePct: -12, pitchHz: -15, webRate: 0.88, webPitch: 0.90 },
  warm:         { ratePct: -6,  pitchHz: -5,  webRate: 0.94, webPitch: 0.96 },
  professional: { ratePct: 2,   pitchHz: -8,  webRate: 1.02, webPitch: 0.94 },
  energetic:    { ratePct: 14,  pitchHz: 18,  webRate: 1.14, webPitch: 1.12 },
  dramatic:     { ratePct: -10, pitchHz: -22, webRate: 0.90, webPitch: 0.84 },
  cheerful:     { ratePct: 8,   pitchHz: 12,  webRate: 1.08, webPitch: 1.08 },
};

const SAMPLE_TEXTS = {
  "en": "Hello! This is a demonstration of consistent vocal tone across different languages.",
  "hi": "नमस्ते! यह विभिन्न भाषाओं में एक समान आवाज़ के टोन का प्रदर्शन है।",
  "bn": "নমস্কার! এটি বিভিন্ন ভাষায় একই রকম কণ্ঠস্বরের টোনের একটি প্রদর্শনী।",
  "ta": "வணக்கம்! இது பல்வேறு மொழிகளில் ஒரே மாதிரியான குரல் தொனியின் செயல்விளக்கம் ஆகும்.",
  "te": "నమస్కారం! ఇది వివిధ భాషలలో ఒకే రకమైన స్వర టోన్ యొక్క ప్రదర్శన.",
  "mr": "नमस्कार! हे विविध भाषांमध्ये एकसमान आवाजाच्या टोनचे प्रात्यक्षिक आहे.",
  "gu": "નમસ્તે! આ વિવિધ ભાષાઓમાં એકસમાન અવાજના ટોનનું પ્રદર્શન છે.",
  "kn": "ನಮಸ್ಕಾರ! ಇದು ವಿವಿಧ ಭಾಷೆಗಳಲ್ಲಿ ಒಂದೇ ರೀತಿಯ ಧ್ವನಿ ಟೋನ್‌ನ ಪ್ರదర్శನವಾಗಿದೆ.",
  "ml": "നമസ്കാരം! വിവിധ ഭാഷകളിൽ ഒരേ സ്വരത്തിലുള്ള ശബ്ദത്തിന്റെ പ്രകടനമാണിത്.",
  "pa": "ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਇਹ ਵੱਖ-ਵੱਖ ਭਾਸ਼ਾਵਾਂ ਵਿੱਚ ਇੱਕੋ ਜਿਹੇ ਆਵਾਜ਼ ਦੇ ਟੋਨ ਦਾ ਪ੍ਰਦਰਸ਼ਨ ਹੈ।",
  "ur": "السلام علیکم! یہ مختلف زبانوں میں یکساں آواز کے ٹون کا مظاہرہ ہے۔",
  "es": "¡Hola! Esta es una demostración de un tono vocal consistente en diferentes idiomas.",
  "fr": "Bonjour ! Ceci est une démonstration d'un ton vocal cohérent dans différentes langues.",
  "de": "Hallo! Dies ist eine Demonstration eines einheitlichen Stimmtons in verschiedenen Sprachen.",
  "ja": "こんにちは！これは異なる言語間で一貫した声のトーンのデモンストレーションです。",
  "ko": "안녕하세요! 다양한 언어에서 일관된 목소리 톤을 보여주는 데모입니다。",
  "ar": "مرحباً! هذا عرض لنبرة صوت متسقة عبر لغات مختلفة.",
  "pt": "Olá! Esta é uma demonstração de um tom vocal consistente em diferentes idiomas.",
  "ru": "Привет! Это демонстрация единого тона голоса на разных языках мира.",
  "zh": "你好！这是在不同语言中保持一致声音语调的演示。",
  "it": "Ciao! Questa è una dimostrazione di un tono vocale coerente in diverse lingue.",
  "tr": "Merhaba! Bu, farklı dillerde tutarlı bir ses tonunun gösterimidir.",
  "id": "Halo! Ini adalah demonstrasi nada vokal yang konsisten di berbagai bahasa.",
  "vi": "Xin chào! Đây là bản trình diễn giọng nói nhất quán qua nhiều ngôn ngữ.",
  "th": "สวัสดี! นี่คือการสาธิตโทนเสียงที่สม่ำเสมอในภาษาต่างๆ",
  "nl": "Hallo! Dit is een demonstratie van een consistente stemtoon in verschillende talen.",
  "pl": "Cześć! To jest demonstracja spójnego tonu głosu w różnych językach.",
  "uk": "Привіт! Це демонстрація послідовного тону голосу різними мовами.",
  "sw": "Habari! Huu ni mfano wa sauti thabiti katika lugha mbalimbali.",
  "fa": "سلام! این یک نمایش از لحن صدای یکسان در زبان‌های مختلف است.",
  "el": "Γεια σας! Αυτή είναι μια επίδειξη σταθερού τόνου φωνής σε διάφορες γλώσσες.",
  "sv": "Hej! Det här är en demonstration av en konsekvent röstton på olika språk.",
  "ms": "Hai! Ini ialah demonstrasi nada vokal yang konsisten merentas pelbagai bahasa.",
  "fil": "Kumusta! Ito ay isang demonstrasyon ng pare-parehong tono ng boses sa iba't ibang wika.",
};

const INDIAN_LOCALE_NAMES = {
  "hi-IN": "Hindi (India) — hi-IN",
  "bn-IN": "Bengali (India) — bn-IN",
  "ta-IN": "Tamil (India) — ta-IN",
  "te-IN": "Telugu (India) — te-IN",
  "mr-IN": "Marathi (India) — mr-IN",
  "gu-IN": "Gujarati (India) — gu-IN",
  "kn-IN": "Kannada (India) — kn-IN",
  "ml-IN": "Malayalam (India) — ml-IN",
  "pa-IN": "Punjabi (India) — pa-IN",
  "ur-IN": "Urdu (India) — ur-IN",
  "en-IN": "English (India) — en-IN",
};

const AVATAR_CLASSES = ["av-coral", "av-violet", "av-amber", "av-rose"];

const langNamesIntl = typeof Intl !== "undefined" && Intl.DisplayNames
  ? new Intl.DisplayNames(["en"], { type: "language" })
  : null;
const regionNamesIntl = typeof Intl !== "undefined" && Intl.DisplayNames
  ? new Intl.DisplayNames(["en"], { type: "region" })
  : null;

function formatLocaleName(locale) {
  if (INDIAN_LOCALE_NAMES[locale]) return INDIAN_LOCALE_NAMES[locale];
  try {
    const parts = locale.split("-");
    const langCode = parts[0];
    const regionCode = parts.length > 1 ? parts[parts.length - 1] : "";
    const langName = langNamesIntl ? langNamesIntl.of(langCode) : langCode;
    const regionName = regionCode && regionNamesIntl && /^[A-Z]{2}$/.test(regionCode)
      ? regionNamesIntl.of(regionCode)
      : regionCode;
    if (langName && regionName) {
      return `${langName} (${regionName}) — ${locale}`;
    }
    if (langName) return `${langName} — ${locale}`;
  } catch (_) {}
  return locale;
}

let neuralAvailable = false;
let allVoices = [];
let currentTone = "neutral";
let lastAudioUrl = null;
let clipCounter = 0;
let genderFilter = "all";

const el = {
  landingView: document.getElementById("landingView"),
  studioView: document.getElementById("studioView"),
  backToLandingBtn: document.getElementById("backToLandingBtn"),
  backHomePill: document.getElementById("backHomePill"),
  sidebarTabs: document.querySelectorAll(".sidebar-tab"),
  tabTTS: document.getElementById("tabTTS"),
  tabVoices: document.getElementById("tabVoices"),
  tabHistory: document.getElementById("tabHistory"),
  studioPageTitle: document.getElementById("studioPageTitle"),
  studioPageSub: document.getElementById("studioPageSub"),
  engineDot: document.getElementById("engineDot"),
  engineText: document.getElementById("engineText"),
  studioEngineDot: document.getElementById("studioEngineDot"),
  studioEngineText: document.getElementById("studioEngineText"),
  languageSelect: document.getElementById("languageSelect"),
  voiceSelect: document.getElementById("voiceSelect"),
  toneButtons: document.querySelectorAll(".tone-btn"),
  rateSlider: document.getElementById("rateSlider"),
  pitchSlider: document.getElementById("pitchSlider"),
  rateVal: document.getElementById("rateVal"),
  pitchVal: document.getElementById("pitchVal"),
  textInput: document.getElementById("textInput"),
  charCount: document.getElementById("charCount"),
  generateBtn: document.getElementById("generateBtn"),
  sampleBtn: document.getElementById("sampleBtn"),
  liveMicBtn: document.getElementById("liveMicBtn"),
  enterToSpeak: document.getElementById("enterToSpeak"),
  humanReactionToggle: document.getElementById("humanReactionToggle"),
  playerWrap: document.getElementById("playerWrap"),
  audioPlayer: document.getElementById("audioPlayer"),
  downloadLink: document.getElementById("downloadLink"),
  statusMsg: document.getElementById("statusMsg"),
  historyList: document.getElementById("historyList"),
  historyCount: document.getElementById("historyCount"),
  totalVoicesCount: document.getElementById("totalVoicesCount"),
  voiceSearchInput: document.getElementById("voiceSearchInput"),
  filterPills: document.querySelectorAll(".filter-pill"),
  voicesDirectoryGrid: document.getElementById("voicesDirectoryGrid"),
  heroWaveform: document.getElementById("heroWaveform"),
  heroDemoPlayBtn: document.getElementById("heroDemoPlayBtn"),
  heroPlayIcon: document.getElementById("heroPlayIcon"),
  heroToneTag: document.getElementById("heroToneTag"),
};

/**
 * Give every voice in the project a crisp, human-friendly persona name.
 * Example: "hi-IN-MadhurNeural" -> "Madhur", "en-US-AvaMultilingualNeural" -> "Ava Multilingual"
 */
function extractActorName(voice) {
  const id = voice.id || "";
  const parts = id.split("-");
  if (parts.length >= 3) {
    let raw = parts.slice(2).join("-");
    raw = raw.replace(/Neural$/i, "");
    raw = raw.replace(/([a-z])([A-Z])/g, "$1 $2");
    return raw.trim() || voice.name;
  }
  return (voice.name || id)
    .replace(/^Microsoft\s+/i, "")
    .replace(/\s+Online\s*\(Natural\)\s*-\s*.*$/i, "")
    .trim();
}

async function init() {
  initHeroWaveform();
  initScrollReveals();
  bindEvents();
  applyTonePreset("neutral");
  updateCharCounter();
  syncRouteFromHash();

  await checkBackend();
  if (neuralAvailable) {
    await loadNeuralVoices();
  } else {
    loadWebSpeechVoices();
  }
}

/* =========================================
   Scroll-Triggered Staggered Reveals
========================================= */
function initScrollReveals() {
  const targets = document.querySelectorAll(
    "#landingView .section-head, #landingView .usecase-card, #landingView .voice-card, #landingView .free-suite-card, #landingView .free-perk, #landingView .faq-item, #landingView .site-footer"
  );

  if (!targets.length) return;

  // Stagger siblings within the same parent grid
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
}

/* =========================================
   Two-View Router (Landing Page <-> Studio App)
========================================= */
function showStudioView(pushHash = true) {
  el.landingView.hidden = true;
  el.studioView.hidden = false;
  window.scrollTo({ top: 0, behavior: "instant" });
  if (pushHash && window.location.hash !== "#/studio") {
    history.pushState(null, "", "#/studio");
  }
}

function showLandingView(pushHash = true) {
  el.studioView.hidden = true;
  el.landingView.hidden = false;
  window.scrollTo({ top: 0, behavior: "instant" });
  if (pushHash && window.location.hash === "#/studio") {
    history.pushState(null, "", "#home");
  }
}

function syncRouteFromHash() {
  if (window.location.hash === "#/studio") {
    showStudioView(false);
  } else {
    showLandingView(false);
  }
}

function switchStudioTab(tabName) {
  el.sidebarTabs.forEach((t) => {
    t.classList.toggle("active", t.dataset.studioTab === tabName);
  });

  el.tabTTS.hidden = tabName !== "tts";
  if (el.tabVoices) el.tabVoices.hidden = tabName !== "voices";
  el.tabHistory.hidden = tabName !== "history";

  if (el.studioPageTitle && el.studioPageSub) {
    if (tabName === "voices") {
      el.studioPageTitle.textContent = "All Named Voices";
      el.studioPageSub.textContent = "Browse, search, and select any voice actor — 100% Free";
    } else if (tabName === "history") {
      el.studioPageTitle.textContent = "Generation History";
      el.studioPageSub.textContent = "Replay or download any synthesized MP3 clip";
    } else {
      el.studioPageTitle.textContent = "Text to Speech";
      el.studioPageSub.textContent = "Synthesize lifelike speech across 140+ locales — 100% Free";
    }
  }
}

/* =========================================
   Hero Waveform & Interactive Preview
========================================= */
let heroWaveTimer = null;
let heroPlaying = false;
let heroDemoAudio = null;

function initHeroWaveform() {
  if (!el.heroWaveform) return;
  const barCount = 28;
  el.heroWaveform.innerHTML = "";
  const baseHeights = [22, 34, 48, 28, 60, 76, 52, 88, 94, 66, 44, 70, 86, 54, 38, 64, 92, 74, 48, 82, 58, 40, 68, 52, 34, 46, 30, 20];
  for (let i = 0; i < barCount; i++) {
    const bar = document.createElement("span");
    bar.className = "hero-wave-bar";
    bar.style.height = `${baseHeights[i % baseHeights.length]}%`;
    el.heroWaveform.appendChild(bar);
  }
}

function setHeroWaveAnimating(active) {
  heroPlaying = active;
  if (el.heroPlayIcon) {
    el.heroPlayIcon.textContent = active ? "❚❚" : "▶";
  }
  if (heroWaveTimer) {
    clearInterval(heroWaveTimer);
    heroWaveTimer = null;
  }
  if (!active || !el.heroWaveform) {
    initHeroWaveform();
    return;
  }
  const bars = el.heroWaveform.querySelectorAll(".hero-wave-bar");
  heroWaveTimer = setInterval(() => {
    bars.forEach((b) => {
      const h = 18 + Math.floor(Math.random() * 80);
      b.style.height = `${h}%`;
    });
  }, 140);
}

async function toggleHeroPreview() {
  if (heroPlaying) {
    if (heroDemoAudio) {
      heroDemoAudio.pause();
      heroDemoAudio.currentTime = 0;
    }
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    setHeroWaveAnimating(false);
    return;
  }

  const previewText = "Switch seamlessly from English to Bengali or Hindi while preserving the exact same calm narrative cadence.";
  setHeroWaveAnimating(true);

  if (neuralAvailable) {
    try {
      const res = await fetch(`${API_BASE}/api/synthesize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: previewText,
          voice: "en-US-AriaNeural",
          locale: "en-US",
          tone: "warm",
          human_reaction: true,
        }),
      });
      if (!res.ok) throw new Error("Preview unavailable");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      heroDemoAudio = new Audio(url);
      heroDemoAudio.onended = () => setHeroWaveAnimating(false);
      await heroDemoAudio.play();
      return;
    } catch (_) {}
  }

  if (window.speechSynthesis) {
    const utter = new SpeechSynthesisUtterance(previewText);
    utter.rate = 0.95;
    utter.onend = () => setHeroWaveAnimating(false);
    utter.onerror = () => setHeroWaveAnimating(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
  } else {
    setTimeout(() => setHeroWaveAnimating(false), 3000);
  }
}

/* =========================================
   Event Binding
========================================= */
function bindEvents() {
  window.addEventListener("hashchange", syncRouteFromHash);

  document.querySelectorAll(".open-studio-trigger").forEach((btn) => {
    btn.addEventListener("click", () => {
      switchStudioTab("tts");
      showStudioView(true);
    });
  });

  document.querySelectorAll(".open-voices-trigger").forEach((btn) => {
    btn.addEventListener("click", () => {
      switchStudioTab("voices");
      showStudioView(true);
    });
  });

  if (el.backToLandingBtn) {
    el.backToLandingBtn.addEventListener("click", () => showLandingView(true));
  }
  if (el.backHomePill) {
    el.backHomePill.addEventListener("click", () => showLandingView(true));
  }

  el.sidebarTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      switchStudioTab(tab.dataset.studioTab);
    });
  });

  el.toneButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      el.toneButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      applyTonePreset(btn.dataset.tone);
    });
  });

  el.rateSlider.addEventListener("input", () => {
    const v = Number(el.rateSlider.value);
    el.rateVal.textContent = `${v >= 0 ? "+" : ""}${v}%`;
  });

  el.pitchSlider.addEventListener("input", () => {
    const v = Number(el.pitchSlider.value);
    el.pitchVal.textContent = `${v >= 0 ? "+" : ""}${v}Hz`;
  });

  el.languageSelect.addEventListener("change", populateVoicesForLanguage);
  el.textInput.addEventListener("input", updateCharCounter);

  el.sampleBtn.addEventListener("click", () => {
    const langPrefix = (el.languageSelect.value || "en").split("-")[0];
    el.textInput.value = SAMPLE_TEXTS[langPrefix] || SAMPLE_TEXTS["en"];
    updateCharCounter();
  });

  el.generateBtn.addEventListener("click", generateSpeech);

  el.textInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && el.enterToSpeak.checked) {
      e.preventDefault();
      generateSpeech();
    }
  });

  el.liveMicBtn.addEventListener("click", toggleLiveMic);

  if (el.heroDemoPlayBtn) {
    el.heroDemoPlayBtn.addEventListener("click", toggleHeroPreview);
  }

  if (el.voiceSearchInput) {
    el.voiceSearchInput.addEventListener("input", renderVoicesDirectory);
  }

  el.filterPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      el.filterPills.forEach((p) => p.classList.remove("active"));
      pill.classList.add("active");
      genderFilter = pill.dataset.genderFilter || "all";
      renderVoicesDirectory();
    });
  });

  // Hero voice nodes & Voice Library cards open the Studio pre-loaded
  document.querySelectorAll("[data-quick-voice], .use-voice-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetLocale = btn.dataset.quickVoice || btn.dataset.locale || "en-US";
      const targetActor = btn.dataset.quickActor || btn.dataset.actor || "";
      const targetTone = btn.dataset.quickTone || btn.dataset.tone || "warm";
      const sampleKey = btn.dataset.sample || targetLocale.split("-")[0];

      selectStudioPreset(targetLocale, targetTone, sampleKey, targetActor);
      switchStudioTab("tts");
      showStudioView(true);
    });
  });
}

function selectStudioPreset(locale, tone, sampleKey, actorName = "") {
  const options = Array.from(el.languageSelect.options);
  const match = options.find((opt) => opt.value === locale) || options.find((opt) => opt.value.startsWith(locale.split("-")[0]));
  if (match) {
    el.languageSelect.value = match.value;
    populateVoicesForLanguage();
  }

  if (actorName) {
    const voiceOpt = Array.from(el.voiceSelect.options).find((o) =>
      o.textContent.toLowerCase().includes(actorName.toLowerCase()) || o.value.toLowerCase().includes(actorName.toLowerCase())
    );
    if (voiceOpt) el.voiceSelect.value = voiceOpt.value;
  }

  const toneBtn = Array.from(el.toneButtons).find((b) => b.dataset.tone === tone);
  if (toneBtn) {
    el.toneButtons.forEach((b) => b.classList.remove("active"));
    toneBtn.classList.add("active");
    applyTonePreset(tone);
  }

  if (SAMPLE_TEXTS[sampleKey]) {
    el.textInput.value = SAMPLE_TEXTS[sampleKey];
    updateCharCounter();
  }
  el.statusMsg.textContent = `Loaded ${actorName || locale} • ${tone} tone (Free)`;
}

function updateCharCounter() {
  if (!el.charCount) return;
  const len = el.textInput.value.length;
  el.charCount.textContent = `${len.toLocaleString()} / 2,500 chars`;
}

/* =========================================
   Live Mic Speech Recognition
========================================= */
let recognition = null;
let isListening = false;

function toggleLiveMic() {
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) {
    el.statusMsg.textContent = "Live Mic requires Chrome/Edge SpeechRecognition.";
    return;
  }

  if (isListening && recognition) {
    recognition.stop();
    return;
  }

  recognition = new SpeechRec();
  recognition.lang = el.languageSelect.value || "en-US";
  recognition.interimResults = false;
  recognition.continuous = true;

  recognition.onstart = () => {
    isListening = true;
    el.liveMicBtn.classList.add("recording");
    el.liveMicBtn.innerHTML = `<span class="mic-dot"></span> Stop Live Mic`;
    el.statusMsg.textContent = `Listening (${recognition.lang})... speak now!`;
  };

  recognition.onresult = (event) => {
    const last = event.results[event.results.length - 1];
    if (last.isFinal) {
      const transcript = last[0].transcript.trim();
      if (transcript) {
        el.textInput.value = transcript;
        updateCharCounter();
        generateSpeech();
      }
    }
  };

  recognition.onerror = (e) => {
    el.statusMsg.textContent = `Mic error: ${e.error}`;
  };

  recognition.onend = () => {
    isListening = false;
    el.liveMicBtn.classList.remove("recording");
    el.liveMicBtn.innerHTML = `<span class="mic-dot"></span> Live Mic Conversation`;
  };

  recognition.start();
}

function applyTonePreset(tone) {
  currentTone = tone;
  const preset = TONE_PRESETS[tone] || TONE_PRESETS.neutral;
  el.rateSlider.value = preset.ratePct;
  el.pitchSlider.value = preset.pitchHz;
  el.rateVal.textContent = `${preset.ratePct >= 0 ? "+" : ""}${preset.ratePct}%`;
  el.pitchVal.textContent = `${preset.pitchHz >= 0 ? "+" : ""}${preset.pitchHz}Hz`;
  if (el.heroToneTag) {
    el.heroToneTag.textContent = `${tone.charAt(0).toUpperCase() + tone.slice(1)} Lock`;
  }
}

/* =========================================
   Backend & Voice Loading
========================================= */
function setEngineStatus(online, label) {
  if (el.engineDot) el.engineDot.classList.toggle("online", online);
  if (el.engineText) el.engineText.textContent = label;
  if (el.studioEngineDot) el.studioEngineDot.classList.toggle("online", online);
  if (el.studioEngineText) el.studioEngineText.textContent = label;
}

async function checkBackend() {
  try {
    const res = await fetch(`${API_BASE}/api/health`, { signal: AbortSignal.timeout(2000) });
    if (res.ok) {
      neuralAvailable = true;
      setEngineStatus(true, "Neural Engine Online");
      return;
    }
  } catch (_) {}
  neuralAvailable = false;
  setEngineStatus(false, "Browser Speech Mode");
}

async function loadNeuralVoices() {
  try {
    const res = await fetch(`${API_BASE}/api/voices`);
    const data = await res.json();
    allVoices = (data.voices || []).map((v) => ({
      ...v,
      actorName: extractActorName(v),
    }));
    if (el.totalVoicesCount) el.totalVoicesCount.textContent = `${allVoices.length}`;
    populateLanguages();
    renderVoicesDirectory();
  } catch (err) {
    el.statusMsg.textContent = "Failed to load neural voices; falling back to browser voices.";
    neuralAvailable = false;
    loadWebSpeechVoices();
  }
}

function loadWebSpeechVoices() {
  const load = () => {
    const voices = window.speechSynthesis ? window.speechSynthesis.getVoices() : [];
    allVoices = voices.map((v) => ({
      id: v.name,
      name: `${v.name} (${v.lang})`,
      actorName: v.name.replace(/^Microsoft\s+/i, "").split(" - ")[0].trim(),
      locale: v.lang,
      gender: "",
      _raw: v,
    }));
    if (el.totalVoicesCount) el.totalVoicesCount.textContent = `${allVoices.length}`;
    populateLanguages();
    renderVoicesDirectory();
  };
  load();
  if (window.speechSynthesis && window.speechSynthesis.onvoiceschanged !== undefined) {
    window.speechSynthesis.onvoiceschanged = load;
  }
}

function populateLanguages() {
  const locales = [...new Set(allVoices.map((v) => v.locale))];
  const indianLocales = locales.filter((l) => l.endsWith("-IN")).sort();
  const otherLocales = locales.filter((l) => !l.endsWith("-IN")).sort();

  el.languageSelect.innerHTML = "";

  if (indianLocales.length > 0) {
    const inGroup = document.createElement("optgroup");
    inGroup.label = `Indian Languages (${indianLocales.length})`;
    indianLocales.forEach((loc) => {
      const opt = document.createElement("option");
      opt.value = loc;
      opt.textContent = formatLocaleName(loc);
      if (loc === "hi-IN") opt.selected = true;
      inGroup.appendChild(opt);
    });
    el.languageSelect.appendChild(inGroup);
  }

  const otherGroup = document.createElement("optgroup");
  otherGroup.label = `All World Languages (${otherLocales.length})`;
  otherLocales
    .sort((a, b) => formatLocaleName(a).localeCompare(formatLocaleName(b)))
    .forEach((loc) => {
      const opt = document.createElement("option");
      opt.value = loc;
      opt.textContent = formatLocaleName(loc);
      if (indianLocales.length === 0 && loc === "en-US") opt.selected = true;
      otherGroup.appendChild(opt);
    });
  el.languageSelect.appendChild(otherGroup);

  populateVoicesForLanguage();
}

function populateVoicesForLanguage() {
  const loc = el.languageSelect.value;
  const filtered = allVoices.filter((v) => v.locale === loc);
  el.voiceSelect.innerHTML = "";
  filtered.forEach((v) => {
    const opt = document.createElement("option");
    opt.value = v.id;
    const genderLabel = v.gender ? ` (${v.gender})` : "";
    opt.textContent = `${v.actorName}${genderLabel} — Free`;
    el.voiceSelect.appendChild(opt);
  });
}

function renderVoicesDirectory() {
  if (!el.voicesDirectoryGrid) return;
  const query = (el.voiceSearchInput ? el.voiceSearchInput.value : "").trim().toLowerCase();

  const filtered = allVoices.filter((v) => {
    if (genderFilter !== "all" && v.gender !== genderFilter) return false;
    if (!query) return true;
    return (
      v.actorName.toLowerCase().includes(query) ||
      v.locale.toLowerCase().includes(query) ||
      formatLocaleName(v.locale).toLowerCase().includes(query)
    );
  });

  el.voicesDirectoryGrid.innerHTML = "";
  const slice = filtered.slice(0, 60);

  if (slice.length === 0) {
    el.voicesDirectoryGrid.innerHTML = `<div class="history-empty">No matching voices found. Try another name or locale.</div>`;
    return;
  }

  slice.forEach((v, idx) => {
    const card = document.createElement("div");
    card.className = "dir-voice-card";
    const initials = v.actorName.slice(0, 2).toUpperCase();
    const avClass = AVATAR_CLASSES[idx % AVATAR_CLASSES.length];
    const langLabel = formatLocaleName(v.locale);

    card.innerHTML = `
      <div class="dir-voice-head">
        <span class="vc-avatar ${avClass}">${initials}</span>
        <div>
          <h4>${v.actorName} <span class="free-chip">FREE</span></h4>
          <div class="dir-voice-sub">${langLabel}${v.gender ? ` &bull; ${v.gender}` : ""}</div>
        </div>
      </div>
      <div class="dir-voice-actions">
        <button type="button" class="btn-soft">Use in Studio &rarr;</button>
      </div>
    `;

    card.querySelector("button").addEventListener("click", () => {
      const langPrefix = v.locale.split("-")[0];
      selectStudioPreset(v.locale, currentTone, langPrefix, v.actorName);
      switchStudioTab("tts");
    });

    el.voicesDirectoryGrid.appendChild(card);
  });
}

/* =========================================
   Speech Generation
========================================= */
async function generateSpeech() {
  const text = el.textInput.value.trim();
  if (!text) {
    el.statusMsg.textContent = "Please enter some text to synthesize.";
    el.textInput.focus();
    return;
  }

  const voiceId = el.voiceSelect.value;
  const selectedVoice = allVoices.find((v) => v.id === voiceId);
  const actorLabel = selectedVoice ? selectedVoice.actorName : voiceId;
  const locale = el.languageSelect.value;
  const ratePct = Number(el.rateSlider.value);
  const pitchHz = Number(el.pitchSlider.value);

  el.generateBtn.disabled = true;
  el.statusMsg.textContent = `Synthesizing ${actorLabel} (${currentTone})...`;

  if (neuralAvailable) {
    try {
      const res = await fetch(`${API_BASE}/api/synthesize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          voice: voiceId,
          locale,
          tone: currentTone,
          human_reaction: el.humanReactionToggle ? el.humanReactionToggle.checked : false,
          rate: `${ratePct >= 0 ? "+" : ""}${ratePct}%`,
          pitch: `${pitchHz >= 0 ? "+" : ""}${pitchHz}Hz`,
        }),
      });
      if (!res.ok) throw new Error("Synthesis failed");
      const blob = await res.blob();
      if (lastAudioUrl) URL.revokeObjectURL(lastAudioUrl);
      lastAudioUrl = URL.createObjectURL(blob);

      el.audioPlayer.src = lastAudioUrl;
      el.downloadLink.href = lastAudioUrl;
      el.downloadLink.download = `${actorLabel}_${locale}_${currentTone}.mp3`;
      el.playerWrap.classList.add("visible");
      el.audioPlayer.play();
      el.statusMsg.textContent = `Generated ${actorLabel} (${locale} • ${currentTone})`;
      addHistory(text, locale, actorLabel, currentTone, lastAudioUrl);
    } catch (err) {
      el.statusMsg.textContent = `Error: ${err.message}`;
    } finally {
      el.generateBtn.disabled = false;
    }
  } else {
    const utter = new SpeechSynthesisUtterance(text);
    if (selectedVoice && selectedVoice._raw) utter.voice = selectedVoice._raw;
    utter.lang = locale;
    utter.rate = Math.max(0.5, Math.min(2.0, 1 + ratePct / 100));
    utter.pitch = Math.max(0.5, Math.min(2.0, 1 + pitchHz / 100));
    utter.onend = () => {
      el.generateBtn.disabled = false;
      el.statusMsg.textContent = `Played ${actorLabel} via Browser (${locale})`;
    };
    utter.onerror = () => {
      el.generateBtn.disabled = false;
    };
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
    addHistory(text, locale, actorLabel, currentTone, null);
  }
}

function addHistory(text, locale, actorLabel, tone, audioUrl) {
  const emptyNode = el.historyList.querySelector(".history-empty");
  if (emptyNode) emptyNode.remove();

  clipCounter += 1;
  if (el.historyCount) {
    el.historyCount.textContent = `${clipCounter}`;
  }

  const item = document.createElement("div");
  item.className = "history-item";
  const preview = text.length > 72 ? text.slice(0, 72) + "..." : text;

  const infoWrap = document.createElement("div");
  const textDiv = document.createElement("div");
  textDiv.className = "history-text";
  textDiv.textContent = preview;

  const metaDiv = document.createElement("div");
  metaDiv.className = "history-meta";
  metaDiv.innerHTML = `<strong>${actorLabel}</strong> &bull; ${locale} &bull; Tone: <strong>${tone}</strong>`;

  infoWrap.appendChild(textDiv);
  infoWrap.appendChild(metaDiv);
  item.appendChild(infoWrap);

  if (audioUrl) {
    const playBtn = document.createElement("button");
    playBtn.type = "button";
    playBtn.className = "btn-soft";
    playBtn.textContent = "Play";
    playBtn.onclick = () => {
      switchStudioTab("tts");
      el.audioPlayer.src = audioUrl;
      el.playerWrap.classList.add("visible");
      el.audioPlayer.play();
    };
    item.appendChild(playBtn);
  }
  el.historyList.prepend(item);
}

init();
