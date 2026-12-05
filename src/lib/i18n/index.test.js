import test from 'node:test';
import assert from 'node:assert/strict';
import { localeCoverage, localeTag, normalizeLocale, SUPPORTED_LOCALES, translate } from './index.js';

test('locale selection is bounded, persists a valid tag, and falls back to English', () => {
  assert.equal(normalizeLocale('sw-KE'), 'sw');
  assert.equal(normalizeLocale('SW_ke'), 'sw');
  assert.equal(normalizeLocale('fr-CA'), 'en');
  assert.equal(localeTag('sw'), 'sw-KE');
  assert.deepEqual(SUPPORTED_LOCALES.map(({ id }) => id), ['en', 'sw']);
});

test('translated copy uses Swahili where present and English for untranslated keys', () => {
  assert.equal(translate('sw', 'nav.access'), 'Ufikivu');
  assert.equal(translate('sw', 'hud.day'), 'DAY');
  assert.equal(translate('en', 'missing.key'), 'missing.key');
  assert.deepEqual(localeCoverage().sw, { translated: 14, total: 17 });
});
