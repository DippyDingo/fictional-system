import { InlineKeyboard } from 'grammy';
import { tr } from './texts.js';

export function mainKeyboard(ctx) {
  const b = tr(ctx, 'menuBtn');
  return new InlineKeyboard()
    .text(b.horoscope, 'fc:horoscope').text(b.request, 'fc:request').row()
    .text(b.schedule, 'fc:schedule').text(b.feedback, 'fc:feedback').row()
    .text(b.subscribe, 'fc:subscribe').text(b.about, 'fc:about');
}

export function menuBack(ctx) {
  const b = tr(ctx, 'menuBtn');
  return new InlineKeyboard().text(b.back, 'fc:menu');
}

export function ratingKeyboard(ctx) {
  return new InlineKeyboard().text('1', 'fb:rate:1').text('2', 'fb:rate:2').text('3', 'fb:rate:3').text('4', 'fb:rate:4').text('5', 'fb:rate:5');
}

export function adminKeyboard(ctx) {
  const b = tr(ctx, 'adminBtn');
  return new InlineKeyboard()
    .text(b.requests, 'ad:requests').text(b.broadcast, 'ad:broadcast').row()
    .text(b.stats, 'ad:stats').text(b.back, 'fc:menu');
}

export function requestActionKeyboard(id) {
  return new InlineKeyboard().text('✅', `ad:approve:${id}`).text('🗑', `ad:reject:${id}`);
}

export function confirmKeyboard(ctx) {
  const b = tr(ctx, 'adminBtn');
  return new InlineKeyboard().text('✅ OK', 'ad:bcast:go').text(b.back, 'fc:menu');
}

export function showsKeyboard(ctx, shows) {
  const kb = new InlineKeyboard();
  for (const s of shows) kb.text(`${s.title_ru}`, `ad:show:${s.id}`).row();
  return kb;
}
