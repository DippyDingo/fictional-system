import { buildApp, todayDateUtc } from './app.js';
import { config } from '../config.js';
import { logger } from '../logger.js';
import { ensureTodayForecast } from '../forecasts.js';

/**
 * Long-running entry point (local dev / Docker). On serverless platforms
 * (Vercel) the app is started by api/index.js instead.
 */
const app = await buildApp();

async function dailyHoroscope() {
  try {
    await ensureTodayForecast(todayDateUtc());
    logger.info({ date: todayDateUtc() }, 'daily horoscope ensured');
  } catch (err) {
    logger.error({ err }, 'daily horoscope failed');
  }
}

try {
  await app.listen({ port: config.app.port, host: config.app.host });
  logger.info({ url: `http://${config.app.host}:${config.app.port}` }, 'frequency441 website on air');

  // Daily cron: when the UTC date flips and it is 07:00+ already, generate
  // the horoscope. (On Vercel the same is done by the /api/cron/forecast
  // endpoint driven by vercel.json crons.)
  let lastCronDate = todayDateUtc();
  setInterval(() => {
    const date = todayDateUtc();
    if (date !== lastCronDate) {
      lastCronDate = date;
      if (new Date().getUTCHours() >= 7) void dailyHoroscope();
    }
  }, 60 * 1000);
} catch (err) {
  logger.error({ err }, 'failed to start');
  process.exit(1);
}
