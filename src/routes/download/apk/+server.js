import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { Readable } from 'node:stream';
import { createBootstrapArchive, APP_NOTICE } from '#engines/apkStreamGenerator.js';

export const prerender = false;

const APK_PATH = resolve(process.cwd(), 'public/downloads/castaway-isle.apk');
const CHECKSUM_PATH = resolve(process.cwd(), 'public/downloads/castaway-isle.apk.sha256');

async function headersFor(request, source, size, checksum, filename) {
  return {
    'Content-Type': source === 'bootstrap' ? 'application/zip' : 'application/vnd.android.package-archive',
    'Content-Disposition': `attachment; filename="${filename}"`,
    'Content-Length': String(size),
    'Cache-Control': source === 'ci-signed' ? 'public, max-age=3600' : 'no-store',
    'X-Castaway-Source': source,
    'X-Castaway-Notice': source === 'bootstrap' ? APP_NOTICE : 'CI-built Android package.',
    'X-Castaway-SHA256': checksum,
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS'
  };
}

async function findCiArtifact() {
  try {
    const info = await stat(APK_PATH);
    if (!info.isFile() || info.size <= 0) return null;
    let checksum = '';
    try { checksum = (await readFile(CHECKSUM_PATH, 'utf8')).trim().split(/\s+/)[0]; } catch { checksum = createHash('sha256').update(await readFile(APK_PATH)).digest('hex'); }
    return { info, checksum };
  } catch { return null; }
}

export async function GET({ request, url }) {
  const artifact = await findCiArtifact();
  if (artifact) {
    const stream = Readable.toWeb(createReadStream(APK_PATH));
    const headers = await headersFor(request, 'ci-signed', artifact.info.size, artifact.checksum || 'see checksum sidecar', 'castaway-isle.apk');
    return new Response(stream, { status: 200, headers });
  }
  const fallback = await createBootstrapArchive({ origin: url.origin });
  const headers = await headersFor(request, 'bootstrap', fallback.size, fallback.sha256, 'castaway-isle-bootstrap.zip');
  return new Response(fallback.blob.stream(), { status: 200, headers });
}

export async function HEAD({ request, url }) {
  const artifact = await findCiArtifact();
  if (artifact) {
    const headers = await headersFor(request, 'ci-signed', artifact.info.size, artifact.checksum || 'see checksum sidecar', 'castaway-isle.apk');
    return new Response(null, { status: 200, headers });
  }
  const fallback = await createBootstrapArchive({ origin: url.origin });
  const headers = await headersFor(request, 'bootstrap', fallback.size, fallback.sha256, 'castaway-isle-bootstrap.zip');
  return new Response(null, { status: 200, headers });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' } });
}
