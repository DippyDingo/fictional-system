import { test } from 'node:test';
import assert from 'node:assert/strict';
import { t, detectLang, dayName, LOCALES, ZODIAC, messages } from '../src/i18n.js';

function keySet(node, prefix = '') {
  return Object.entries(node).flatMap(([k, v]) =>
    typeof v === 'string' ? [prefix + k] : keySet(v, `${prefix}${k}.`),
  );
}

test('both locales expose the same keys', () => {
  assert.deepEqual(keySet(messages.en).sort(), keySet(messages.ru).sort());
});

test('t() resolves nested keys and falls back on missing ones', () => {
  assert.equal(t('ru', 'nav.home'), 'Главная');
  assert.equal(t('en', 'nav.horoscope'), 'Horoscope');
  assert.equal(t('ru', 'ticker.title'), 'Заказы от слушателей');
  assert.equal(t('en', 'missing.key'), 'missing.key');
});

test('detectLang: query > cookie > header > default', () => {
  assert.equal(detectLang('en', 'ru', 'ru-RU,ru;q=0.9'), 'en');
  assert.equal(detectLang(undefined, 'en', 'ru-RU'), 'en');
  assert.equal(detectLang(undefined, undefined, 'ru-RU,ru;q=0.9'), 'ru');
  assert.equal(detectLang(undefined, undefined, 'en-GB,en;q=0.9'), 'en');
  assert.equal(detectLang(undefined, undefined, ''), 'ru');
});

test('dayName and zodiac data are bilingual', () => {
  assert.equal(dayName('ru', 0), 'Понедельник');
  assert.equal(dayName('en', 6), 'Sunday');
  assert.equal(LOCALES.length, 2);
  assert.equal(ZODIAC.length, 12);
  for (const z of ZODIAC) {
    assert.ok(z.name.ru && z.name.en && z.emoji);
  }
});
