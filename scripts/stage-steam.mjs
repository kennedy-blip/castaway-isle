import { cp, mkdir, readFile, rm, writeFile, chmod } from 'node:fs/promises';
import { resolve, join } from 'node:path';

const root = resolve(process.cwd());
const platformArg = process.argv.find((argument) => argument.startsWith('--platform='));
const platform = platformArg?.split('=')[1];
if (!['linux', 'windows'].includes(platform)) throw new Error('Usage: node scripts/stage-steam.mjs --platform=linux|windows');

const packageJson = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'));
const sourceName = platform === 'linux' ? 'linux-unpacked' : 'win-unpacked';
const source = resolve(root, 'release/electron', sourceName);
const staging = resolve(root, 'release/steam', platform);
try { await readFile(join(source, 'resources', 'web', 'index.html')); }
catch { throw new Error(`Electron ${platform} package is missing. Build the unpacked target before staging it.`); }

await rm(staging, { recursive: true, force: true });
await mkdir(staging, { recursive: true });
await cp(source, staging, { recursive: true });
const readme = [
  'CASTAWAY ISLE — STEAMPIPE STAGING PACKAGE',
  '',
  `Version: ${packageJson.version}`,
  `Platform: ${platform}`,
  '',
  'This folder contains the unpacked desktop runtime and local web build.',
  'It is not uploaded to Steam automatically. Replace the AppID/depot placeholders in steam/*.vdf.example only after Steamworks assigns them.',
  'Do not include signing keys, SteamPipe credentials, or local player saves in a depot.',
  ''
].join('\n');
await writeFile(join(staging, 'README-STEAM.txt'), readme);

if (platform === 'linux') {
  const launcher = `#!/usr/bin/env sh\nset -eu\nHERE="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"\nfor APP in "$HERE/castaway-isle" "$HERE/Castaway Isle"; do\n  if [ -x "$APP" ]; then exec "$APP" "$@"; fi\ndone\necho "Castaway Isle executable was not found in $HERE" >&2\nexit 1\n`;
  await writeFile(join(staging, 'run-castaway.sh'), launcher, { mode: 0o755 });
  await chmod(join(staging, 'run-castaway.sh'), 0o755);
} else {
  const launcher = `@echo off\r\nsetlocal\r\nif exist "%~dp0Castaway Isle.exe" (\r\n  start "" "%~dp0Castaway Isle.exe" %*\r\n  exit /b 0\r\n)\r\necho Castaway Isle executable was not found in %~dp0 1>&2\r\nexit /b 1\r\n`;
  await writeFile(join(staging, 'run-castaway.bat'), launcher);
}

const manifest = {
  product: 'Castaway Isle',
  version: packageJson.version,
  platform,
  stagedAt: new Date().toISOString(),
  appId: null,
  steamworksUpload: false,
  notes: 'Steamworks AppID/depot IDs and any review requirements must be supplied by the publisher.'
};
await writeFile(join(staging, 'stage-manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`SteamPipe staging files prepared at ${staging}. AppID and upload remain publisher-controlled.`);
