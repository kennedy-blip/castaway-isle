import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const target = String(process.argv[2] || '').trim().toLowerCase();
if (!['capacitor', 'desktop'].includes(target)) {
  throw new Error('Usage: node scripts/build-target.mjs <capacitor|desktop>');
}

// Use Vite's CLI so SvelteKit can generate route entries and run the selected adapter.
const viteCli = fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url));
execFileSync(process.execPath, [viteCli, 'build'], {
  stdio: 'inherit',
  env: { ...process.env, BUILD_TARGET: target }
});
