import { readdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, extname, join } from 'node:path';

const root = resolve(process.cwd());
const ignored = new Set(['.git', '.svelte-kit', 'node_modules', 'build', 'dist', 'coverage', 'target']);
const extensions = { '.svelte': 'svelte', '.js': 'javascript', '.py': 'python', '.kt': 'kotlin', '.glsl': 'glsl', '.css': 'css' };
const files = Object.fromEntries(Object.values(extensions).map((language) => [language, 0]));
const lines = Object.fromEntries(Object.values(extensions).map((language) => [language, 0]));
let tsFiles = 0;

async function walk(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!ignored.has(entry.name)) await walk(join(directory, entry.name));
      continue;
    }
    const path = join(directory, entry.name);
    const ext = extname(entry.name);
    if (ext === '.ts' || ext === '.tsx' || entry.name === 'tsconfig.json') { tsFiles += 1; continue; }
    const language = extensions[ext];
    if (!language) continue;
    const source = await readFile(path, 'utf8');
    files[language] += 1;
    lines[language] += source.split(/\r?\n/).length;
  }
}

await walk(root);
const total = Object.values(lines).reduce((sum, count) => sum + count, 0);
const percentages = Object.fromEntries(Object.entries(lines).map(([language, count]) => [language, total ? Number((count / total * 100).toFixed(2)) : 0]));
const manifest = {
  generatedAt: new Date().toISOString(),
  method: 'Counted source lines by extension; generated on the build machine.',
  files,
  lines,
  percentages,
  totalLines: total,
  typescript: { files: tsFiles, percent: 0 }
};
await writeFile(resolve(root, 'lang-manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
if (tsFiles) { console.error(`Zero-TypeScript guard failed: ${tsFiles} TypeScript/config file(s) found.`); process.exitCode = 1; }
else console.log(`Language manifest written: ${total} source lines across ${Object.values(files).reduce((a,b)=>a+b,0)} files. TypeScript: 0.0%.`);
