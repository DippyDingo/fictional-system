import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'freq441-radio-'));
process.env.DB_PATH = path.join(tmp, 'test.db');

const { openDb } = await import('../src/db.js');
const { currentShow, nowPlaying } = await import('../src/radio.js');

openDb();

test('currentShow falls back to a scheduled show', () => {
  const show = currentShow();
  assert.ok(show && show.title_ru && show.start_time);
});

test('nowPlaying returns a track in demo mode (Icecast unreachable)', async () => {
  process.env.ICECAST_URL = 'http://127.0.0.1:1'; // nothing listens here
  const { config } = await import('../src/config.js');
  config.radio.icecastUrl = 'http://127.0.0.1:1';
  const state = await nowPlaying();
  assert.equal(state.live, false);
  assert.ok(state.track.title);
  assert.ok(state.track.artist);
  assert.ok(typeof state.listeners === 'number');
});
