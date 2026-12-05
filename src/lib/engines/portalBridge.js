function findSdk(windowRef) {
  const crazyGame = windowRef?.CrazyGames?.SDK?.game;
  if (crazyGame && typeof crazyGame === 'object') {
    return {
      name: 'crazygames',
      loadingStart: () => crazyGame.loadingStart?.(),
      loadingStop: () => crazyGame.loadingStop?.(),
      gameplayStart: () => crazyGame.gameplayStart?.(),
      gameplayStop: () => crazyGame.gameplayStop?.()
    };
  }
  const poki = windowRef?.PokiSDK;
  if (poki && typeof poki === 'object') {
    return {
      name: 'poki',
      loadingStart: () => poki.gameLoadingStart?.(),
      loadingStop: () => poki.gameLoadingFinished?.(),
      gameplayStart: () => poki.gameplayStart?.(),
      gameplayStop: () => poki.gameplayStop?.()
    };
  }
  return { name: 'web', loadingStart() {}, loadingStop() {}, gameplayStart() {}, gameplayStop() {} };
}

function safeCall(callback) {
  try {
    const result = callback?.();
    result?.catch?.(() => {});
  } catch { /* Portal SDK failures must never interrupt a local game session. */ }
}

/**
 * Adapt optional host-injected portal SDKs without loading third-party scripts.
 * Ad calls are intentionally absent until a portal contract and approval exist.
 */
export function createPortalBridge({
  windowRef = globalThis.window,
  documentRef = globalThis.document,
  onPause = () => {},
  onResume = () => {}
} = {}) {
  const sdk = findSdk(windowRef);
  let pageVisible = documentRef?.visibilityState !== 'hidden';
  let gameplayActive = false;
  let started = false;
  let destroyed = false;

  safeCall(() => sdk.loadingStart());
  if (!pageVisible) safeCall(onPause);

  function syncVisibility() {
    if (destroyed) return;
    const nextVisible = documentRef?.visibilityState !== 'hidden';
    if (nextVisible === pageVisible) return;
    pageVisible = nextVisible;
    if (!pageVisible) {
      stopGameplay();
      safeCall(onPause);
      return;
    }
    safeCall(onResume);
    if (started) startGameplay();
  }

  function loadingFinished() {
    if (destroyed) return;
    safeCall(() => sdk.loadingStop());
  }

  function startGameplay() {
    if (destroyed) return false;
    started = true;
    if (!pageVisible || gameplayActive) return false;
    gameplayActive = true;
    safeCall(() => sdk.gameplayStart());
    return true;
  }

  function stopGameplay() {
    if (!gameplayActive) return false;
    gameplayActive = false;
    safeCall(() => sdk.gameplayStop());
    return true;
  }

  function destroy() {
    if (destroyed) return;
    stopGameplay();
    destroyed = true;
    documentRef?.removeEventListener?.('visibilitychange', syncVisibility);
  }

  documentRef?.addEventListener?.('visibilitychange', syncVisibility);

  return {
    portal: sdk.name,
    loadingFinished,
    startGameplay,
    stopGameplay,
    destroy
  };
}
