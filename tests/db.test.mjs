import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'freq441-db-'));
process.env.DB_PATH = path.join(tmp, 'test.db');

const { openDb, run, get, all, kvGet, kvSet } = await import('../src/db.js');

beforeEach(() => {
  openDb();
});

test('migrations create all tables', () => {
  for (const table of ['forecasts', 'shows', 'episodes', 'gallery', 'song_requests', 'subscribers', 'feedback', 'voice_notes', 'kv', 'migrations']) {
    const row = get(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?`, table);
    assert.ok(row, `table ${table} missing`);
  }
});

test('sqlite runs in WAL mode', () => {
  assert.equal(get('PRAGMA journal_mode').journal_mode, 'wal');
});

test('song request status lifecycle', () => {
  const req = get(
    `INSERT INTO song_requests (chat_id, user_name, track, dedication) VALUES (?, ?, ?, ?) RETURNING *`,
    42, 'Тест', 'Aurora Protocol — Night Drive', 'пожелание',
  );
  assert.equal(req.status, 'new');
  run(`UPDATE song_requests SET status = 'approved' WHERE id = ?`, req.id);
  assert.equal(get('SELECT status FROM song_requests WHERE id = ?', req.id).status, 'approved');
});

test('kv helpers upsert', () => {
  kvSet('bot:broadcast-date', '2026-01-01');
  kvSet('bot:broadcast-date', '2026-01-02');
  assert.equal(kvGet('bot:broadcast-date'), '2026-01-02');
  assert.equal(all('SELECT * FROM kv WHERE key = ?', 'bot:broadcast-date').length, 1);
});

test('foreign keys cascade on show deletion', () => {
  const show = get(
    `INSERT INTO shows (slug, title_ru, title_en) VALUES ('t-show', 'Т', 'T') RETURNING *`,
  );
  run(`INSERT INTO episodes (show_id, title_ru, title_en, audio_key) VALUES (?, 'a', 'a', 'episodes/x.wav')`, show.id);
  run(`DELETE FROM shows WHERE id = ?`, show.id);
  assert.equal(all('SELECT * FROM episodes WHERE show_id = ?', show.id).length, 0);
});
