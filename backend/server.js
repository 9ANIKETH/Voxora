import path from "node:path";
import fs from "node:fs";
import express from "express";
import cors from "cors";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { getNlpProsody } from "./nlp.js";
import {
  saveGeneration,
  listGenerations,
  getGenerationAudio,
  deleteGeneration,
  getCachedVoices,
  saveCachedVoices,
} from "./db.js";

const ALLOWED_ORIGINS = new Set([
  "http://127.0.0.1:5050",
  "http://localhost:5050",
  "http://127.0.0.1:5173",
  "http://localhost:5173",
  ...(process.env.PUBLIC_URL ? [process.env.PUBLIC_URL] : []),
]);

const app = express();
app.disable("x-powered-by");
app.use(
  cors({
    origin(origin, callback) {
      if (
        !origin ||
        ALLOWED_ORIGINS.has(origin) ||
        /^https:\/\/[a-z0-9-]+\.workers\.dev$/i.test(origin) ||
        /^https:\/\/[a-z0-9-]+\.pages\.dev$/i.test(origin)
      ) {
        return callback(null, true);
      }
      return callback(new Error("Origin not allowed by CORS"));
    },
  })
);
app.use(express.json({ limit: "256kb" }));

// Security headers (CSP, clickjacking, MIME-sniffing, cross-origin isolation)
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  res.setHeader("Permissions-Policy", "camera=(), geolocation=(), payment=()");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; media-src 'self' blob:; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'self'; form-action 'self';"
  );
  next();
});

// Block direct probes to source, database, or config files
app.use((req, res, next) => {
  const p = req.path.toLowerCase();
  if (
    p.endsWith(".map") ||
    p.endsWith(".db") ||
    p.endsWith(".py") ||
    p.includes("..") ||
    p.startsWith("/backend") ||
    p.startsWith("/src") ||
    p.startsWith("/.env") ||
    p.startsWith("/.git")
  ) {
    return res.status(403).json({ error: "Forbidden" });
  }
  next();
});

// Sliding-window brute-force & abuse rate limiter
const rateBuckets = new Map();
function createRateLimiter(windowMs, maxRequests, keyPrefix) {
  return (req, res, next) => {
    const ip = req.ip || req.socket?.remoteAddress || "unknown";
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();
    const entry = rateBuckets.get(key);
    if (!entry || now > entry.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    entry.count += 1;
    if (entry.count > maxRequests) {
      const retrySec = Math.ceil((entry.resetAt - now) / 1000);
      res.setHeader("Retry-After", String(retrySec));
      return res.status(429).json({ error: "Too many requests. Please slow down." });
    }
    next();
  };
}

app.use("/api", createRateLimiter(60_000, 120, "api"));
const synthLimiter = createRateLimiter(60_000, 25, "synth");

const TONE_PRESETS = {
  neutral: { rate: "+0%", pitch: "+0Hz", volume: "+0%" },
  calm: { rate: "-12%", pitch: "-15Hz", volume: "-5%" },
  warm: { rate: "-6%", pitch: "-5Hz", volume: "+0%" },
  professional: { rate: "+2%", pitch: "-8Hz", volume: "+5%" },
  energetic: { rate: "+14%", pitch: "+18Hz", volume: "+10%" },
  dramatic: { rate: "-10%", pitch: "-22Hz", volume: "+8%" },
  cheerful: { rate: "+8%", pitch: "+12Hz", volume: "+5%" },
};

let memoryVoices = null;

function extractActorName(id, friendlyName = "") {
  const parts = String(id || "").split("-");
  if (parts.length >= 3) {
    let raw = parts.slice(2).join("-");
    raw = raw.replace(/Neural$/i, "");
    raw = raw.replace(/([a-z])([A-Z])/g, "$1 $2");
    return raw.trim() || friendlyName || id;
  }
  return friendlyName || id;
}

async function fetchAllVoices() {
  if (memoryVoices && memoryVoices.length > 0) return memoryVoices;

  const cached = getCachedVoices();
  if (cached && cached.length > 0) {
    memoryVoices = cached;
    return memoryVoices;
  }

  const tts = new MsEdgeTTS();
  const rawVoices = await tts.getVoices();
  const formatted = rawVoices.map((v) => ({
    id: v.ShortName,
    name: v.FriendlyName || v.ShortName,
    locale: v.Locale,
    gender: v.Gender || "",
  }));

  if (formatted.length > 0) {
    saveCachedVoices(formatted);
    memoryVoices = formatted;
  }
  return formatted;
}

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    engine: "node-msedge-tts",
    database: "sqlite",
    mode: "node-express",
  });
});

app.get("/api/voices", async (_req, res) => {
  try {
    const voices = await fetchAllVoices();
    res.json({ voices });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to load voices" });
  }
});

app.post("/api/synthesize", synthLimiter, async (req, res) => {
  try {
    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return res.status(400).json({ error: "Invalid JSON payload." });
    }
    if (typeof body.text !== "string") {
      return res.status(400).json({ error: "Text must be a string." });
    }
    if (body.voice !== undefined && typeof body.voice !== "string") {
      return res.status(400).json({ error: "Invalid voice parameter." });
    }
    if (body.locale !== undefined && typeof body.locale !== "string") {
      return res.status(400).json({ error: "Invalid locale parameter." });
    }

    // Strip control chars and angle brackets to neutralize XSS/SSML injection
    const text = body.text
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
      .replace(/[<>]/g, "")
      .trim();
    const voice = (body.voice || "en-US-AriaNeural").trim();
    const locale = (body.locale || "en-US").trim();
    const rawTone = typeof body.tone === "string" ? body.tone.toLowerCase().trim() : "neutral";
    const tone = Object.hasOwn(TONE_PRESETS, rawTone) ? rawTone : "neutral";
    const humanReaction = Boolean(body.human_reaction);
    const rateOverride = typeof body.rate === "string" ? body.rate : undefined;
    const pitchOverride = typeof body.pitch === "string" ? body.pitch : undefined;

    if (!text) {
      return res.status(400).json({ error: "Text is required." });
    }
    if (text.length > 2500) {
      return res.status(400).json({ error: "Text exceeds 2,500 character limit." });
    }
    if (!/^[a-zA-Z0-9-]{4,64}$/.test(voice) || !/^[a-zA-Z0-9-]{2,16}$/.test(locale)) {
      return res.status(400).json({ error: "Invalid voice or locale identifier." });
    }

    const preset = TONE_PRESETS[tone];
    let rateNum = parseInt((rateOverride || preset.rate).replace("%", "").replace("+", ""), 10);
    let pitchNum = parseInt((pitchOverride || preset.pitch).replace("Hz", "").replace("+", ""), 10);
    if (Number.isNaN(rateNum)) rateNum = 0;
    if (Number.isNaN(pitchNum)) pitchNum = 0;
    rateNum = Math.max(-50, Math.min(50, rateNum));
    pitchNum = Math.max(-50, Math.min(50, pitchNum));
    let rate = `${rateNum >= 0 ? "+" : ""}${rateNum}%`;
    let pitch = `${pitchNum >= 0 ? "+" : ""}${pitchNum}Hz`;
    const volume = preset.volume;

    if (humanReaction) {
      const { rateDelta, pitchDelta } = getNlpProsody(text);
      const newRate = Math.max(-50, Math.min(50, rateNum + rateDelta));
      const newPitch = Math.max(-50, Math.min(50, pitchNum + pitchDelta));
      rate = `${newRate >= 0 ? "+" : ""}${newRate}%`;
      pitch = `${newPitch >= 0 ? "+" : ""}${newPitch}Hz`;
    }

    const tts = new MsEdgeTTS();
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(text, { rate, pitch, volume });

    const chunks = [];
    await new Promise((resolve, reject) => {
      audioStream.on("data", (chunk) => chunks.push(chunk));
      audioStream.on("end", resolve);
      audioStream.on("error", reject);
    });

    const audioBuffer = Buffer.concat(chunks);
    const actorName = extractActorName(voice);
    const generationId = saveGeneration({
      text,
      locale,
      voiceId: voice,
      actorName,
      tone,
      rate,
      pitch,
      humanReaction,
      audioBuffer,
    });

    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("X-Generation-Id", String(generationId));
    res.send(audioBuffer);
  } catch (err) {
    res.status(500).json({ error: err.message || "Synthesis failed" });
  }
});

app.get("/api/history", (_req, res) => {
  try {
    const items = listGenerations(50);
    res.json({ items });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/history/:id/audio", (req, res) => {
  if (!/^\d+$/.test(req.params.id)) {
    return res.status(400).json({ error: "Invalid clip ID" });
  }
  const id = Number(req.params.id);
  const row = getGenerationAudio(id);
  if (!row) {
    return res.status(404).json({ error: "Audio clip not found" });
  }
  const safeName = `${row.actor_name}_${row.locale}_${row.tone}`.replace(/[^a-zA-Z0-9_-]/g, "");
  res.setHeader("Content-Type", "audio/mpeg");
  res.setHeader("Content-Disposition", `inline; filename="${safeName}.mp3"`);
  res.send(Buffer.from(row.audio_blob));
});

app.delete("/api/history/:id", (req, res) => {
  if (!/^\d+$/.test(req.params.id)) {
    return res.status(400).json({ error: "Invalid clip ID" });
  }
  const id = Number(req.params.id);
  const removed = deleteGeneration(id);
  res.json({ deleted: removed });
});

// Serve Vite React production build if present
const distDir = path.join(import.meta.dirname, "..", "dist");
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get("/{*splat}", (_req, res) => {
    res.sendFile(path.join(distDir, "index.html"));
  });
}

const PORT = Number(process.env.PORT || 5050);
const HOST = process.env.HOST || "127.0.0.1";
app.listen(PORT, HOST, () => {
  console.log(`Voxora Node.js + SQLite server running on http://${HOST}:${PORT}`);
  fetchAllVoices().catch(() => {});
});
