/**
 * Bilingual UI strings (RU / EN). Keys must stay in sync between locales —
 * enforced by tests/i18n.test.mjs.
 */

export const LOCALES = ['ru', 'en'];

const dayNames = {
  ru: ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'],
  en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
};

export const ZODIAC = [
  { sign: 'aries',    emoji: '♈', name: { ru: 'Овен',      en: 'Aries'    } },
  { sign: 'taurus',   emoji: '♉', name: { ru: 'Телец',     en: 'Taurus'   } },
  { sign: 'gemini',   emoji: '♊', name: { ru: 'Близнецы',  en: 'Gemini'   } },
  { sign: 'cancer',   emoji: '♋', name: { ru: 'Рак',       en: 'Cancer'   } },
  { sign: 'leo',      emoji: '♌', name: { ru: 'Лев',       en: 'Leo'      } },
  { sign: 'virgo',    emoji: '♍', name: { ru: 'Дева',      en: 'Virgo'    } },
  { sign: 'libra',    emoji: '♎', name: { ru: 'Весы',      en: 'Libra'    } },
  { sign: 'scorpio',  emoji: '♏', name: { ru: 'Скорпион',  en: 'Scorpio'  } },
  { sign: 'sagittarius', emoji: '♐', name: { ru: 'Стрелец', en: 'Sagittarius' } },
  { sign: 'capricorn',   emoji: '♑', name: { ru: 'Козерог', en: 'Capricorn' } },
  { sign: 'aquarius',    emoji: '♒', name: { ru: 'Водолей', en: 'Aquarius' } },
  { sign: 'pisces',      emoji: '♓', name: { ru: 'Рыбы',    en: 'Pisces'  } },
];

const ru = {
  meta: {
    tagline: 'Твоя частота настроения',
    description: 'Онлайн-радио с живым эфиром, музыкальным гороскопом от нейросети и треками, которые попадают в точку.',
  },
  nav: { home: 'Главная', horoscope: 'Гороскоп', schedule: 'Расписание', shows: 'Передачи', gallery: 'Галерея', about: 'О станции' },
  common: {
    listen: 'Слушать', play: 'Включить эфир', pause: 'Пауза', live: 'В ЭФИРЕ', offline: 'ДЕМО-ЭФИР',
    listeners: 'слушателей', now: 'сейчас', more: 'Подробнее', back: 'Назад', all: 'Все', minutes: 'мин',
    hours: 'ч', onAir: 'в эфире', today: 'Сегодня', empty: 'Пока пусто — скоро появится.',
    langLabel: 'Язык', generatedBy: 'Сгенерировано', byAI: 'нейросетью gpt-4o-mini', byMock: 'локальным генератором (демо)',
    minutesShort: 'мин', duration: 'Длительность',
  },
  hero: {
    badge: 'Прямая трансляция 24/7',
    title1: 'Твоя частота',
    title2: 'настроения',
    subtitle: 'Живой эфир, музыкальный гороскоп от нейросети и треки, которые попадают в точку. Включай — остальное сделает волна.',
    nowPlaying: 'Сейчас в эфире', currentShow: 'Передача', listenersOnline: 'в эфире сейчас',
    ctaHoroscope: '🔮 Гороскоп дня', ctaBot: 'Заказать песню',
  },
  ticker: { title: 'Заказы от слушателей' },
  homeForecast: { title: 'Музыкальный гороскоп на сегодня', subtitle: 'Каждое утро нейросеть настраивает частоту дня', track: 'Трек дня', read: 'Читать целиком' },
  homeSchedule: { title: 'Расписание на сегодня', all: 'Вся неделя' },
  homeShows: { title: 'Наши передачи', all: 'Все передачи', subtitle: 'Синтоизм синта, джаз и космос — выбирай свою волну' },
  horoscope: {
    title: 'Музыкальный гороскоп', subtitle: 'Прогноз дня в структурированном JSON: энергия, совет, трек дня и цвет — по каждому знаку.',
    energy: 'Энергия дня', color: 'Цвет дня', track: 'Трек дня', why: 'Почему этот трек',
    advice: 'Совет дня', mood: 'Настроение', signs: 'По знакам зодиака',
    forSign: 'Для знака', empty: 'Гороскоп ещё настраивается — загляни через минуту.',
  },
  schedule: {
    title: 'Расписание', subtitle: 'Эфир живёт по волнам недели', today: 'сегодня',
    start: 'Начало', duration: 'Длительность', host: 'Ведущий',
  },
  shows: {
    title: 'Передачи', subtitle: 'Авторы и форматы станции', episodes: 'Выпуски', listen: 'Слушать выпуск',
    published: 'Опубликовано', noEpisodes: 'Выпуски готовятся — загляни позже.', host: 'Ведущий',
  },
  gallery: { title: 'Галерея', subtitle: 'Студия, эфиры и закулисье' },
  about: {
    title: 'О станции', lead: 'Частота 441 — независимое онлайн-радио, где плейлист ведёт алгоритм, а настроение дня задаёт нейросеть.',
    whyTitle: 'Почему 441?',
    whyText: '44,1 кГц — частота дискретизации Audio CD, стандарт цифрового звука. Мы выросли из домашней студии, где всё начиналось с первой оцифрованной кассеты, и оставили это число в имени как уважение к истокам.',
    botTitle: 'Бот-диджей', botText: 'Наш Telegram-бот заказывает песни, присылает гороскоп по утрам и принимает голосовые — самые яркие улетают в эфир.',
    contacts: 'Контакты', email: 'почта', telegram: 'телеграм', location: 'Лондон → эфир по всему миру',
  },
  footer: { rights: 'Все частоты защищены', madeWith: 'Сделано на Node.js, grammY и gpt-4o-mini', docs: 'GitHub' },
  botCard: { title: 'Бот в Telegram', text: 'Гороскоп по утрам, заказ песен и голосовые в эфир', btn: 'Открыть бота' },
};

const en = {
  meta: {
    tagline: 'Your mood frequency',
    description: 'Online radio with live air, an AI musical horoscope and tracks that always hit the spot.',
  },
  nav: { home: 'Home', horoscope: 'Horoscope', schedule: 'Schedule', shows: 'Shows', gallery: 'Gallery', about: 'About' },
  common: {
    listen: 'Listen', play: 'Play live', pause: 'Pause', live: 'ON AIR', offline: 'DEMO AIR',
    listeners: 'listeners', now: 'now', more: 'More', back: 'Back', all: 'All', minutes: 'min',
    hours: 'h', onAir: 'on air', today: 'Today', empty: 'Nothing here yet — coming soon.',
    langLabel: 'Language', generatedBy: 'Generated by', byAI: 'gpt-4o-mini neural network', byMock: 'local generator (demo)',
    minutesShort: 'min', duration: 'Duration',
  },
  hero: {
    badge: 'Live broadcast 24/7',
    title1: 'Your mood',
    title2: 'frequency',
    subtitle: 'Live air, an AI musical horoscope and tracks that hit the spot. Press play — the wave does the rest.',
    nowPlaying: 'Now playing', currentShow: 'Show', listenersOnline: 'tuned in right now',
    ctaHoroscope: '🔮 Daily horoscope', ctaBot: 'Request a song',
  },
  ticker: { title: 'Listener requests' },
  homeForecast: { title: 'Musical horoscope for today', subtitle: 'Every morning the neural network tunes the day’s frequency', track: 'Track of the day', read: 'Read in full' },
  homeSchedule: { title: 'Today’s schedule', all: 'Full week' },
  homeShows: { title: 'Our shows', all: 'All shows', subtitle: 'Synth worship, jazz and deep space — pick your wave' },
  horoscope: {
    title: 'Musical horoscope', subtitle: 'The daily forecast as structured JSON: energy, advice, track of the day and color — for every sign.',
    energy: 'Energy of the day', color: 'Color of the day', track: 'Track of the day', why: 'Why this track',
    advice: 'Advice of the day', mood: 'Mood', signs: 'By zodiac sign',
    forSign: 'For sign', empty: 'The horoscope is still tuning — come back in a minute.',
  },
  schedule: {
    title: 'Schedule', subtitle: 'The air lives by the rhythm of the week', today: 'today',
    start: 'Start', duration: 'Duration', host: 'Host',
  },
  shows: {
    title: 'Shows', subtitle: 'Authors and formats of the station', episodes: 'Episodes', listen: 'Listen to episode',
    published: 'Published', noEpisodes: 'Episodes are in the works — check back soon.', host: 'Host',
  },
  gallery: { title: 'Gallery', subtitle: 'Studio, airtime and behind the scenes' },
  about: {
    title: 'About the station', lead: 'Frequency 441 is an independent online radio where the playlist is guided by an algorithm and the mood of the day is set by a neural network.',
    whyTitle: 'Why 441?',
    whyText: '44.1 kHz is the sampling rate of the Audio CD — the standard of digital sound. We grew out of a home studio where everything started with the first digitized cassette, and kept the number in our name as a nod to the roots.',
    botTitle: 'Bot DJ', botText: 'Our Telegram bot requests songs, delivers the horoscope every morning and takes voice messages — the brightest ones go on air.',
    contacts: 'Contacts', email: 'email', telegram: 'telegram', location: 'London → broadcast worldwide',
  },
  footer: { rights: 'All frequencies reserved', madeWith: 'Built with Node.js, grammY and gpt-4o-mini', docs: 'GitHub' },
  botCard: { title: 'Bot on Telegram', text: 'Morning horoscope, song requests and voice notes on air', btn: 'Open the bot' },
};

export const messages = { ru, en };

export function isLocale(value) {
  return LOCALES.includes(value);
}

export function t(lang, key, vars = {}) {
  const parts = key.split('.');
  let node = messages[lang] ?? messages.ru;
  for (const part of parts) {
    node = node?.[part];
    if (node === undefined) {
      node = messages.ru;
      for (const p of parts) node = node?.[p];
      break;
    }
  }
  if (typeof node !== 'string') return key;
  return node.replace(/\{(\w+)\}/g, (_, v) => vars[v] ?? `{${v}}`);
}

export function dayName(lang, index) {
  return dayNames[lang]?.[index] ?? '';
}

export function detectLang(queryLang, cookieLang, acceptLanguage = '') {
  if (isLocale(queryLang)) return queryLang;
  if (isLocale(cookieLang)) return cookieLang;
  const pref = acceptLanguage.toLowerCase();
  if (pref.startsWith('ru') || pref.startsWith('uk') || pref.startsWith('be')) return 'ru';
  if (pref.startsWith('en')) return 'en';
  return 'ru';
}
