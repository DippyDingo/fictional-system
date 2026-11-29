#!/usr/bin/env node
/**
 * CLI: generate the musical horoscope for today (or a given date) and store
 * it in SQLite. Same code path as the daily cron / site bootstrap.
 * Usage: node src/generate-horoscope.js [YYYY-MM-DD]
 */
import { generateForecast } from './ai.js';
import { saveForecast, getForecastByDate } from './forecasts.js';
import { openDb } from './db.js';
import { logger } from './logger.js';

const date = process.argv[2] ?? new Date().toLocaleDateString('en-CA', { timeZone: 'UTC' });
openDb();

const existing = getForecastByDate(date);
const { forecast, source } = existing
  ? { forecast: existing, source: existing.source }
  : await generateForecast(date);
saveForecast(forecast, source);

logger.info({ date, source }, 'horoscope ready');
console.log(JSON.stringify({ date, source, headline: forecast.ru.headline, track: forecast.ru.track }, null, 2));
