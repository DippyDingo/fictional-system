import { run, get, all } from '../../db.js';
import { putObject } from '../../s3.js';
import { config } from '../../config.js';
import { logger } from '../../logger.js';
import { mainKeyboard, ratingKeyboard, menuBack } from '../keyboards.js';
import { tr } from '../texts.js';

/** Subscribe / unsubscribe persistence. */
export function isSubscribed(chatId) {
  return Boolean(get('SELECT id FROM subscribers WHERE chat_id = ? AND active = 1', chatId));
}

export function setSubscribed(chatId, username, active) {
  run(
    `INSERT INTO subscribers (chat_id, username, active) VALUES (?, ?, ?)
     ON CONFLICT(chat_id) DO UPDATE SET active = excluded.active, username = excluded.username`,
    chatId, username ?? '', active ? 1 : 0,
  );
}

export function notifyAdmins(bot, text, keyboard) {
  for (const adminId of config.telegram.adminIds) {
    bot.api.sendMessage(adminId, text, {
      parse_mode: 'HTML',
      reply_markup: keyboard,
    }).catch((err) => logger.warn({ err }, `notify admin ${adminId} failed`));
  }
}

/** Download voice/audio/photo from Telegram as a Buffer. */
export async function downloadMedia(ctx, fileId, fallbackMime = 'application/octet-stream') {
  const file = await ctx.api.getFile(fileId);
  const url = `https://api.telegram.org/file/bot${config.telegram.token}/${file.file_path}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`telegram file download ${res.status}`);
  const buffer = Buffer.from(await res.arrayBuffer());
  const mime = fallbackMime || 'application/octet-stream';
  return { buffer, mime };
}

export function registerUserHandlers(bot) {
  bot.command('start', async (ctx) => {
    ctx.session.flow = null;
    await ctx.reply(tr(ctx, 'welcome'), { parse_mode: 'HTML', reply_markup: mainKeyboard(ctx) });
  });

  bot.command('menu', (ctx) => ctx.reply(tr(ctx, 'menu'), { reply_markup: mainKeyboard(ctx) }));
  bot.command('lang', async (ctx) => {
    ctx.session.lang = ctx.session.lang === 'en' ? 'ru' : 'en';
    await ctx.reply(ctx.session.lang === 'en' ? '🌐 Language: English' : '🌐 Язык: русский', { reply_markup: mainKeyboard(ctx) });
  });

  bot.command('subscribe', async (ctx) => {
    if (isSubscribed(ctx.chat.id)) return ctx.reply(tr(ctx, 'subAlready'));
    setSubscribed(ctx.chat.id, ctx.from?.username, true);
    await ctx.reply(tr(ctx, 'subOk'), { reply_markup: mainKeyboard(ctx) });
  });

  bot.command('unsubscribe', async (ctx) => {
    if (!isSubscribed(ctx.chat.id)) return ctx.reply(tr(ctx, 'subNot'));
    setSubscribed(ctx.chat.id, ctx.from?.username, false);
    await ctx.reply(tr(ctx, 'subOff'));
  });

  /* ── Inline menu callbacks ── */
  bot.callbackQuery('fc:menu', async (ctx) => {
    ctx.session.flow = null;
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(tr(ctx, 'menu'), { reply_markup: mainKeyboard(ctx) });
  });

  bot.callbackQuery('fc:horoscope', async (ctx) => {
    await ctx.answerCallbackQuery();
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'UTC' });
    const row = get('SELECT payload, date FROM forecasts ORDER BY date DESC LIMIT 1');
    const forecast = row ? JSON.parse(row.payload) : null;
    if (!forecast) return ctx.reply(tr(ctx, 'horoscope') ? tr(ctx, 'unknown') : '');
    await ctx.reply(tr(ctx, 'horoscope', forecast), { parse_mode: 'HTML', reply_markup: menuBack(ctx) });
  });

  bot.callbackQuery('fc:schedule', async (ctx) => {
    await ctx.answerCallbackQuery();
    const shows = all('SELECT * FROM shows ORDER BY day_of_week, start_time');
    const dayNames = tr(ctx, 'dayNames');
    const body = shows.map((s) => tr(ctx, 'scheduleRow', dayNames[s.day_of_week], s)).join('');
    await ctx.editMessageText(tr(ctx, 'scheduleTitle') + body, { parse_mode: 'HTML', reply_markup: menuBack(ctx) });
  });

  bot.callbackQuery('fc:about', async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(tr(ctx, 'about'), { parse_mode: 'HTML', reply_markup: menuBack(ctx) });
  });

  bot.callbackQuery('fc:subscribe', async (ctx) => {
    await ctx.answerCallbackQuery();
    if (isSubscribed(ctx.chat.id)) return ctx.reply(tr(ctx, 'subAlready'));
    setSubscribed(ctx.chat.id, ctx.from?.username, true);
    await ctx.reply(tr(ctx, 'subOk'), { reply_markup: mainKeyboard(ctx) });
  });

  bot.callbackQuery('fc:request', async (ctx) => {
    await ctx.answerCallbackQuery();
    ctx.session.flow = { name: 'request', step: 0, data: {} };
    await ctx.reply(tr(ctx, 'reqStart'), { parse_mode: 'HTML' });
  });

  bot.callbackQuery('fc:feedback', async (ctx) => {
    await ctx.answerCallbackQuery();
    ctx.session.flow = { name: 'feedback', step: 0, data: {} };
    await ctx.reply(tr(ctx, 'fbStart'), { reply_markup: ratingKeyboard(ctx) });
  });

  bot.callbackQuery(/^fb:rate:(\d)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    ctx.session.flow = {
      name: 'feedback',
      step: 1,
      data: { rating: Number(ctx.match[1]), name: ctx.from?.first_name ?? 'anonymous', chat_id: ctx.chat?.id ?? ctx.from?.id },
    };
    await ctx.editMessageText(tr(ctx, 'fbText'));
  });
}
