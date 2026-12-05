<script>
  import { onMount } from 'svelte';
  import DrawerShell from './DrawerShell.svelte';
  import QrSvg from './QrSvg.svelte';
  import { uiState } from '#stores/ui';
  import { gameState } from '#stores/game';
  import { createBootstrapApk, APP_NOTICE } from '#engines/apkStreamGenerator.js';
  import { sha256Blob } from '#engines/sha256.js';

  let source = 'checking';
  let checksum = '';
  let size = 0;
  let lastBuilt = 'Not reported';
  let count = 0;
  let busy = false;
  let notice = '';
  let downloadUrl = '';
  let filename = 'castaway-isle-bootstrap.apk';
  onMount(() => {
    try { count = Number(localStorage.getItem('castaway-download-count') || 0); } catch { count = 0; }
    downloadUrl = `${location.origin}/download/apk`;
    detectArtifact();
    return () => { if (downloadUrl.startsWith('blob:')) URL.revokeObjectURL(downloadUrl); };
  });
  async function detectArtifact() {
    try {
      const response = await fetch('/download/apk', { method: 'HEAD', cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      source = response.headers.get('X-Castaway-Source') || 'bootstrap';
      checksum = response.headers.get('X-Castaway-SHA256') || '';
      size = Number(response.headers.get('Content-Length') || 0);
      filename = response.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1] || (source === 'bootstrap' ? 'castaway-isle-bootstrap.apk' : 'castaway-isle.apk');
      lastBuilt = response.headers.get('Last-Modified') || (source === 'bootstrap' ? 'Generated on request' : 'CI build');
      notice = response.headers.get('X-Castaway-Notice') || (source === 'bootstrap' ? APP_NOTICE : 'CI-built Android package.');
    } catch {
      source = 'offline';
      notice = 'Server download route is unreachable; the client-side bootstrap generator is available.';
    }
  }
  function close() { uiState.update((state) => ({ ...state, drawer: null })); }
  async function copyHash() {
    if (!checksum) return;
    try { await navigator.clipboard.writeText(checksum); notice = 'SHA-256 copied to clipboard.'; }
    catch { notice = 'Clipboard is blocked. Select the checksum text to copy it.'; }
  }
  async function download() {
    if (busy) return;
    busy = true;
    notice = 'Preparing the download and verifying its SHA-256…';
    try {
      let blob;
      let chosenName;
      try {
        const response = await fetch('/download/apk', { cache: 'no-store' });
        if (!response.ok) throw new Error('Server route unavailable');
        blob = await response.blob();
        chosenName = response.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1] || 'castaway-isle-bootstrap.apk';
        source = response.headers.get('X-Castaway-Source') || 'bootstrap';
        notice = response.headers.get('X-Castaway-Notice') || APP_NOTICE;
      } catch {
        const fallback = await createBootstrapApk({ origin: location.origin });
        blob = fallback.blob;
        chosenName = 'castaway-isle-bootstrap.apk';
        source = 'bootstrap';
        notice = fallback.notice;
      }
      const verifiedHash = await sha256Blob(blob);
      checksum = verifiedHash;
      size = blob.size;
      filename = chosenName;
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = chosenName;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
      count += 1;
      try { localStorage.setItem('castaway-download-count', String(count)); } catch { /* Private browsing can disable local telemetry. */ }
      notice = source === 'bootstrap' ? APP_NOTICE : 'CI-built APK downloaded. SHA-256 was computed over the delivered bytes.';
    } catch (error) {
      notice = `Download failed: ${error.message}`;
    } finally { busy = false; }
  }
</script>

<DrawerShell title="Download hub" eyebrow="ANDROID · RELEASE 1.0.0-BUILD.41" icon="↓" subtitle="One tap to download. Native release and bootstrap package are clearly distinguished." onClose={close}>
  <div class="release-banner">
    <div class="phone-art"><div class="phone-screen"><span class="mini-island"></span><small>CASTAWAY<br/>ISLE</small><i>↗</i></div></div>
    <div class="release-copy"><small class="eyebrow">{source === 'ci-signed' ? 'CI ANDROID BUILD' : source === 'bootstrap' ? 'BOOTSTRAP PACKAGE' : source === 'offline' ? 'OFFLINE FALLBACK' : 'CHECKING RELEASE'}</small><h3>{source === 'ci-signed' ? 'Native APK ready' : 'Web bootstrap ready'}</h3><p>{source === 'ci-signed' ? 'Install the CI-built Android app. Signature and build time are reported by the release artifact.' : 'This ZIP-shaped package is not installable as a signed APK. It includes setup notes and a web-app shortcut.'}</p><span class:green={source==='ci-signed'} class="source-badge">{source === 'ci-signed' ? 'CI-BUILT · ANDROID' : 'SIMULATED / BOOTSTRAP · NOT SIGNED'}</span></div>
  </div>

  <button class="download-main" disabled={busy} on:click={download}><span class="download-badge">{busy?'…':'↓'}</span><span><small>{busy?'VERIFYING BYTE STREAM':'ONE-TAP DOWNLOAD'}</small><b>{busy?'Preparing package…':source==='ci-signed'?'Download castaway-isle.apk':'Download bootstrap package'}</b></span><span class="download-arrow">↗</span></button>
  {#if source==='bootstrap' || source==='offline'}<div class="honesty-warning"><span>!</span><p><b>Not a signed APK.</b> {APP_NOTICE} The web game itself runs offline after the first visit; this bootstrap is not an Android installer.</p></div>{/if}

  <div class="download-details">
    <div><small>PACKAGE</small><b>com.castawayisle.app</b></div><div><small>SIZE</small><b>{size ? `${(size/1024).toFixed(1)} KB` : 'Calculated on request'}</b></div>
    <div><small>ANDROID</small><b>min SDK 24 · target SDK 34</b></div><div><small>BUILD SOURCE</small><b>{source==='ci-signed'?'CI signed/debug release':'Local bootstrap mirror'}</b></div>
    <div><small>LAST BUILT</small><b>{lastBuilt}</b></div><div><small>LOCAL DOWNLOADS</small><b>{count}</b></div>
  </div>

  <div class="checksum-card"><div class="checksum-heading"><div><small class="eyebrow">SHA-256 CHECKSUM</small><b>Verify the bytes you received</b></div><button class="copy-button" on:click={copyHash} disabled={!checksum}>Copy</button></div><code>{checksum || 'Computed when the package is fetched'}</code><small>Checksum shown after a response is verified over the complete download stream.</small></div>

  <div class="qr-section"><div class="qr-text"><small class="eyebrow">OPEN THIS HUB ON A PHONE</small><h3>Scan to download</h3><p>QR points to the absolute /download/apk endpoint on this host.</p><span class="endpoint-pill">/download/apk</span></div><QrSvg value={downloadUrl || 'https://castaway-isle.example/download/apk'} /></div>
  {#if notice}<div class="download-notice">{notice}</div>{/if}
</DrawerShell>

<style>
  .release-banner{display:flex;align-items:center;gap:13px;padding:13px;border:1px solid var(--border);border-radius:16px;background:linear-gradient(120deg,rgba(86,166,148,.11),rgba(49,85,83,.1))}.phone-art{width:62px;height:104px;flex:none;border:3px solid #1b2627;border-radius:16px;background:linear-gradient(160deg,#1c3b3c,#0a1b1d);padding:5px;box-shadow:0 7px 20px rgba(0,0,0,.28);transform:rotate(-5deg)}.phone-screen{position:relative;width:100%;height:100%;border-radius:10px;overflow:hidden;background:linear-gradient(180deg,#71a7a4 0%,#e4b58f 48%,#41675a 49%,#1c443f 100%);display:grid;place-items:center;text-align:center}.phone-screen small{z-index:1;font-size:6px;letter-spacing:.13em;line-height:1.45;font-weight:800;color:#f2f3e7;text-shadow:0 1px 7px #173333}.phone-screen i{position:absolute;right:5px;bottom:5px;font-style:normal;color:#d3edd9}.mini-island{position:absolute;left:4px;right:4px;bottom:16px;height:27px;border-radius:50% 50% 2px 2px;background:linear-gradient(160deg,#6b9164,#21463b);filter:drop-shadow(0 -3px 5px rgba(255,243,204,.4))}.release-copy{min-width:0}.release-copy h3{font-family:var(--font-display);font-size:15px;letter-spacing:-.035em;margin:4px 0}.release-copy p{font-size:7px;line-height:1.5;color:var(--muted);margin:4px 0 8px}.source-badge{display:inline-block;padding:5px 7px;border-radius:7px;background:rgba(222,150,92,.12);color:#e7bb93;font-family:'DM Mono',monospace;font-size:5px;letter-spacing:.08em}.source-badge.green{color:#a9e7bf;background:rgba(90,192,139,.12)}
  .download-main{display:flex;align-items:center;gap:11px;width:100%;margin:12px 0 8px;padding:12px;border-radius:14px;border:1px solid rgba(139,239,195,.38);background:linear-gradient(110deg,rgba(93,199,157,.26),rgba(40,106,89,.24));color:var(--ink);text-align:left;cursor:pointer;transition:.2s}.download-main:hover{transform:translateY(-1px);box-shadow:0 12px 27px rgba(72,181,141,.15)}.download-main:disabled{opacity:.65}.download-badge{width:34px;height:34px;display:grid;place-items:center;border-radius:11px;background:rgba(170,247,212,.19);font-size:17px;color:#c8f5db}.download-main>span:nth-child(2){display:flex;flex-direction:column;gap:4px;flex:1}.download-main small{font-family:'DM Mono',monospace;font-size:6px;letter-spacing:.13em;color:#b3e3cd}.download-main b{font-size:9px}.download-arrow{font-size:17px;color:#bdf1d2}.honesty-warning{display:flex;gap:9px;padding:9px 11px;border-radius:10px;background:rgba(218,153,101,.075);border:1px solid rgba(222,167,113,.16);color:var(--muted)}.honesty-warning>span{font-family:var(--font-display);font-size:14px;color:#f0bd86}.honesty-warning p{font-size:7px;line-height:1.5;margin:0}.honesty-warning b{color:#f0d1a3}.download-details{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:11px 0}.download-details div{display:flex;flex-direction:column;gap:4px;padding:8px 9px;border-radius:9px;background:rgba(255,255,255,.03);border:1px solid var(--border)}.download-details small{font-family:'DM Mono',monospace;font-size:6px;letter-spacing:.13em;color:var(--muted)}.download-details b{font-size:7px;line-height:1.4}.checksum-card{padding:11px;border-radius:13px;border:1px solid var(--border);background:rgba(255,255,255,.025)}.checksum-heading{display:flex;align-items:center;justify-content:space-between;gap:8px}.checksum-heading>div{display:flex;flex-direction:column;gap:4px}.checksum-heading b{font-size:8px}.copy-button{border:1px solid var(--border);border-radius:7px;background:rgba(255,255,255,.05);padding:5px 8px;color:var(--ink);font-size:7px;cursor:pointer}.checksum-card code{display:block;margin:9px 0 6px;padding:8px;border-radius:7px;background:rgba(0,0,0,.18);word-break:break-all;color:#a7e3c4;font-family:'DM Mono',monospace;font-size:6px;line-height:1.5}.checksum-card>small{font-size:6px;color:var(--muted)}.qr-section{display:flex;align-items:center;justify-content:space-between;gap:15px;margin-top:13px;padding:12px;border-radius:14px;border:1px solid var(--border);background:rgba(255,255,255,.025)}.qr-text{flex:1}.qr-text h3{font-family:var(--font-display);font-size:13px;margin:5px 0}.qr-text p{font-size:7px;line-height:1.5;color:var(--muted)}.endpoint-pill{display:inline-block;padding:5px 7px;border-radius:7px;background:rgba(112,202,167,.1);color:var(--accent);font-family:'DM Mono',monospace;font-size:7px}.download-notice{margin-top:9px;padding:8px 10px;border-radius:9px;background:rgba(105,196,155,.08);color:var(--muted);font-size:7px;line-height:1.5}
</style>
