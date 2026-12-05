import { build } from 'vite';

const target = String(process.argv[2] || '').trim().toLowerCase();
if (!['capacitor', 'desktop'].includes(target)) {
  throw new Error('Usage: node scripts/build-target.mjs <capacitor|desktop>');
}
process.env.BUILD_TARGET = target;
await build();
