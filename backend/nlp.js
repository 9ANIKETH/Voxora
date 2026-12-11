const INTENT_PROSODY = {
  greeting: { rateDelta: 4, pitchDelta: 8 },
  question: { rateDelta: -2, pitchDelta: 10 },
  excited: { rateDelta: 10, pitchDelta: 14 },
  gratitude: { rateDelta: -4, pitchDelta: 6 },
  sad: { rateDelta: -10, pitchDelta: -10 },
  neutral: { rateDelta: 0, pitchDelta: 0 },
};

const GREETING_RE = /\b(hi|hello|hey|namaste|nomoshkar|hola|bonjour)\b|नमस्ते|নমস্কার|வணக்கம்|నమస్కారం/i;
const GRATITUDE_RE = /\b(thank|thanks|dhanyabad|shukriya|gracias|merci)\b|धन्यवाद|ধন্যবাদ/i;
const SAD_RE = /\b(sorry|sad|bad|hurt|unfortunate|miss)\b|দুঃখ|খারাপ|बुरा/i;

function detectIntent(text) {
  const t = String(text || "").trim();
  if (t.includes("?") || t.includes("？")) return "question";
  if (t.includes("!") || t.includes("！")) return "excited";
  if (GREETING_RE.test(t)) return "greeting";
  if (GRATITUDE_RE.test(t)) return "gratitude";
  if (SAD_RE.test(t)) return "sad";
  return "neutral";
}

function getNlpProsody(text) {
  const intent = detectIntent(text);
  const prosody = INTENT_PROSODY[intent] || INTENT_PROSODY.neutral;
  return { intent, ...prosody };
}

module.exports = { detectIntent, getNlpProsody };
