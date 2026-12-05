import { hash32 } from './noise.js';

const TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  TABLE[n] = c >>> 0;
}

export function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function base64UrlEncode(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const base64 = typeof btoa === 'function' ? btoa(binary) : Buffer.from(bytes).toString('base64');
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecode(value) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - value.length % 4) % 4);
  const binary = typeof atob === 'function' ? atob(base64) : Buffer.from(base64, 'base64').toString('binary');
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

export function encodeIslandSeed(seed, options = {}) {
  const payload = new TextEncoder().encode(JSON.stringify({ seed: String(seed), v: 1, assist: options.assist || 'castaway' }));
  const checksum = crc32(payload);
  const envelope = new Uint8Array(payload.length + 4);
  envelope.set(payload);
  new DataView(envelope.buffer).setUint32(payload.length, checksum, false);
  return `ISLAND://v1:${base64UrlEncode(envelope)}`;
}

export function decodeIslandSeed(code) {
  const match = /^ISLAND:\/\/v1:([A-Za-z0-9_-]+)$/.exec(String(code).trim());
  if (!match) throw new Error('Share code must start with ISLAND://v1:.');
  const bytes = base64UrlDecode(match[1]);
  if (bytes.length < 6) throw new Error('Share code is incomplete.');
  const payload = bytes.subarray(0, bytes.length - 4);
  const actual = new DataView(bytes.buffer, bytes.byteOffset + bytes.length - 4, 4).getUint32(0, false);
  if (crc32(payload) !== actual) throw new Error('Share code checksum does not match.');
  const value = JSON.parse(new TextDecoder().decode(payload));
  if (!value.seed) throw new Error('Share code is missing its island seed.');
  return value;
}

export function makeSeed(seed) { return hash32(Number(seed) || String(seed).split('').reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 0)); }
