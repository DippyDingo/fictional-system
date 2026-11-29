import { all, get, run } from '../../db.js';
import { config } from '../../config.js';
import { putObject, s3Enabled } from '../../s3.js';
import { logger } from '../../logger.js';
import { adminKeyboard, requestActionKeyboard } from '../keyboards.js';
import { tr } from '../texts.js';
import { downloadMedia } from './user.js';
import { finishEpisode } from './flows.js';

/**
 * Admin panel (whitelist by TELEGRAM_ADMIN_IDS):
 * song request moderation, audio → episode upload, photo → gallery upload,
 * broadcast to subscribers, stats.
 */
export function registerAdminHandlers(bot) {
  const isAdmin = (ctx) => config.telegram.adminIds.includes(ctx.from?.id);

  bot.command('admin', async (ctx) => {
    if (!isAdmin(ctx)) return ctx.reply(tr(ctx, 'adminOnly'));
    return ctx.reply(tr(ctx, 'adminMenu'), { parse_mode: 'HTML', reply_markup: adminKeyboard(ctx) });
  });

  bot.callbackQuery('ad:menu', async (ctx) => {
    if (!isAdmin(ctx)) return ctx.answerCallbackQuery();
    await ctx.answerCallbackQuery();
    return ctx.editMessageText(tr(ctx, 'adminMenu'), { parse_mode: 'HTML', reply_markup: adminKeyboard(ctx) });
  });

  bot.callbackQuery('ad:requests', async (ctx) => {
    if (!isAdmin(ctx)) return ctx.answerCallbackQuery();
    await ctx.answerCallbackQuery();
    const requests = all(`SELECT * FROM song_requests ORDER BY created_at DESC LIMIT 10`);
    if (!requests.length) return ctx.editMessageText(tr(ctx, 'adminNoRequests'), { reply_markup: adminKeyboard(ctx) });
    const body = requests.map((r) =>
      `#${r.id} · ${r.status === 'new' ? '🆕' : r.status === 'approved' ? '✅' : r.status === 'played' ? '🎧' : '🗑'} <b>${r.track}</b> — ${r.user_name}${r.dedication ? `\n💬 «${r.dedication}»` : ''}`,
    ).join('\n\n');
    const kb = requestActionKeyboard(requests[0].id);
    await ctx.editMessageText(tr(ctx, 'adminRequestsTitle') + body, { parse_mode: 'HTML', reply_markup: kb });
  });

  bot.callbackQuery(/^ad:approve:(\d+)$/, async (ctx) => {
    if (!isAdmin(ctx)) return ctx.answerCallbackQuery();
    await ctx.answerCallbackQuery();
    run(`UPDATE song_requests SET status = 'approved' WHERE id = ?`, Number(ctx.match[1]));
    return ctx.reply(tr(ctx, 'adminApproved', ctx.match[1]));
  });

  bot.callbackQuery(/^ad:reject:(\d+)$/, async (ctx) => {
    if (!isAdmin(ctx)) return ctx.answerCallbackQuery();
    await ctx.answerCallbackQuery();
    run(`UPDATE song_requests SET status = 'rejected' WHERE id = ?`, Number(ctx.match[1]));
    return ctx.reply(tr(ctx, 'adminRejected', ctx.match[1]));
  });

  bot.callbackQuery(/^ad:show:(\d+)$/, async (ctx) => {
    if (!isAdmin(ctx)) return ctx.answerCallbackQuery();
    await ctx.answerCallbackQuery();
    const flow = ctx.session.flow;
    if (flow?.name !== 'episode') return;
    await finishEpisode(ctx, flow, Number(ctx.match[1]));
  });

  bot.callbackQuery('ad:broadcast', async (ctx) => {
    if (!isAdmin(ctx)) return ctx.answerCallbackQuery();
    await ctx.answerCallbackQuery();
    ctx.session.flow = { name: 'broadcast', step: 0, data: {} };
    return ctx.reply(tr(ctx, 'adminBroadcast'));
  });

  bot.callbackQuery('ad:bcast:go', async (ctx) => {
    if (!isAdmin(ctx)) return ctx.answerCallbackQuery();
    await ctx.answerCallbackQuery();
    return runBroadcast(bot, ctx);
  });

  bot.callbackQuery('ad:stats', async (ctx) => {
    if (!isAdmin(ctx)) return ctx.answerCallbackQuery();
    await ctx.answerCallbackQuery();
    const stats = {
      subs: get(`SELECT COUNT(*) AS n FROM subscribers WHERE active = 1`)?.n ?? 0,
      requests: get(`SELECT COUNT(*) AS n FROM song_requests`)?.n ?? 0,
      feedback: get(`SELECT COUNT(*) AS n FROM feedback`)?.n ?? 0,
      voices: get(`SELECT COUNT(*) AS n FROM voice_notes`)?.n ?? 0,
      forecasts: get(`SELECT COUNT(*) AS n FROM forecasts`)?.n ?? 0,
    };
    return ctx.reply(tr(ctx, 'adminStats', stats), { parse_mode: 'HTML', reply_markup: adminKeyboard(ctx) });
  });

  /* ── Media uploads from admins ── */

  bot.on('message:audio', async (ctx) => {
    if (!isAdmin(ctx)) return;
    if (!s3Enabled()) logger.warn('audio upload: S3 disabled, saving locally');
    try {
      const audio = ctx.message.audio;
      const { buffer, mime } = await downloadMedia(ctx, audio.file_id, audio.mime_type ?? 'audio/mpeg');
      const ext = mime.includes('ogg') ? 'ogg' : mime.includes('wav') ? 'wav' : 'mp3';
      const key = await putObject(`episodes/ep-${Date.now()}.${ext}`, buffer, mime);
      ctx.session.flow = { name: 'episode', step: 0, data: { audio_key: key } };
      return ctx.reply(tr(ctx, 'adminAudio'), { parse_mode: 'HTML' });
    } catch (err) {
      logger.error({ err }, 'audio upload failed');
      return ctx.reply(tr(ctx, 'uploadErr'));
    }
  });

  bot.on('message:photo', async (ctx) => {
    if (!isAdmin(ctx)) return;
    try {
      const photo = ctx.message.photo.at(-1);
      const { buffer } = await downloadMedia(ctx, photo.file_id, 'image/jpeg');
      const key = await putObject(`gallery/photo-${Date.now()}.jpg`, buffer, 'image/jpeg');
      ctx.session.flow = { name: 'photo', step: 0, data: { photo_key: key } };
      return ctx.reply(tr(ctx, 'adminPhoto'), { parse_mode: 'HTML' });
    } catch (err) {
      logger.error({ err }, 'photo upload failed');
      return ctx.reply(tr(ctx, 'uploadErr'));
    }
  });
}
