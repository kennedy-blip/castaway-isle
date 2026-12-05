import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(process.cwd());
const base = JSON.parse(await readFile(resolve(root, 'src/lib/i18n/messages/en.json'), 'utf8'));
const locales = ['sw'];
let failed = false;

for (const locale of locales) {
  const catalog = JSON.parse(await readFile(resolve(root, `src/lib/i18n/messages/${locale}.json`), 'utf8'));
  const unknown = Object.keys(catalog).filter((key) => !(key in base));
  const empty = Object.entries(catalog).filter(([, value]) => typeof value !== 'string' || !value.trim()).map(([key]) => key);
  if (unknown.length || empty.length) {
    failed = true;
    console.error(`${locale}: ${unknown.length} unknown key(s), ${empty.length} empty translation(s).`);
    if (unknown.length) console.error(`  Unknown keys: ${unknown.join(', ')}`);
    if (empty.length) console.error(`  Empty keys: ${empty.join(', ')}`);
    continue;
  }
  const translated = Object.keys(catalog).length;
  const percent = (translated / Object.keys(base).length * 100).toFixed(1);
  console.log(`${locale}: ${translated}/${Object.keys(base).length} interface strings translated (${percent}%); missing strings fall back to English.`);
}

if (failed) process.exitCode = 1;
