import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mockForecast, ForecastSchema } from '../src/ai.js';

test('mock forecast is deterministic per date', () => {
  const a = mockForecast('2026-11-29');
  const b = mockForecast('2026-11-29');
  assert.deepEqual(a, b);
  const c = mockForecast('2026-11-30');
  assert.notDeepEqual(a, c);
});

test('mock forecast satisfies the zod schema', () => {
  const forecast = ForecastSchema.parse(mockForecast('2026-01-15'));
  assert.equal(forecast.date, '2026-01-15');
  assert.equal(forecast.ru.signs.length, 12);
  assert.equal(forecast.en.signs.length, 12);
  for (const lang of ['ru', 'en']) {
    assert.ok(forecast[lang].headline.length > 0);
    assert.ok(forecast[lang].energy >= 0 && forecast[lang].energy <= 100);
    assert.match(forecast[lang].color, /^#[0-9a-fA-F]{6}$/);
    assert.ok(forecast[lang].track.title && forecast[lang].track.artist);
  }
});

test('all 12 zodiac keys are present in signs', () => {
  const forecast = ForecastSchema.parse(mockForecast('2026-06-01'));
  const expected = ['aries','taurus','gemini','cancer','leo','virgo','libra','scorpio','sagittarius','capricorn','aquarius','pisces'];
  assert.deepEqual(forecast.ru.signs.map((s) => s.sign), expected);
});
