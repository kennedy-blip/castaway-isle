import { execFileSync } from 'node:child_process';
import { build } from 'vite';
import { fileURLToPath } from 'node:url';

const target = String(process.argv[2] || '').trim().toLowerCase();
if (!['capacitor', 'desktop'].includes(target)) {
  throw new Error('Usage: node scripts/build-target.mjs <capacitor|desktop>');
}

// SvelteKit's CLI build generates optimized client entries consumed by the static adapter.
const viteCli = fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url));
const bootstrapEnv = { ...process.env };
delete bootstrapEnv.BUILD_TARGET;
execFileSync(process.execPath, [viteCli, 'build'], { stdio: 'inherit', env: bootstrapEnv });

process.env.BUILD_TARGET = target;
await build();
