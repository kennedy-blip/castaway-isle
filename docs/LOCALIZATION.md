# Localization readiness

## Current support

The interface now has a locale setting saved with the player profile, locale-tag normalization, an English fallback, a release-time catalog validator, and a language selector in Accessibility settings. English is the complete source catalog. Kiswahili (`sw-KE`) has a first, intentionally small translation pass for the global navigation, language preference, opening cinematic, and selected HUD/audio labels. Untranslated strings fall back to English.

Current catalog coverage is measured by `npm run validate:locales` (Kiswahili: 14 of 17 source strings). This is **not** a claim that the full game or its story has been localized. Gameplay instructions, recipes, journals, settler dialogue, captions, accessibility disclosures, privacy copy, store copy, and much of the UI remain English. The initial Kiswahili text needs a native-speaker edit before a public Swahili release.

## Translation workflow

1. Add stable, context-specific keys to `src/lib/i18n/messages/en.json` first.
2. Add translations to each supported locale file. A missing key is allowed during the staged rollout and falls back to English; unknown or empty keys fail the validator.
3. Use short, natural text, preserve placeholders exactly, and avoid concatenating fragments that need language-specific word order.
4. Review all captions, tutorials, privacy/consent copy, controls, date/number formats, and small-screen layouts with native speakers.
5. Run `npm run validate:locales`, `npm run test:engines`, and both web/Capacitor builds. Update store listings and screenshots only after the language is genuinely complete.

Right-to-left layout, language-specific voice recordings, regional content, and automated translation are not implemented. Do not advertise full Kiswahili support until the remaining content has been reviewed and localized.
