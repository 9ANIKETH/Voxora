const path = require("node:path");
const fs = require("node:fs");
const { DatabaseSync } = require("node:sqlite");

const DB_PATH = process.env.DB_PATH || path.join(__dirname, "..", "voxora.db");
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS generations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    text TEXT NOT NULL,
    locale TEXT NOT NULL,
    voice_id TEXT NOT NULL,
    actor_name TEXT NOT NULL,
    tone TEXT NOT NULL,
    rate TEXT NOT NULL,
    pitch TEXT NOT NULL,
    human_reaction INTEGER NOT NULL DEFAULT 0,
    audio_blob BLOB NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS voices_cache (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    locale TEXT NOT NULL,
    gender TEXT NOT NULL DEFAULT ''
  );
`);

const insertGenStmt = db.prepare(`
  INSERT INTO generations (text, locale, voice_id, actor_name, tone, rate, pitch, human_reaction, audio_blob)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const listGenStmt = db.prepare(`
  SELECT id, text, locale, voice_id, actor_name, tone, rate, pitch, human_reaction, created_at
  FROM generations
  ORDER BY id DESC
  LIMIT ?
`);

const getAudioStmt = db.prepare(`
  SELECT audio_blob, actor_name, locale, tone
  FROM generations
  WHERE id = ?
`);

const deleteGenStmt = db.prepare(`
  DELETE FROM generations WHERE id = ?
`);

const listVoicesStmt = db.prepare(`
  SELECT id, name, locale, gender FROM voices_cache ORDER BY locale, id
`);

const upsertVoiceStmt = db.prepare(`
  INSERT OR REPLACE INTO voices_cache (id, name, locale, gender) VALUES (?, ?, ?, ?)
`);

function saveGeneration({ text, locale, voiceId, actorName, tone, rate, pitch, humanReaction, audioBuffer }) {
  const result = insertGenStmt.run(
    text,
    locale,
    voiceId,
    actorName,
    tone,
    rate,
    pitch,
    humanReaction ? 1 : 0,
    audioBuffer
  );
  return Number(result.lastInsertRowid);
}

function listGenerations(limit = 50) {
  return listGenStmt.all(limit);
}

function getGenerationAudio(id) {
  return getAudioStmt.get(id);
}

function deleteGeneration(id) {
  const res = deleteGenStmt.run(id);
  return res.changes > 0;
}

function getCachedVoices() {
  return listVoicesStmt.all();
}

function saveCachedVoices(voices) {
  db.exec("BEGIN");
  try {
    for (const v of voices) {
      upsertVoiceStmt.run(v.id, v.name, v.locale, v.gender || "");
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

module.exports = {
  DB_PATH,
  saveGeneration,
  listGenerations,
  getGenerationAudio,
  deleteGeneration,
  getCachedVoices,
  saveCachedVoices,
};
