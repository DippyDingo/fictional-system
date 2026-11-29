import { config } from './config.js';
import { all } from './db.js';

/**
 * Radio air state.
 * - In production the site polls Icecast status-json.xsl for real "now playing"
 *   metadata pushed by Liquidsoap.
 * - When Icecast is unreachable (local dev / demo) a deterministic simulator
 *   rotates a fictional playlist so the player, ticker and schedule stay alive.
 */

const DEMO_PLAYLIST = [
  { title: 'Night Drive', artist: 'Aurora Protocol', duration: 192 },
  { title: 'City Lights 44', artist: 'Neon Harbour', duration: 168 },
  { title: 'Purple Frequency', artist: 'Midnight Static', duration: 204 },
  { title: 'Полночь 44', artist: 'Стекло и шум', duration: 176 },
  { title: 'Low Orbit Lullaby', artist: 'Aurora Protocol', duration: 224 },
  { title: 'Resonance', artist: 'Neon Harbour', duration: 158 },
];

async function fetchIcecastStatus(timeoutMs = 1500) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(`${config.radio.icecastUrl}/status-json.xsl`, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/** Show currently on air according to the weekly schedule table. */
export function currentShow(now = new Date()) {
  const jsDay = now.getDay(); // 0 = Sunday
  const day = jsDay === 0 ? 6 : jsDay - 1;
  const minutes = now.getHours() * 60 + now.getMinutes();

  const rows = all('SELECT * FROM shows ORDER BY start_time');
  if (!rows.length) {
    return { title_ru: 'Свободный эфир', title_en: 'Freeform air', start_time: '—', isNow: true };
  }
  let best = null;
  let bestGap = Infinity;
  for (const row of rows) {
    const [h, m] = String(row.start_time).split(':').map(Number);
    const start = h * 60 + m;
    const gap = minutes - start;
    if (gap >= 0 && gap < row.duration_min && gap < bestGap) {
      best = row;
      bestGap = gap;
    }
  }
  if (best) return { ...best, isNow: true };
  // Next show up
  const upcoming = rows.find((row) => {
    const [h, m] = String(row.start_time).split(':').map(Number);
    return h * 60 + m > minutes;
  }) ?? rows[0];
  return { ...upcoming, isNow: false };
}

export async function nowPlaying() {
  const show = currentShow();
  const status = await fetchIcecastStatus();
  const source = status?.icestats?.source?.[0] ?? status?.icestats?.source;
  if (source && (source.title || source.yp_currently_playing)) {
    const title = String(source.title ?? source.yp_currently_playing ?? '');
    const [artist, ...rest] = title.split(' - ');
    return {
      live: true,
      track: { artist: artist.trim(), title: rest.join(' - ').trim() || title },
      listeners: Number(source.listeners ?? 0),
      show: { title_ru: show.title_ru, title_en: show.title_en, start_time: show.start_time, isNow: show.isNow },
    };
  }

  // Deterministic demo simulation
  const total = DEMO_PLAYLIST.reduce((sum, t) => sum + t.duration, 0);
  let elapsed = Math.floor((Date.now() / 1000) % total);
  for (const track of DEMO_PLAYLIST) {
    if (elapsed < track.duration) {
      return {
        live: false,
        demo: true,
        track,
        offset: elapsed,
        listeners: 120 + (Math.floor(Date.now() / 60000) % 87),
        show: { title_ru: show.title_ru, title_en: show.title_en, start_time: show.start_time, isNow: show.isNow },
      };
    }
    elapsed -= track.duration;
  }
  const t0 = DEMO_PLAYLIST[0];
  return { live: false, demo: true, track: t0, offset: 0, listeners: 128, show: { title_ru: show.title_ru, title_en: show.title_en, start_time: show.start_time, isNow: show.isNow } };
}

/** Public stream URL for the player: Icecast in prod, /stream route in dev. */
export function streamUrl() {
  return config.radio.publicStreamUrl || '/stream';
}
