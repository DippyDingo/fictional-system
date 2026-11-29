import { all, get, kvSet, run } from './db.js';
import { generateForecast } from './ai.js';
import { logger } from './logger.js';

/** Forecasts table access shared by the website, the bot and the cron job. */

export function getForecastByDate(date) {
  const row = get('SELECT * FROM forecasts WHERE date = ?', date);
  return row ? { ...JSON.parse(row.payload), source: row.source, createdAt: row.created_at } : null;
}

export function getLatestForecast() {
  const row = get('SELECT * FROM forecasts ORDER BY date DESC LIMIT 1');
  return row ? { ...JSON.parse(row.payload), source: row.source, createdAt: row.created_at } : null;
}

export async function ensureTodayForecast(date, tz = 'UTC') {
  const existing = getForecastByDate(date);
  if (existing) return { forecast: existing, created: false };
  const { forecast, source } = await generateForecast(date);
  saveForecast(forecast, source);
  logger.info({ date, source }, 'forecast generated');
  return { forecast, created: true };
}

export function saveForecast(forecast, source) {
  run(
    `INSERT INTO forecasts (date, payload, source) VALUES (?, ?, ?)
     ON CONFLICT(date) DO UPDATE SET payload = excluded.payload, source = excluded.source`,
    forecast.date, JSON.stringify(forecast), source,
  );
  kvSet('forecast:latest-date', forecast.date);
}

export function listForecastDates(limit = 30) {
  return all('SELECT date, source FROM forecasts ORDER BY date DESC LIMIT ?', limit);
}
