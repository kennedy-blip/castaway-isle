import { copyFile, mkdir, stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const basisSource = resolve(ROOT, 'node_modules/three/examples/jsm/libs/basis');
const basisOutput = resolve(ROOT, 'public/basis');
const files = ['basis_transcoder.js', 'basis_transcoder.wasm'];

await mkdir(basisOutput, { recursive: true });
for (const file of files) {
  const source = resolve(basisSource, file);
  const output = resolve(basisOutput, file);
  await copyFile(source, output);
  const { size } = await stat(output);
  if (size === 0) throw new Error(`Basis transcoder asset is empty: ${output}`);
}
console.log(`Prepared Three.js ${files.join(' and ')} under public/basis/ for optional KTX2 textures.`);
