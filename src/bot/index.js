import { createBot, broadcastHoroscope } from './core.js';
import { config } from '../config.js';
import { logger } from '../logger.js';

/**
 * Frequency 441 Telegram bot (grammY, long polling).
 * For serverless/webhook deployments use api/bot.js instead.
 */

const bot = createBot();
if (!bot) {
  logger.error('BOT_TOKEN is not set — get a token from @BotFather and put it into .env');
  process.exit(1);
}

/* ── Daily horoscope push: at 07:00 UTC ───────────────────────────────────── */
setInterval(() => void broadcastHoroscope(bot).catch((err) => logger.error({ err }, 'broadcast failed')), 60 * 1000);
setTimeout(() => void broadcastHoroscope(bot).catch(() => {}), 15 * 1000);

/* ── Start ────────────────────────────────────────────────────────────────── */

void bot.start({
  onStart: (me) => logger.info({ username: me.username, admins: config.telegram.adminIds.length }, 'frequency441 bot polling started'),
});

/* Graceful shutdown */
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    logger.info({ signal }, 'bot shutting down');
    void bot.stop();
    process.exit(0);
  });
}
