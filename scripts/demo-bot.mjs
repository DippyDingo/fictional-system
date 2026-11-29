/**
 * Bot demo: simulates a Telegram dialogue WITHOUT network access.
 * A grammY API transformer stubs all outgoing calls (sendMessage,
 * answerCallbackQuery, getMe...) and prints them, so the real handlers,
 * FSM scenarios and SQLite writes run exactly as in production.
 *
 * Run:
 *   DB_PATH=./data/bot-demo.db TELEGRAM_ADMIN_IDS=555 LOG_LEVEL=silent node scripts/demo-bot.mjs
 * (seed first: DB_PATH=./data/bot-demo.db npm run seed)
 */
import { Bot, session } from 'grammy';
import { openDb, all, get } from '../src/db.js';
import { registerUserHandlers } from '../src/bot/handlers/user.js';
import { handleFlowMessage } from '../src/bot/handlers/flows.js';
import { registerAdminHandlers } from '../src/bot/handlers/admin.js';

openDb();

const bot = new Bot('123456:DEMO-demo-token', {
  // Providing botInfo skips the network getMe() call — fully offline demo
  botInfo: { id: 123456, is_bot: true, first_name: 'Frequency 441', username: 'frequency441_demo_bot' },
});

let replyNo = 0;
bot.api.config.use(async (_prev, method, payload) => {
  const results = {
    getMe: { id: 123456, is_bot: true, first_name: 'Frequency 441', username: 'frequency441_demo_bot' },
  };
  const text = payload.text ?? payload.caption ?? '';
  const preview = text ? String(text).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').slice(0, 84) : '';
  console.log(`   🤖 ${method}${preview ? ` → ${preview}` : ''}`);
  return { ok: true, result: results[method] ?? { message_id: ++replyNo, chat: { id: payload?.chat_id ?? 0 } } };
});

bot.use(session({ initial: () => ({}) }));
registerUserHandlers(bot);
registerAdminHandlers(bot);

/* Same routing as src/bot/index.js */
bot.on('message:text', async (ctx) => {
  if (ctx.message.text.startsWith('/')) return;
  const flow = ctx.session.flow;
  if (flow) return handleFlowMessage(bot, ctx, flow);
  return ctx.reply('Не понял 🙈 Нажми /start');
});
bot.on(['message:photo', 'message:audio', 'message:video', 'message:document'], () => {});

const baseUser = { id: 42, is_bot: false, first_name: 'Аня', username: 'anya_tester', language_code: 'ru' };
const chat = { id: 42, type: 'private' };
let uid = 0;

const send = (from) => async (text) =>
  bot.handleUpdate({
    update_id: ++uid,
    message: {
      message_id: uid + 100, date: Math.floor(Date.now() / 1000), chat, from, text,
      // Real Telegram always attaches bot_command entities — replicate that
      ...(text.startsWith('/')
        ? { entities: [{ offset: 0, length: text.split(/\s/)[0].length, type: 'bot_command' }] }
        : {}),
    },
  });
const click = (from) => async (data) =>
  bot.handleUpdate({
    update_id: ++uid,
    callback_query: {
      id: String(uid), from, chat_instance: 'demo',
      message: { message_id: uid + 100, date: Math.floor(Date.now() / 1000), chat, from },
      data,
    },
  });

const userSend = send(baseUser);
const userClick = click(baseUser);
const adminFrom = { ...baseUser, id: 555, username: 'boss' };
const adminSend = send(adminFrom);
const adminClick = click(adminFrom);

const say = (label) => console.log(`\n👤 ${label}`);

console.log('═══ Демо-диалог с ботом Frequency 441 (без сети) ═══');

say('/start');
await userSend('/start');

say('клик: 🔮 Прогноз дня');
await userClick('fc:horoscope');

say('клик: 🎧 Заказать песню');
await userClick('fc:request');

say('Аня');
await userSend('Аня');

say('Aurora Protocol — Night Drive');
await userSend('Aurora Protocol — Night Drive');

say('Всем привет из Лондона! ♥');
await userSend('Всем привет из Лондона! ♥');

say('клик: 📝 Отзыв → оценка 5 → «Гороскоп — огонь!»');
await userClick('fc:feedback');
await userClick('fb:rate:5');
await userSend('Гороскоп — огонь!');

say('/admin (входит админ с id 555)');
await adminSend('/admin');

const req = get('SELECT id, track FROM song_requests ORDER BY id DESC LIMIT 1');
say(`клик: ✅ одобрить заявку #${req.id} (${req.track})`);
await adminClick(`ad:approve:${req.id}`);

console.log('\n═══ Что попало в SQLite ═══');
console.table(all('SELECT id, user_name, track, status FROM song_requests ORDER BY id DESC LIMIT 3'));
console.table(all('SELECT name, rating, message FROM feedback ORDER BY id DESC LIMIT 2'));
console.log('\n✅ FSM-сценарии, админка и записи в БД работают — подключай BOT_TOKEN и иди в эфир.');
