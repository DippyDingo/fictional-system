/**
 * Demo seed: shows, episodes, gallery, sample bot activity and today’s
 * horoscope. Idempotent — skips when data already exists.
 * Used by `npm run seed` and by the website bootstrap (fresh DB on a
 * serverless cold start, e.g. Vercel).
 * Run: npm run seed
 */
import { pathToFileURL } from 'node:url';
import { config } from './config.js';
import { all, get, openDb, run } from './db.js';
import { ensureTodayForecast } from './forecasts.js';
import { logger } from './logger.js';

const SHOWS = [
  {
    slug: 'night-drive', day: 0, start: '21:00', duration: 120,
    title_ru: 'Ночной драйв', title_en: 'Night Drive',
    desc_ru: 'Синтвейв и городские частоты для тех, кто едет туда, где фонарей больше, чем людей.',
    desc_en: 'Synthwave and city frequencies for those driving where the streetlights outnumber the people.',
    host_ru: 'Аля Волн', host_en: 'Alia Voln', cover: '/img/covers/night-drive.jpg',
    episodes: [
      { ru: 'Выпуск 12 — трасса М-4 после заката', en: 'Episode 12 — the M-4 highway after sunset', audio: '/audio-demo/track-night-drive.wav' },
      { ru: 'Выпуск 11 — неон не спит', en: 'Episode 11 — the neon never sleeps', audio: '/audio-demo/track-city-lights.wav' },
    ],
  },
  {
    slug: 'morning-resonance', day: 1, start: '09:00', duration: 90,
    title_ru: 'Утренний резонанс', title_en: 'Morning Resonance',
    desc_ru: 'Эмбиент и мягкий джаз, чтобы проснуться на правильной частоте.',
    desc_en: 'Ambient and soft jazz to wake up on the right frequency.',
    host_ru: 'Марк Тихий', host_en: 'Mark Tikhiy', cover: '/img/covers/resonance.jpg',
    episodes: [
      { ru: 'Выпуск 40 — вода и горы', en: 'Episode 40 — water and mountains', audio: '/audio-demo/track-low-orbit.wav' },
    ],
  },
  {
    slug: 'jazz-wave', day: 2, start: '20:00', duration: 120,
    title_ru: 'Джазовая волна', title_en: 'Jazz Wave',
    desc_ru: 'Контрабас, труба и дым: классика и новее некуда.',
    desc_en: 'Double bass, trumpet and smoke: classics — and newer than new.',
    host_ru: 'Луис Ким', host_en: 'Louis Kim', cover: '/img/covers/jazz.jpg',
    episodes: [
      { ru: 'Выпуск 23 — фиолетовый свет', en: 'Episode 23 — violet light', audio: '/audio-demo/track-purple-freq.wav' },
    ],
  },
  {
    slug: 'cosmofonia', day: 3, start: '22:30', duration: 90,
    title_ru: 'Космофония', title_en: 'Cosmofonia',
    desc_ru: 'Космический эмбиент и лоу-фай для полётов на низкой орбите.',
    desc_en: 'Space ambient and lo-fi for low-orbit flights.',
    host_ru: 'Оля Космо', host_en: 'Olya Kosmo', cover: '/img/covers/cosmo.jpg',
    episodes: [
      { ru: 'Выпуск 7 — колыбельная на орбите', en: 'Episode 7 — a lullaby in orbit', audio: '/audio-demo/track-low-orbit.wav' },
      { ru: 'Выпуск 6 — станции-призраки', en: 'Episode 6 — ghost stations', audio: '/audio-demo/track-polnoch.wav' },
    ],
  },
  {
    slug: 'saturday-upgrade', day: 5, start: '18:00', duration: 180,
    title_ru: 'Субботний апгрейд', title_en: 'Saturday Upgrade',
    desc_ru: 'Хаус, диско и лазеры: три часа, после которых ночь не понадобится.',
    desc_en: 'House, disco and lasers: three hours after which you won’t need the night.',
    host_ru: 'DJ Апгрейд', host_en: 'DJ Upgrade', cover: '/img/covers/upgrade.jpg',
    episodes: [
      { ru: 'Выпуск 31 — курс на рассвет', en: 'Episode 31 — heading for the dawn', audio: '/audio-demo/track-city-lights.wav' },
    ],
  },
];

const GALLERY = [
  { key: '/img/gallery/studio.jpg', ru: 'Вокальная будка перед вечерним эфиром', en: 'Vocal booth before the evening air' },
  { key: '/img/gallery/console.jpg', ru: 'Микшерная: ночь, ручки, волны', en: 'Control room: night, knobs, waves' },
  { key: '/img/gallery/headphones.jpg', ru: 'Перерыв между сменами — кофе и наушники', en: 'A break between shifts — coffee and headphones' },
  { key: '/img/covers/night-drive.jpg', ru: 'Обложка «Ночного драйва»', en: '“Night Drive” cover art' },
];

function seedShows() {
  if (get('SELECT id FROM shows LIMIT 1')) return false;
  for (const show of SHOWS) {
    run(
      `INSERT INTO shows (slug, title_ru, title_en, desc_ru, desc_en, host_ru, host_en, cover, day_of_week, start_time, duration_min)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      show.slug, show.title_ru, show.title_en, show.desc_ru, show.desc_en, show.host_ru, show.host_en, show.cover,
      show.day, show.start, show.duration,
    );
    const row = get('SELECT id FROM shows WHERE slug = ?', show.slug);
    let n = 1;
    for (const ep of show.episodes) {
      run(
        `INSERT INTO episodes (show_id, title_ru, title_en, audio_key, duration_sec, published_at)
         VALUES (?, ?, ?, ?, ?, datetime('now', ?))`,
        row.id, ep.ru, ep.en, ep.audio, 210, `-${n++} days`,
      );
    }
  }
  return true;
}

function seedGallery() {
  if (get('SELECT id FROM gallery LIMIT 1')) return false;
  let n = 0;
  for (const item of GALLERY) {
    run(
      `INSERT INTO gallery (key, caption_ru, caption_en, taken_at) VALUES (?, ?, ?, datetime('now', ?))`,
      item.key, item.ru, item.en, `-${n++} days`,
    );
  }
  return true;
}

function seedBotActivity() {
  if (get('SELECT id FROM song_requests LIMIT 1')) return false;
  const requests = [
    ['Полночь 44 — Стекло и шум', 'Марина', 'для всей нашей смены на таксопарке', 'approved', '-2 days'],
    ['City Lights 44 — Neon Harbour', 'Денис', 'мы с котом слушаем каждый вечер', 'approved', '-1 days'],
    ['Night Drive — Aurora Protocol', 'Аноним из Ботсвейна', '', 'new', '-5 hours'],
    ['Resonance — Neon Harbour', 'Катя', 'поставь, пожалуйста, перед джазом', 'played', '-3 days'],
  ];
  for (const [track, name, dedication, status, ago] of requests) {
    run(
      `INSERT INTO song_requests (chat_id, user_name, track, dedication, status, created_at)
       VALUES (?, ?, ?, ?, ?, datetime('now', ?))`,
      111111111, name, track, dedication, status, ago,
    );
  }
  run(
    `INSERT INTO feedback (chat_id, name, rating, message, created_at) VALUES (?, ?, ?, ?, datetime('now', '-1 day'))`,
    222222222, 'Соня', 5, 'Гороскоп попал в точку, а джазовая волна — вообще лечит. Спасибо!',
  );
  return true;
}

/** Full seed. Idempotent — safe to call on every boot. */
export async function seedDemoData() {
  openDb();
  const shows = seedShows();
  const gallery = seedGallery();
  const activity = seedBotActivity();
  const { forecast } = await ensureTodayForecast(new Date().toLocaleDateString('en-CA', { timeZone: 'UTC' }));
  return { shows, gallery, activity, forecast };
}

/**
 * Bootstrap for the website (local + serverless cold start):
 * seed demo content on a fresh database and always keep today’s
 * horoscope in place (generates one with the mock generator if no key).
 * Production deployments can set SEED_DEMO=0 to skip demo content —
 * only today’s horoscope is generated.
 */
export async function bootstrapDemoData() {
  openDb();
  if (config.app.seedDemo && !get('SELECT id FROM shows LIMIT 1')) {
    const result = await seedDemoData();
    logger.info(result, 'demo data seeded');
  }
  await ensureTodayForecast(new Date().toLocaleDateString('en-CA', { timeZone: 'UTC' }));
}

/* CLI entry: `npm run seed` */
const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const result = await seedDemoData();
  logger.info(result, 'seed complete');
  console.log(`✓ Seed done. Shows: ${all('SELECT slug FROM shows').length}, episodes: ${all('SELECT id FROM episodes').length}, gallery: ${all('SELECT id FROM gallery').length}`);
  console.log(`✓ Today’s horoscope: «${result.forecast.ru.headline}»`);
}
