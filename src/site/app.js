import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import staticFiles from '@fastify/static';
import view from '@fastify/view';
import ejs from 'ejs';

import { config } from '../config.js';
import { logger } from '../logger.js';
import { openDb, all, get } from '../db.js';
import { ensureTodayForecast, getForecastByDate, getLatestForecast, listForecastDates } from '../forecasts.js';
import { bootstrapDemoData } from '../seed.js';
import { detectLang, isLocale, t, dayName, ZODIAC } from '../i18n.js';
import { nowPlaying, streamUrl } from '../radio.js';
import { localPath, publicUrl, s3Enabled } from '../s3.js';
import { renderDemoTrack, rotatedDemoTrack } from '../synth.js';
import { svgFor } from '../imgsvg.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Roots resolve from the project root (cwd), which matches every runtime:
// local dev, Docker (/app) and Vercel lambdas (/var/task with includeFiles).
const ROOT = process.cwd();
export const STATIC_ROOT = path.join(ROOT, 'src/site/static');
export const VIEWS_ROOT = path.join(ROOT, 'src/site/views');

const SHOW_FIELDS = (lang) => ({
  title: lang === 'en' ? 'title_en' : 'title_ru',
  desc: lang === 'en' ? 'desc_en' : 'desc_ru',
  host: lang === 'en' ? 'host_en' : 'host_ru',
});
const EP_FIELDS = (lang) => ({
  title: lang === 'en' ? 'title_en' : 'title_ru',
  desc: lang === 'en' ? 'desc_en' : 'desc_ru',
});

/**
 * Build the Fastify application (plugins, routes, hooks).
 * Entry points:
 *   - src/site/index.js  → long-running server (local / Docker)
 *   - api/index.js        → Vercel serverless function
 */
export async function buildApp() {
  openDb();

  // Lazy self-seeding: on a fresh database (e.g. serverless cold start)
  // fill in shows, episodes, gallery and today’s horoscope. Awaited by a
  // preHandler hook before the first query runs.
  let bootstrapPromise = null;
  const ensureBootstrap = () => {
    bootstrapPromise ??= bootstrapDemoData().catch((err) => {
      logger.error({ err }, 'demo bootstrap failed');
      bootstrapPromise = null;
      throw err;
    });
    return bootstrapPromise;
  };

  const app = Fastify({
    loggerInstance: logger,
    trustProxy: true,
  });

  app.addHook('preHandler', async () => {
    await ensureBootstrap();
  });

  await app.register(cookie);
  if (fs.existsSync(VIEWS_ROOT)) {
    await app.register(view, { engine: { ejs }, root: VIEWS_ROOT, defaultContext: { ZODIAC } });
  }
  // Static files exist on long-lived hosts; on serverless the CDN serves
  // public/ directly (see vercel.json routes), so tolerate a missing dir.
  if (fs.existsSync(STATIC_ROOT)) {
    await app.register(staticFiles, { root: STATIC_ROOT, prefix: '/' });
  }

  /* ── i18n per request ────────────────────────────────────────────────────── */

  app.decorateRequest('lang', 'ru');
  app.decorateRequest('tt', () => (key, vars) => '');
  app.decorateRequest('viewData', () => ({}));

  app.addHook('onRequest', async (req, reply) => {
    const queryLang = typeof req.query === 'object' ? req.query?.lang : undefined;
    req.lang = detectLang(queryLang, req.cookies?.lang, req.headers['accept-language'] ?? '');
    if (isLocale(queryLang)) {
      reply.setCookie('lang', req.lang, { path: '/', maxAge: 365 * 24 * 3600, sameSite: 'lax' });
    }
    req.tt = (key, vars) => t(req.lang, key, vars);
    req.viewData = {};
  });

  function ctx(req, extra = {}) {
    return {
      lang: req.lang,
      t: req.tt,
      dayName: (i) => dayName(req.lang, i),
      ZODIAC,
      config,
      currentPath: req.url.split('?')[0],
      switchLang: (path, lang) => `${path}?lang=${lang}`,
      ...extra,
    };
  }

  /* ── Pages ───────────────────────────────────────────────────────────────── */

  app.get('/', async (req, reply) => {
    const f = SHOW_FIELDS(req.lang);
    const ep = EP_FIELDS(req.lang);
    const now = await nowPlaying();
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'UTC' });
    const forecast = getForecastByDate(today) ?? getLatestForecast();
    const jsDay = new Date().getDay();
    const dow = jsDay === 0 ? 6 : jsDay - 1;
    const todaysShows = all(`SELECT * FROM shows WHERE day_of_week = ${dow} ORDER BY start_time`);
    const shows = all('SELECT * FROM shows ORDER BY day_of_week, start_time LIMIT 4');
    const episodes = all(
      `SELECT episodes.*, shows.slug AS show_slug, shows.cover FROM episodes
       JOIN shows ON shows.id = episodes.show_id ORDER BY episodes.published_at DESC LIMIT 3`,
    );
    const requests = all(`SELECT * FROM song_requests WHERE status IN ('approved','played') ORDER BY created_at DESC LIMIT 8`);
    const subscriberCount = get(`SELECT COUNT(*) AS n FROM subscribers WHERE active = 1`)?.n ?? 0;

    return reply.view('pages/index.ejs', ctx(req, {
      meta: { title: t(req.lang, 'meta.tagline') },
      now, streamUrl: streamUrl(), forecast,
      todaysShows, shows, episodes, requests,
      subscriberCount,
      coverUrl: shows[0]?.cover ?? '',
      f, ep,
    }));
  });

  app.get('/horoscope', async (req, reply) => {
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'UTC' });
    const forecast = await ensureTodayForecast(today);
    const dates = listForecastDates(10);
    return reply.view('pages/horoscope.ejs', ctx(req, {
      meta: { title: t(req.lang, 'horoscope.title') },
      forecast: forecast.forecast, dates,
    }));
  });

  app.get('/schedule', async (req, reply) => {
    const f = SHOW_FIELDS(req.lang);
    const shows = all('SELECT * FROM shows ORDER BY day_of_week, start_time');
    return reply.view('pages/schedule.ejs', ctx(req, {
      meta: { title: t(req.lang, 'schedule.title') },
      shows, byDay: [0, 1, 2, 3, 4, 5, 6].map((d) => shows.filter((s) => s.day_of_week === d)),
      todayDow: (() => { const j = new Date().getDay(); return j === 0 ? 6 : j - 1; })(),
      now: new Date(), f,
    }));
  });

  app.get('/shows', async (req, reply) => {
    const f = SHOW_FIELDS(req.lang);
    const shows = all('SELECT * FROM shows ORDER BY day_of_week, start_time');
    const counts = Object.fromEntries(all('SELECT show_id, COUNT(*) AS n FROM episodes GROUP BY show_id').map((r) => [r.show_id, r.n]));
    return reply.view('pages/shows.ejs', ctx(req, { meta: { title: t(req.lang, 'shows.title') }, shows, counts, f }));
  });

  app.get('/shows/:slug', async (req, reply) => {
    const f = SHOW_FIELDS(req.lang);
    const ep = EP_FIELDS(req.lang);
    const show = get('SELECT * FROM shows WHERE slug = ?', req.params.slug);
    if (!show) return reply.callNotFound();
    const episodes = all('SELECT * FROM episodes WHERE show_id = ? ORDER BY published_at DESC', show.id);
    return reply.view('pages/show.ejs', ctx(req, {
      meta: { title: show[f.title] },
      show, episodes, f, ep,
      epUrl: (key) => publicUrl(key),
    }));
  });

  app.get('/gallery', async (req, reply) => {
    const items = all('SELECT * FROM gallery ORDER BY taken_at DESC').map((g) => ({
      ...g,
      url: g.key.startsWith('/img/') ? g.key : publicUrl(g.key),
      caption: req.lang === 'en' ? g.caption_en : g.caption_ru,
    }));
    return reply.view('pages/gallery.ejs', ctx(req, { meta: { title: t(req.lang, 'gallery.title') }, items }));
  });

  app.get('/about', async (req, reply) => {
    return reply.view('pages/about.ejs', ctx(req, { meta: { title: t(req.lang, 'about.title') } }));
  });

  /* ── Stream & media ──────────────────────────────────────────────────────── */

  /** Player stream: redirects to Icecast in production; otherwise serves a
   *  synth-generated ambient loop (pure Node — works on any runtime, incl.
   *  serverless where no binary assets or ./storage exist). */
  app.get('/stream', async (req, reply) => {
    if (config.radio.publicStreamUrl) {
      return reply.redirect(302, config.radio.publicStreamUrl);
    }
    reply.header('Content-Type', 'audio/wav');
    reply.header('Cache-Control', 'no-store');
    return reply.send(rotatedDemoTrack());
  });

  /** Demo episode audio, synthesized on the fly (no binary files needed). */
  app.get('/audio-demo/:file', async (req, reply) => {
    const wav = renderDemoTrack(req.params.file);
    if (!wav) return reply.callNotFound();
    reply.header('Content-Type', 'audio/wav');
    reply.header('Cache-Control', 'public, max-age=86400');
    return reply.send(wav);
  });

  /** Local fallback for S3 objects in development (uploads, episodes, photos). */
  app.get('/media/*', async (req, reply) => {
    const key = req.params['*'];
    if (!key) return reply.callNotFound();
    if (key.startsWith('img/')) return reply.redirect(302, `/${key}`);
    const file = localPath(key);
    if (!file || !fs.existsSync(file)) return reply.callNotFound();
    const ext = path.extname(file).toLowerCase();
    const types = { '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webm': 'audio/webm' };
    if (types[ext]) reply.header('Content-Type', types[ext]);
    reply.header('Cache-Control', 'public, max-age=3600');
    return reply.send(fs.createReadStream(file));
  });

  /* ── API (used by the bot, cron and integrations) ────────────────────────── */

  app.get('/api/now', async () => ({ ...(await nowPlaying()), streamUrl: streamUrl() }));

  app.get('/api/forecast', async (req) => {
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'UTC' });
    return getForecastByDate(today) ?? (await ensureTodayForecast(today)).forecast;
  });

  app.get('/api/schedule', async () => all('SELECT * FROM shows ORDER BY day_of_week, start_time'));

  /** Shared-token check: X-API-Token header or `Authorization: Bearer <token>`
   *  (the Bearer form is what Vercel Cron sends via the CRON_SECRET variable). */
  function isAuthorized(req) {
    const bearer = String(req.headers.authorization ?? '').replace(/^Bearer\s+/i, '');
    return req.headers['x-api-token'] === config.app.apiToken || (bearer && bearer === config.app.apiToken);
  }

  /** Bot pushes approved song requests here; protected by token. */
  app.post('/api/song-requests', async (req, reply) => {
    if (!isAuthorized(req)) return reply.code(401).send({ error: 'unauthorized' });
    const { chat_id, user_name, track, dedication } = req.body ?? {};
    if (!chat_id || !track) return reply.code(400).send({ error: 'chat_id and track required' });
    const r = get(
      `INSERT INTO song_requests (chat_id, user_name, track, dedication) VALUES (?, ?, ?, ?) RETURNING *`,
      Number(chat_id), String(user_name ?? 'anonymous'), String(track), String(dedication ?? ''),
    );
    return reply.code(201).send(r);
  });

  /** Cron endpoint to force forecast generation (Vercel Cron hits it daily). */
  app.post('/api/cron/forecast', async (req, reply) => {
    if (!isAuthorized(req)) return reply.code(401).send({ error: 'unauthorized' });
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'UTC' });
    const { forecast, created } = await ensureTodayForecast(today);
    return { date: today, created, source: forecast.source ?? getForecastByDate(today)?.source };
  });
  app.get('/api/cron/forecast', async (req, reply) => {
    if (!isAuthorized(req)) return reply.code(401).send({ error: 'unauthorized' });
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'UTC' });
    const { forecast, created } = await ensureTodayForecast(today);
    return { date: today, created, source: forecast.source ?? getForecastByDate(today)?.source };
  });

  app.get('/api/health', async () => ({ ok: true, uptime: process.uptime(), s3: s3Enabled() ? 's3' : 'local' }));

  /* ── Errors & 404 ────────────────────────────────────────────────────────── */

  app.setNotFoundHandler(async (req, reply) => {
    // Missing raster images (serverless deploys without binary assets):
    // return deterministic procedural SVG art instead of a broken image.
    if (req.method === 'GET' && /^\/img\/.+\.(jpg|jpeg|png)$/i.test(req.url.split('?')[0])) {
      reply.header('Content-Type', 'image/svg+xml');
      reply.header('Cache-Control', 'public, max-age=86400');
      return reply.send(svgFor(req.url.split('?')[0]));
    }
    reply.code(404);
    return reply.view('pages/404.ejs', ctx(req, { meta: { title: '404' } }));
  });
  app.setErrorHandler((err, req, reply) => {
    logger.error({ err, url: req.url }, 'request failed');
    reply.code(err.statusCode ?? 500).send({ error: 'internal error' });
  });

  return app;
}

export function todayDateUtc() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'UTC' });
}
