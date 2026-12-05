import { crc32 } from './shareCodes.js';
import { SHA256 } from './sha256.js';

const encoder = new TextEncoder();
const APP_NOTICE = 'Bootstrap ZIP archive, not an installable APK. Use the official Android release when one is published.';

function dosStamp(date = new Date()) {
  const time = ((date.getHours() & 31) << 11) | ((date.getMinutes() & 63) << 5) | (Math.floor(date.getSeconds() / 2) & 31);
  const day = (((date.getFullYear() - 1980) & 127) << 9) | (((date.getMonth() + 1) & 15) << 5) | (date.getDate() & 31);
  return { time, day };
}

function header(length) { return new Uint8Array(length); }
function set16(view, offset, value) { view.setUint16(offset, value, true); }
function set32(view, offset, value) { view.setUint32(offset, value >>> 0, true); }

export function createBootstrapChunks({ origin = 'https://castaway-isle.example' } = {}) {
  const shortcut = { name: 'Castaway Isle', url: `${origin}/`, mode: 'web app shortcut', nativeRuntime: false, offlineCapable: true };
  const entries = [
    { name: 'README-INSTALL.txt', text: `CASTAWAY ISLE — BOOTSTRAP PACKAGE\n\n${APP_NOTICE}\n\nThis archive is a ZIP-shaped bootstrap package. Android will not install it as a signed application. Open the Castaway Isle web app in a browser, or download the CI-built APK from the release hub when available.\n` },
    { name: 'web-app-shortcut.json', text: JSON.stringify(shortcut, null, 2) },
    { name: 'checksum-manifest.json', text: JSON.stringify({ package: 'castaway-isle-bootstrap', nativeApkIncluded: false, checksumScope: 'This bootstrap archive is checksummed by the Download Hub; it does not claim a bundled web-build checksum.', notice: APP_NOTICE }, null, 2) }
  ].map((entry) => ({ name: entry.name, nameBytes: encoder.encode(entry.name), data: encoder.encode(entry.text) }));
  const stamp = dosStamp();
  const localChunks = [];
  const centralChunks = [];
  let offset = 0;
  let centralSize = 0;
  for (const entry of entries) {
    entry.crc = crc32(entry.data);
    entry.offset = offset;
    const local = header(30 + entry.nameBytes.length);
    const lv = new DataView(local.buffer);
    set32(lv, 0, 0x04034b50); set16(lv, 4, 20); set16(lv, 6, 0x0800); set16(lv, 8, 0);
    set16(lv, 10, stamp.time); set16(lv, 12, stamp.day); set32(lv, 14, entry.crc);
    set32(lv, 18, entry.data.length); set32(lv, 22, entry.data.length); set16(lv, 26, entry.nameBytes.length); set16(lv, 28, 0);
    local.set(entry.nameBytes, 30);
    localChunks.push(local, entry.data);
    offset += local.length + entry.data.length;

    const central = header(46 + entry.nameBytes.length);
    const cv = new DataView(central.buffer);
    set32(cv, 0, 0x02014b50); set16(cv, 4, 20); set16(cv, 6, 20); set16(cv, 8, 0x0800); set16(cv, 10, 0);
    set16(cv, 12, stamp.time); set16(cv, 14, stamp.day); set32(cv, 16, entry.crc);
    set32(cv, 20, entry.data.length); set32(cv, 24, entry.data.length); set16(cv, 28, entry.nameBytes.length);
    set16(cv, 30, 0); set16(cv, 32, 0); set16(cv, 34, 0); set16(cv, 36, 0); set32(cv, 38, 0); set32(cv, 42, entry.offset);
    central.set(entry.nameBytes, 46);
    centralChunks.push(central);
    centralSize += central.length;
  }
  const end = header(22);
  const ev = new DataView(end.buffer);
  set32(ev, 0, 0x06054b50); set16(ev, 4, 0); set16(ev, 6, 0);
  set16(ev, 8, entries.length); set16(ev, 10, entries.length); set32(ev, 12, centralSize); set32(ev, 16, offset); set16(ev, 20, 0);
  return [...localChunks, ...centralChunks, end];
}

export async function createBootstrapArchive(options = {}) {
  const chunks = createBootstrapChunks(options);
  const blob = new Blob(chunks, { type: 'application/zip' });
  const hash = new SHA256();
  for (const chunk of chunks) hash.update(chunk);
  return { blob, sha256: hash.digest(), size: blob.size, notice: APP_NOTICE, source: 'bootstrap' };
}

export const createBootstrapApk = createBootstrapArchive;

export function createBootstrapStream(options = {}) {
  const chunks = createBootstrapChunks(options);
  let index = 0;
  return new ReadableStream({
    pull(controller) {
      if (index >= chunks.length) { controller.close(); return; }
      controller.enqueue(chunks[index++]);
    }
  });
}

export { APP_NOTICE };
