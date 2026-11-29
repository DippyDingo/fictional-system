import { run, get, all } from '../../db.js';
import { logger } from '../../logger.js';
import { mainKeyboard, menuBack, confirmKeyboard, showsKeyboard } from '../keyboards.js';
import { tr } from '../texts.js';
import { notifyAdmins } from './user.js';

/**
 * FSM scenarios: multi-step dialogues kept in ctx.session.flow.
 * flows: request (song), feedback, episode (admin), photo (admin), broadcast (admin).
 */
export function handleFlowMessage(bot, ctx, flow) {
  switch (flow.name) {
    case 'request': return requestStep(bot, ctx, flow);
    case 'feedback': return feedbackStep(ctx, flow);
    case 'episode': return episodeStep(ctx, flow);
    case 'photo': return photoStep(ctx, flow);
    case 'broadcast': return broadcastStep(bot, ctx, flow);
    default:
      ctx.session.flow = null;
      return ctx.reply(tr(ctx, 'unknown'), { reply_markup: mainKeyboard(ctx) });
  }
}

/* ── Song request: name → track → dedication ── */

async function requestStep(bot, ctx, flow) {
  const skip = ctx.message.text.startsWith('/skip');
  if (flow.step === 0) {
    flow.data.user_name = ctx.message.text.slice(0, 64);
    flow.step = 1;
    return ctx.reply(tr(ctx, 'reqName'), { parse_mode: 'HTML' });
  }
  if (flow.step === 1) {
    flow.data.track = ctx.message.text.slice(0, 200);
    flow.step = 2;
    return ctx.reply(tr(ctx, 'reqDedication'), { parse_mode: 'HTML' });
  }
  if (flow.step === 2) {
    if (!skip) flow.data.dedication = ctx.message.text.slice(0, 300);
    const req = get(
      `INSERT INTO song_requests (chat_id, user_name, track, dedication)
       VALUES (?, ?, ?, ?) RETURNING *`,
      ctx.chat.id, flow.data.user_name, flow.data.track, flow.data.dedication ?? '',
    );
    ctx.session.flow = null;
    notifyAdmins(bot, `🎧 <b>Новая заявка #${req.id}</b>\n\n${req.track}\n👤 ${req.user_name}${req.dedication ? `\n💬 «${req.dedication}»` : ''}`);
    return ctx.reply(tr(ctx, 'reqDone', req), { reply_markup: mainKeyboard(ctx) });
  }
}

/* ── Feedback: rating → text ── */

async function feedbackStep(ctx, flow) {
  if (flow.step === 0) {
    flow.data.rating = 5;
    flow.data.name = ctx.from?.first_name ?? 'anonymous';
    flow.step = 1;
    return ctx.reply(tr(ctx, 'fbText'));
  }
  run(
    'INSERT INTO feedback (chat_id, name, rating, message) VALUES (?, ?, ?, ?)',
    ctx.chat.id, flow.data.name ?? 'anonymous', flow.data.rating ?? 5, ctx.message.text.slice(0, 1000),
  );
  ctx.session.flow = null;
  return ctx.reply(tr(ctx, 'fbDone'), { reply_markup: mainKeyboard(ctx) });
}

/* ── Admin: uploaded audio → episode (title RU → title EN → pick show) ── */

async function episodeStep(ctx, flow) {
  if (flow.step === 0) {
    flow.data.title_ru = ctx.message.text.slice(0, 120);
    flow.step = 1;
    return ctx.reply(tr(ctx, 'adminAudioEn'), { parse_mode: 'HTML' });
  }
  if (flow.step === 1) {
    flow.data.title_en = ctx.message.text.slice(0, 120);
    flow.step = 2;
    return ctx.reply(tr(ctx, 'adminAudioShow'), {
      parse_mode: 'HTML',
      reply_markup: showsKeyboard(ctx, all('SELECT * FROM shows ORDER BY day_of_week')),
    });
  }
}

export async function finishEpisode(ctx, flow, showId) {
  run(
    `INSERT INTO episodes (show_id, title_ru, title_en, audio_key, published_at)
     VALUES (?, ?, ?, ?, datetime('now'))`,
    showId, flow.data.title_ru, flow.data.title_en, flow.data.audio_key,
  );
  ctx.session.flow = null;
  await ctx.reply(tr(ctx, 'adminAudioDone'), { reply_markup: menuBack(ctx) });
  logger.info({ showId, key: flow.data.audio_key }, 'episode added via bot');
}

/* ── Admin: uploaded photo → gallery (caption RU → caption EN) ── */

async function photoStep(ctx, flow) {
  if (flow.step === 0) {
    flow.data.caption_ru = ctx.message.text.slice(0, 200);
    flow.step = 1;
    return ctx.reply(tr(ctx, 'adminPhotoEn'), { parse_mode: 'HTML' });
  }
  run(
    `INSERT INTO gallery (key, caption_ru, caption_en, taken_at) VALUES (?, ?, ?, datetime('now'))`,
    flow.data.photo_key, flow.data.caption_ru, ctx.message.text.slice(0, 200),
  );
  ctx.session.flow = null;
  return ctx.reply(tr(ctx, 'adminPhotoDone'), { reply_markup: menuBack(ctx) });
}

/* ── Admin: broadcast to subscribers ── */

async function broadcastStep(bot, ctx, flow) {
  ctx.session.broadcastMessageId = ctx.message.message_id;
  flow.step = 1; // wait for the confirm button
  return ctx.reply(tr(ctx, 'adminBroadcastConfirm'), { reply_markup: confirmKeyboard(ctx) });
}

export async function runBroadcast(bot, ctx) {
  const subs = all('SELECT chat_id FROM subscribers WHERE active = 1');
  const messageId = ctx.session.broadcastMessageId;
  ctx.session.broadcastMessageId = null;
  ctx.session.flow = null;
  if (!subs.length || !messageId) return ctx.reply(tr(ctx, 'adminBroadcastEmpty'));
  let ok = 0;
  let failed = 0;
  for (const sub of subs) {
    try {
      await bot.api.copyMessage(sub.chat_id, ctx.chat.id, messageId);
      ok++;
    } catch (err) {
      failed++;
      // 403 → the user blocked the bot: deactivate the subscription
      if (err?.error_code === 403) {
        run('UPDATE subscribers SET active = 0 WHERE chat_id = ?', sub.chat_id);
      }
    }
  }
  return ctx.reply(tr(ctx, 'adminBroadcastDone', ok, failed), { reply_markup: menuBack(ctx) });
}
