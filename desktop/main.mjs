import { app, BrowserWindow, shell } from 'electron';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';

const MIME_TYPES = Object.freeze({
  '.avif': 'image/avif', '.bin': 'application/octet-stream', '.css': 'text/css; charset=utf-8',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.gif': 'image/gif', '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon', '.jpeg': 'image/jpeg', '.jpg': 'image/jpeg', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.wasm': 'application/wasm',
  '.wav': 'audio/wav', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.woff': 'font/woff',
  '.woff2': 'font/woff2'
});

const CSP = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self'",
  "img-src 'self' data: blob:",
  "font-src 'self' data: https://fonts.gstatic.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'",
  "connect-src 'self' blob:",
  "media-src 'self' data: blob:",
  "worker-src 'self' blob:",
  "manifest-src 'self'"
].join('; ');

const webRoot = app.isPackaged
  ? resolve(process.resourcesPath, 'web')
  : resolve(process.cwd(), 'build');
let httpServer;
let mainWindow;
let localOrigin = '';

function sendError(response, status, message) {
  const body = Buffer.from(`${message}\n`);
  response.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  response.end(body);
}

async function resolveRequestFile(requestUrl) {
  let pathname;
  try { pathname = decodeURIComponent(new URL(requestUrl, localOrigin || 'http://127.0.0.1').pathname); }
  catch { return null; }
  const candidate = resolve(webRoot, `.${pathname}`);
  if (candidate !== webRoot && !candidate.startsWith(`${webRoot}${sep}`)) return null;

  const candidates = [];
  if (pathname.endsWith('/')) candidates.push(resolve(candidate, 'index.html'));
  else candidates.push(candidate);
  if (!extname(pathname)) candidates.push(resolve(candidate, 'index.html'));
  candidates.push(resolve(webRoot, '200.html'), resolve(webRoot, 'index.html'));

  for (const filePath of candidates) {
    if (filePath !== webRoot && !filePath.startsWith(`${webRoot}${sep}`)) continue;
    try {
      const info = await stat(filePath);
      if (info.isFile()) return { filePath, size: info.size };
    } catch { /* Try the static route fallback. */ }
  }
  return null;
}

async function handleRequest(request, response) {
  if (!['GET', 'HEAD'].includes(request.method || '')) {
    response.setHeader('Allow', 'GET, HEAD');
    sendError(response, 405, 'Method not allowed.');
    return;
  }
  const file = await resolveRequestFile(request.url || '/');
  if (!file) {
    sendError(response, 404, 'Page not found.');
    return;
  }
  const extension = extname(file.filePath).toLowerCase();
  const immutable = /\/_app\/immutable\//.test(request.url || '');
  response.writeHead(200, {
    'Content-Type': MIME_TYPES[extension] || 'application/octet-stream',
    'Content-Length': file.size,
    'Cache-Control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
    'Content-Security-Policy': CSP,
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Content-Type-Options': 'nosniff'
  });
  if (request.method === 'HEAD') { response.end(); return; }
  const stream = createReadStream(file.filePath);
  stream.on('error', () => {
    if (!response.headersSent) sendError(response, 500, 'Could not read the game asset.');
    else response.destroy();
  });
  stream.pipe(response);
}

function openExternalSafely(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') void shell.openExternal(parsed.toString());
  } catch { /* Ignore malformed or unsupported navigation targets. */ }
}

async function startServer() {
  httpServer = createServer((request, response) => {
    void handleRequest(request, response).catch(() => sendError(response, 500, 'The local game server could not complete the request.'));
  });
  await new Promise((resolvePromise, rejectPromise) => {
    httpServer.once('error', rejectPromise);
    httpServer.listen(0, '127.0.0.1', () => {
      httpServer.removeListener('error', rejectPromise);
      const address = httpServer.address();
      if (!address || typeof address === 'string') { rejectPromise(new Error('Could not bind the local game server.')); return; }
      localOrigin = `http://127.0.0.1:${address.port}`;
      resolvePromise();
    });
  });
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 620,
    show: false,
    backgroundColor: '#071719',
    autoHideMenuBar: true,
    title: 'Castaway Isle',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true
    }
  });
  mainWindow.once('ready-to-show', () => mainWindow?.show());
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    openExternalSafely(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    try {
      if (new URL(url).origin === localOrigin) return;
    } catch { /* Block malformed URLs. */ }
    event.preventDefault();
    openExternalSafely(url);
  });
  mainWindow.on('closed', () => { mainWindow = null; });
  void mainWindow.loadURL(`${localOrigin}/`);
}

app.whenReady().then(async () => {
  await startServer();
  createMainWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createMainWindow(); });
}).catch((error) => {
  console.error('Castaway Isle could not start:', error);
  app.quit();
});

app.on('before-quit', () => {
  if (httpServer?.listening) httpServer.close();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
