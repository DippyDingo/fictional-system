import { z } from 'zod';
import { config } from './config.js';
import { logger } from './logger.js';

/**
 * Daily musical horoscope.
 *
 * Production: OpenAI API, model gpt-4o-mini. The whole forecast is squeezed
 * into strict structured JSON (response_format: json_object) and validated
 * with zod before it touches the database.
 * Development: without OPENAI_API_KEY a deterministic mock generator keeps
 * the entire stack working offline (same JSON shape, stable per date).
 */

export const ForecastSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  ru: z.object({
    headline: z.string().min(1),
    mood: z.string().min(1),
    advice: z.string().min(1),
    energy: z.number().min(0).max(100),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    track: z.object({ title: z.string(), artist: z.string(), why: z.string() }),
    signs: z.array(z.object({ sign: z.string(), text: z.string() })).length(12),
  }),
  en: z.object({
    headline: z.string().min(1),
    mood: z.string().min(1),
    advice: z.string().min(1),
    energy: z.number().min(0).max(100),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    track: z.object({ title: z.string(), artist: z.string(), why: z.string() }),
    signs: z.array(z.object({ sign: z.string(), text: z.string() })).length(12),
  }),
});

const SIGN_KEYS = [
  'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
  'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
];

const PALETTE = ['#7c3aed', '#22d3ee', '#f0abfc', '#34d399', '#fbbf24', '#fb7185', '#60a5fa', '#a78bfa'];

const TRACKS = [
  { title: 'Night Drive', artist: 'Aurora Protocol', whyRu: 'синт-волны под анагогию ночного города — идеальный темп, чтобы собирать день заново', whyEn: 'synth waves under the anagogy of a night city — the perfect tempo to reassemble your day' },
  { title: 'City Lights 44', artist: 'Neon Harbour', whyRu: 'медленный бас и фонари в тумане — трек для тех, кто сегодня плывёт, а не бежит', whyEn: 'slow bass and lanterns in the fog — a track for those who drift today instead of running' },
  { title: 'Purple Frequency', artist: 'Midnight Static', whyRu: 'шумовые текстуры разглаживают острые углы дня лучше, чем это сделает кто-либо живой', whyEn: 'noise textures smooth the sharp edges of the day better than any living person could' },
  { title: 'Полночь 44', artist: 'Стекло и шум', whyRu: 'холодная электроника и стеклянные гласные — для дня, который просит честности', whyEn: 'cold electronics and glass vowels — for a day that asks for honesty' },
  { title: 'Low Orbit Lullaby', artist: 'Aurora Protocol', whyRu: 'космическая колыбельная: если день несёт вверх — позволь ему', whyEn: 'a cosmic lullaby: if the day carries you up — let it' },
  { title: 'Resonance', artist: 'Neon Harbour', whyRu: 'этот трек как утренняя вода — простая, прозрачная и необходимая', whyEn: 'this track is like morning water — plain, transparent and necessary' },
];

const MOODS = {
  ru: ['собранная ясность', 'тёплый шум', 'электрическое терпение', 'мягкая решимость', 'ночная прозрачность', 'тихий драйв', 'ускорение без суеты', 'фокус сквозь туман'],
  en: ['assembled clarity', 'warm noise', 'electric patience', 'soft determination', 'night transparency', 'quiet drive', 'haste-free acceleration', 'focus through fog'],
};

const ADVICE = {
  ru: [
    'Начни день с одного трека целиком — не свайпами, а от начала до конца. Это зарядка для внимания.',
    'Сегодня важнее выключить лишний шум, чем включить нужный. Тишина — тоже плейлист.',
    'Сделай одну вещь чуть хуже, чем хотел, но закончи её. Незавершённость звучит хуже фальши.',
    'Позвони человеку, с которым у тебя «свой саундтрек». Совпадение частот не случается само.',
    'Перенеси одну встречу на вечер: твои лучшие решения сегодня принимаются после заката.',
    'Включи музыку громче, чем обычно, и делай скучное дело — рутину доводит до конца не дисциплина, а бас.',
  ],
  en: [
    'Start the day with one full track — no swiping, from beginning to end. It’s a warm-up for attention.',
    'Today it matters more to switch off the extra noise than to switch on the right one. Silence is a playlist too.',
    'Do one thing slightly worse than you wanted, but finish it. Unfinished sounds worse than off-key.',
    'Call the person you share “your own soundtrack” with. Matching frequencies doesn’t happen by itself.',
    'Move one meeting to the evening: your best decisions today are made after sunset.',
    'Play the music louder than usual and do the boring task — it’s the bass, not discipline, that gets routine done.',
  ],
};

const SIGN_SENTENCES = {
  ru: [
    'день просит минимум движений и максимум звука — работай в потоке, а не в спешке',
    'кто-то рядом играет другую тональность: не подстраивайся, найди свою',
    'хороший день, чтобы наконец включить то, что ты откладывал «на потом»',
    'энергия утром тише, чем вечером — переноси важное на вторую половину',
    'сегодня ты бас: без тебя общий ритм рассыпается, не молчи',
    'не спорь о вкусах — сегодня это проигрышная позиция даже при правоте',
    'сделай плейлист дня сам: случайные треки сегодня приведут не туда',
    'вечером возможен неожиданный дуэт — соглашайся на совместное',
  ],
  en: [
    'the day asks for minimum motion and maximum sound — work in flow, not in haste',
    'someone nearby plays a different key: don’t tune to them, find your own',
    'a good day to finally press play on what you kept postponing',
    'morning energy is quieter than evening — move the important things to the PM half',
    'today you are the bass: without you the common rhythm falls apart, don’t stay silent',
    'don’t argue about taste — it’s a losing position today even when you’re right',
    'build today’s playlist yourself: random tracks lead the wrong way today',
    'an unexpected duet may appear in the evening — say yes to collaboration',
  ],
};

/** Deterministic PRNG so the same date always yields the same mock forecast. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dateSeed(date) {
  const [y, m, d] = date.split('-').map(Number);
  return y * 372 + m * 31 + d;
}

export function mockForecast(date) {
  const rnd = mulberry32(dateSeed(date));
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];

  const track = TRACKS[Math.floor(rnd() * TRACKS.length)];
  const energy = Math.round(45 + rnd() * 50);
  const color = PALETTE[Math.floor(rnd() * PALETTE.length)];

  const signs = SIGN_KEYS.map((sign, i) => ({
    sign,
    text: SIGN_SENTENCES.ru[(i + dateSeed(date)) % SIGN_SENTENCES.ru.length],
  }));
  const signsEn = SIGN_KEYS.map((sign, i) => ({
    sign,
    text: SIGN_SENTENCES.en[(i + dateSeed(date)) % SIGN_SENTENCES.en.length],
  }));

  return {
    date,
    ru: {
      headline: `Частота дня: ${pick(MOODS.ru)}`,
      mood: pick(MOODS.ru),
      advice: pick(ADVICE.ru),
      energy,
      color,
      track: { title: track.title, artist: track.artist, why: track.whyRu },
      signs,
    },
    en: {
      headline: `Frequency of the day: ${pick(MOODS.en)}`,
      mood: pick(MOODS.en),
      advice: pick(ADVICE.en),
      energy,
      color,
      track: { title: track.title, artist: track.artist, why: track.whyEn },
      signs: signsEn,
    },
  };
}

function buildPrompt(date) {
  return [
    `Ты — ведущий интернет-радиостанции «Частота 441». Составь музыкальный гороскоп на ${date}.`,
    'Верни ТОЛЬКО валидный JSON без markdown со следующей структурой:',
    `{
  "date": "${date}",
  "ru": { "headline": "...", "mood": "...", "advice": "...", "energy": 0-100,
          "color": "#hex", "track": { "title": "...", "artist": "...", "why": "..." },
          "signs": [ { "sign": "aries", "text": "..." }, ... 12 знаков ... ] },
  "en": { ... то же самое на английском ... }
}`,
    'Ключи signs по порядку: ' + SIGN_KEYS.join(', ') + '.',
    'track — один реальный существующий музыкальный трек, который подходит под атмосферу дня.',
    'Советы и тексты — живые, конкретные, 1-2 предложения, без клише и без упоминания музыки в каждом слове.',
  ].join('\n');
}

async function openaiForecast(date) {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.ai.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: config.ai.model,
      temperature: 0.9,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: 'Ты — редактор радиостанции. Ты возвращаешь строго валидный JSON.' },
        { role: 'user', content: buildPrompt(date) },
      ],
    }),
  });
  if (!res.ok) throw new Error(`OpenAI API ${res.status}: ${await res.text()}`);
  const data = await res.json();
  const parsed = JSON.parse(data.choices?.[0]?.message?.content ?? '{}');
  parsed.date = date;
  return parsed;
}

export function todayDate(tz = 'UTC') {
  return new Date().toLocaleDateString('en-CA', { timeZone: tz });
}

/** Generate (or load today’s) forecast. Always returns a validated object. */
export async function generateForecast(date = todayDate()) {
  if (config.ai.apiKey) {
    try {
      const raw = await openaiForecast(date);
      const forecast = ForecastSchema.parse(raw);
      return { forecast, source: 'openai' };
    } catch (err) {
      logger.error({ err }, 'OpenAI forecast failed, falling back to mock');
    }
  }
  const forecast = ForecastSchema.parse(mockForecast(date));
  return { forecast, source: 'mock' };
}
