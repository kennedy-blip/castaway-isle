import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const projectRoot = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, projectRoot));
const text = (path) => read(path).toString('utf8');

function pngSize(buffer) {
  assert.equal(buffer.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'asset must be a PNG');
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function jpegSize(buffer) {
  assert.equal(buffer[0], 0xff);
  assert.equal(buffer[1], 0xd8);
  let offset = 2;
  const startOfFrame = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
  while (offset < buffer.length) {
    if (buffer[offset] !== 0xff) { offset += 1; continue; }
    while (buffer[offset] === 0xff) offset += 1;
    const marker = buffer[offset++];
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    const length = buffer.readUInt16BE(offset);
    if (startOfFrame.has(marker)) {
      return { height: buffer.readUInt16BE(offset + 3), width: buffer.readUInt16BE(offset + 5) };
    }
    offset += length;
    if (marker === 0xda) break;
  }
  throw new Error('JPEG frame dimensions were not found');
}

test('social card metadata references the production canonical image and dimensions', () => {
  const html = `${text('src/app.html')}\n${text('src/routes/+page.svelte')}`;
  for (const tag of ['og:title', 'og:description', 'og:url', 'og:image', 'twitter:card', 'twitter:image', 'rel="canonical"']) {
    assert.ok(html.includes(tag), `missing ${tag}`);
  }
  assert.ok(html.includes('https://castaway-isle.vercel.app/castaway-social-preview.jpg'));
  assert.ok(text('src/routes/demo/+page.svelte').includes('https://castaway-isle.vercel.app/demo'));
  assert.ok(text('src/routes/privacy/+page.svelte').includes('https://castaway-isle.vercel.app/privacy'));
  assert.deepEqual(jpegSize(read('public/castaway-social-preview.jpg')), { width: 1200, height: 630 });
});

test('robots and sitemap expose the public game, demo, and privacy pages but keep APIs out of indexing', () => {
  const robots = text('public/robots.txt');
  const sitemap = text('public/sitemap.xml');
  assert.ok(robots.includes('Allow: /'));
  assert.ok(robots.includes('Disallow: /api/'));
  assert.ok(robots.includes('https://castaway-isle.vercel.app/sitemap.xml'));
  assert.ok(sitemap.includes('<loc>https://castaway-isle.vercel.app/</loc>'));
  assert.ok(sitemap.includes('<loc>https://castaway-isle.vercel.app/demo</loc>'));
  assert.ok(sitemap.includes('<loc>https://castaway-isle.vercel.app/privacy</loc>'));
});

test('manifest icons exist at install sizes and a separate maskable size', () => {
  const manifest = JSON.parse(text('public/manifest.webmanifest'));
  const icons = new Map(manifest.icons.map((icon) => [icon.src, icon]));
  for (const [source, size] of [['/pwa-icon-192.png', 192], ['/pwa-icon-512.png', 512], ['/pwa-icon-maskable-512.png', 512]]) {
    const icon = icons.get(source);
    assert.ok(icon, `manifest is missing ${source}`);
    assert.equal(icon.type, 'image/png');
    assert.ok(existsSync(fileURLToPath(new URL(`public${source}`, projectRoot))));
    assert.deepEqual(pngSize(read(`public${source}`)), { width: size, height: size });
  }
  assert.equal(icons.get('/pwa-icon-maskable-512.png').purpose, 'maskable');
  assert.deepEqual(pngSize(read('public/apple-touch-icon.png')), { width: 180, height: 180 });
  assert.ok(text('src/app.html').includes('/apple-touch-icon.png'));
});

test('Vercel and desktop CSPs support the human glTF assets without broad eval or cloud access', () => {
  const config = JSON.parse(text('vercel.json'));
  const headerValue = (source, key) => config.headers.find((rule) => rule.source === source)?.headers.find((header) => header.key === key)?.value;
  const directive = (policy, name) => policy.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name} `)) || '';
  assert.equal(headerValue('/(.*)', 'X-Content-Type-Options'), 'nosniff');
  assert.equal(headerValue('/(.*)', 'Referrer-Policy'), 'strict-origin-when-cross-origin');
  assert.equal(headerValue('/(.*)', 'Strict-Transport-Security'), 'max-age=31536000');
  const csp = headerValue('/(.*)', 'Content-Security-Policy');
  assert.ok(csp.includes("object-src 'none'"));
  const vercelScriptSrc = directive(csp, 'script-src');
  assert.ok(vercelScriptSrc.includes("'wasm-unsafe-eval'"), 'allow the Meshopt WASM decoder without enabling JavaScript eval');
  assert.ok(vercelScriptSrc.includes('https://vercel.live'), 'allow the Vercel feedback script');
  assert.equal(vercelScriptSrc.includes("'unsafe-eval'"), false);
  const vercelConnectSrc = directive(csp, 'connect-src');
  assert.ok(vercelConnectSrc.includes("'self'"));
  assert.ok(vercelConnectSrc.includes('blob:'), 'GLTFLoader fetches its embedded texture from a blob URL');
  assert.ok(vercelConnectSrc.includes('https://vercel.live'), 'allow the Vercel feedback client connections');
  const vercelFrameSrc = directive(csp, 'frame-src');
  assert.ok(vercelFrameSrc.includes("'self'"), 'preserve same-origin frames');
  assert.ok(vercelFrameSrc.includes('https://vercel.live'), 'allow Vercel feedback frames');
  assert.equal(csp.includes('supabase.co'), false, 'allow only a confirmed Supabase project origin before enabling cloud access');
  assert.equal(csp.includes('wss:'), false, 'allow WebSockets only when a configured feature requires them');
  const desktopMain = text('desktop/main.mjs');
  const desktopCspArray = desktopMain.match(/const CSP = \[([\s\S]*?)\]\.join\('; '\);/)?.[1] || '';
  const desktopCsp = [...desktopCspArray.matchAll(/"([^"]+)"/g)].map((match) => match[1]).join('; ');
  const desktopScriptSrc = directive(desktopCsp, 'script-src');
  const desktopConnectSrc = directive(desktopCsp, 'connect-src');
  assert.ok(desktopScriptSrc.includes("'wasm-unsafe-eval'"));
  assert.equal(desktopScriptSrc.includes("'unsafe-eval'"), false);
  assert.ok(desktopConnectSrc.includes("'self'"));
  assert.ok(desktopConnectSrc.includes('blob:'));
  assert.equal(desktopMain.includes('vercel.live'), false, 'desktop does not need the Vercel feedback origin');
  assert.equal(desktopMain.includes('supabase.co'), false);
  assert.equal(desktopMain.includes('wss:'), false);
  assert.ok(headerValue('/(.*)', 'Permissions-Policy').includes('camera=(self)'));
  assert.ok(headerValue('/(.*)', 'Permissions-Policy').includes('microphone=(self)'));
  assert.equal(headerValue('/api/(.*)', 'Cache-Control'), 'no-store');
  assert.equal(headerValue('/_app/immutable/(.*)', 'Cache-Control'), 'public, max-age=31536000, immutable');
  assert.equal(headerValue('/manifest.webmanifest', 'Cache-Control'), 'public, max-age=3600, stale-while-revalidate=86400');
  assert.equal(headerValue('/sw.js', 'Service-Worker-Allowed'), '/');
});
