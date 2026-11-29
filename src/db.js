import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from './config.js';

/**
 * SQLite storage built into Node (node:sqlite), WAL mode — no native deps.
 * One database file on a shared Docker volume is used by both the website
 * and the Telegram bot (WAL allows concurrent readers + single writer).
 */

const MIGRATIONS = [
  {
    id: 1,
    name: 'core-schema',
    sql: `
      CREATE TABLE IF NOT EXISTS forecasts (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        date        TEXT NOT NULL UNIQUE,
        payload     TEXT NOT NULL,
        source      TEXT NOT NULL DEFAULT 'mock',
        created_at  TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS shows (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        slug        TEXT NOT NULL UNIQUE,
        title_ru    TEXT NOT NULL,
        title_en    TEXT NOT NULL,
        desc_ru     TEXT NOT NULL DEFAULT '',
        desc_en     TEXT NOT NULL DEFAULT '',
        host_ru     TEXT NOT NULL DEFAULT '',
        host_en     TEXT NOT NULL DEFAULT '',
        cover       TEXT NOT NULL DEFAULT '',
        day_of_week INTEGER NOT NULL DEFAULT 0,
        start_time  TEXT NOT NULL DEFAULT '20:00',
        duration_min INTEGER NOT NULL DEFAULT 120
      );

      CREATE TABLE IF NOT EXISTS episodes (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        show_id     INTEGER NOT NULL REFERENCES shows(id) ON DELETE CASCADE,
        title_ru    TEXT NOT NULL,
        title_en    TEXT NOT NULL,
        desc_ru     TEXT NOT NULL DEFAULT '',
        desc_en     TEXT NOT NULL DEFAULT '',
        audio_key   TEXT NOT NULL,
        duration_sec INTEGER NOT NULL DEFAULT 0,
        published_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS gallery (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        key         TEXT NOT NULL,
        caption_ru  TEXT NOT NULL DEFAULT '',
        caption_en  TEXT NOT NULL DEFAULT '',
        taken_at    TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS song_requests (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        chat_id     INTEGER NOT NULL,
        user_name   TEXT NOT NULL,
        track       TEXT NOT NULL,
        dedication  TEXT NOT NULL DEFAULT '',
        status      TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','approved','played','rejected')),
        created_at  TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS subscribers (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        chat_id       INTEGER NOT NULL UNIQUE,
        username      TEXT NOT NULL DEFAULT '',
        active        INTEGER NOT NULL DEFAULT 1,
        subscribed_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS feedback (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        chat_id     INTEGER NOT NULL,
        name        TEXT NOT NULL,
        rating      INTEGER NOT NULL DEFAULT 5,
        message     TEXT NOT NULL DEFAULT '',
        created_at  TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS voice_notes (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        chat_id     INTEGER NOT NULL,
        name        TEXT NOT NULL,
        file_key    TEXT NOT NULL,
        status      TEXT NOT NULL DEFAULT 'new',
        created_at  TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS kv (
        key         TEXT PRIMARY KEY,
        value       TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_episodes_show ON episodes(show_id);
      CREATE INDEX IF NOT EXISTS idx_requests_status ON song_requests(status);
      CREATE INDEX IF NOT EXISTS idx_forecasts_date ON forecasts(date);
    `,
  },
];

let db = null;

export function openDb(filePath = config.db.path) {
  if (db) return db;
  fs.mkdirSync(path.dirname(path.resolve(filePath)), { recursive: true });
  db = new DatabaseSync(filePath);

  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');
  db.exec('PRAGMA synchronous = NORMAL;');

  db.exec(`CREATE TABLE IF NOT EXISTS migrations (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    applied_at TEXT NOT NULL DEFAULT (datetime('now'))
  );`);

  const applied = new Set(db.prepare('SELECT id FROM migrations').all().map((r) => r.id));
  for (const m of MIGRATIONS) {
    if (applied.has(m.id)) continue;
    db.exec('BEGIN;');
    try {
      db.exec(m.sql);
      db.prepare('INSERT INTO migrations (id, name) VALUES (?, ?)').run(m.id, m.name);
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  }
  return db;
}

/* ── Small helpers ────────────────────────────────────────────────────────── */

export function get(sql, ...params) {
  return openDb().prepare(sql).get(...params);
}

export function all(sql, ...params) {
  return openDb().prepare(sql).all(...params);
}

export function run(sql, ...params) {
  return openDb().prepare(sql).run(...params);
}

export function kvGet(key) {
  return get('SELECT value FROM kv WHERE key = ?', key)?.value ?? null;
}

export function kvSet(key, value) {
  run('INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, String(value));
}
