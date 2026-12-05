import english from './messages/en.json' with { type: 'json' };
import swahili from './messages/sw.json' with { type: 'json' };

export const SUPPORTED_LOCALES = Object.freeze([
  Object.freeze({ id: 'en', tag: 'en', nativeName: 'English' }),
  Object.freeze({ id: 'sw', tag: 'sw-KE', nativeName: 'Kiswahili' })
]);

const CATALOGS = Object.freeze({ en: english, sw: swahili });
const KNOWN_LOCALES = new Set(SUPPORTED_LOCALES.map(({ id }) => id));

export function normalizeLocale(value, fallback = 'en') {
  const normalized = String(value || '').trim().toLowerCase().replace('_', '-');
  const short = normalized.split('-')[0];
  if (KNOWN_LOCALES.has(normalized)) return normalized;
  if (KNOWN_LOCALES.has(short)) return short;
  return KNOWN_LOCALES.has(fallback) ? fallback : 'en';
}

export function localeTag(value) {
  const locale = normalizeLocale(value);
  return SUPPORTED_LOCALES.find((item) => item.id === locale)?.tag || 'en';
}

export function translate(locale, key, values = {}) {
  const active = normalizeLocale(locale);
  const template = CATALOGS[active]?.[key] ?? CATALOGS.en[key] ?? key;
  return String(template).replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name) => (
    Object.hasOwn(values, name) ? String(values[name]) : match
  ));
}

export function localeCoverage() {
  const total = Object.keys(english).length;
  return Object.fromEntries(Object.entries(CATALOGS).map(([locale, messages]) => [
    locale,
    { translated: Object.keys(messages).filter((key) => typeof messages[key] === 'string' && messages[key].trim()).length, total }
  ]));
}
