import { Bot, session } from 'grammy';
import { config } from '../config.js';
import { logger } from '../logger.js';
import { openDb, run, get, all, kvGet, kvSet } from '../db.js';
import { putObject } from '../s3.js';
import { mainKeyboard } from './keyboards.js';
import { tr } from './texts.js';
import { registerUserHandlers, downloadMedia, notifyAdmins } from './handlers/user.js';
import { handleFlowMessage } from './handlers/flows.js';
import { registerAdminHandlers } from './handlers/admin.js';

/**
 * Bot factory shared by both runtimes:
 *  - src/bot/index.js → long polling (VPS / Docker profile `bot`)
 *  - api/bot.js       → webhook (Vercel serverless)
 * Returns null when BOT_TOKEN is not configured.
 */
export function createBot() {
  if (!config.telegram.token) return null;
  openDb();

  const bot = new Bot(config.telegram.token);
  const isAdmin = (ctx) => config.telegram.adminIds.includes(ctx.from?.id);

  bot.use(session({ initial: () => ({}) }));

  bot.catch((err) => logger.error({ err: err.error, updateId: err.update?.update_id }, 'bot error'));

  /* ── Handlers ───────────────────────────────────────────────────────────── */
  registerUserHandlers(bot);
  registerAdminHandlers(bot);

  /* Voice notes: listeners may send audio messages for the air at any time */
  bot.on('message:voice', async (ctx) => {
    try {
      const voice = ctx.message.voice;
      const { buffer, mime } = await downloadMedia(ctx, voice.file_id, voice.mime_type ?? 'audio/ogg');
      const key = await putObject(`voice/voice-${ctx.chat.id}-${Date.now()}.ogg`, buffer, mime);
      run(
        `INSERT INTO voice_notes (chat_id, name, file_key) VALUES (?, ?, ?)`,
        ctx.chat.id, ctx.from?.first_name ?? 'anonymous', key,
      );
      notifyAdmins(bot, `🎙 <b>Голосовое от ${ctx.from?.first_name ?? 'anonymous'}</b>\n\nСохранено в хранилище: <code>${key}</code>`);
      return ctx.reply(tr(ctx, 'voiceOk'));
    } catch (err) {
      logger.error({ err }, 'voice upload failed');
      return ctx.reply(tr(ctx, 'voiceErr'));
    }
  });

  /* Text messages route into the active FSM scenario, otherwise fallback */
  bot.on('message:text', async (ctx) => {
    if (ctx.message.text.startsWith('/')) return;
    const flow = ctx.session.flow;
    if (flow) return handleFlowMessage(bot, ctx, flow);
    return ctx.reply(tr(ctx, 'unknown'), { reply_markup: mainKeyboard(ctx) });
  });

  /* Media (non-text) messages while a broadcast flow is armed */
  bot.on(['message:photo', 'message:audio', 'message:video', 'message:document'], async (ctx) => {
    const flow = ctx.session.flow;
    if (isAdmin(ctx) && flow?.name === 'broadcast') return handleFlowMessage(bot, ctx, flow);
  });

  return bot;
}

/** Daily horoscope push to all active subscribers (07:00 UTC gate). */
export async function broadcastHoroscope(bot) {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'UTC' });
  if (kvGet('bot:broadcast-date') === today) return;
  if (new Date().getUTCHours() < 7) return;

  const row = get('SELECT payload FROM forecasts WHERE date = ?', today)
    ?? get('SELECT payload FROM forecasts ORDER BY date DESC LIMIT 1');
  if (!row) return;

  const forecast = JSON.parse(row.payload);
  const subscribers = all('SELECT chat_id FROM subscribers WHERE active = 1');
  let ok = 0;
  for (const sub of subscribers) {
    try {
      await bot.api.sendMessage(sub.chat_id, tr({ session: { lang: 'ru' } }, 'horoscope', forecast), { parse_mode: 'HTML' });
      ok++;
    } catch (err) {
      // 403 → the user blocked the bot: deactivate the subscription
      if (err?.error_code === 403) run('UPDATE subscribers SET active = 0 WHERE chat_id = ?', sub.chat_id);
    }
  }
  kvSet('bot:broadcast-date', today);
  logger.info({ date: today, sent: ok }, 'daily horoscope broadcast');
}
