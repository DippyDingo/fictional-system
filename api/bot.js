import { createBot } from '../src/bot/core.js';
import { webhookCallback } from 'grammy';

/**
 * Vercel serverless entry for the Telegram bot (webhook mode).
 * Set BOT_TOKEN (+ optional TELEGRAM_WEBHOOK_SECRET) in the Vercel project
 * environment, then register the webhook:
 *   https://api.telegram.org/bot<BOT_TOKEN>/setWebhook?url=<DEPLOY_URL>/api/bot&secret_token=<SECRET>
 * Without BOT_TOKEN the endpoint responds 503 and the bot keeps running in
 * long-polling mode elsewhere (VPS / Docker profile `bot`).
 */

let cachedBot = null;
let cached = false;

export default async function handler(req, res) {
  if (!cached) {
    cachedBot = createBot(); // null when BOT_TOKEN is missing
    cached = true;
  }
  if (!cachedBot) {
    res.statusCode = 503;
    res.end('BOT_TOKEN is not configured — the bot runs in polling mode on a long-lived host.');
    return;
  }
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const cb = webhookCallback(cachedBot, 'std', secret ? { secretToken: secret } : {});
  return cb(req, res);
}
