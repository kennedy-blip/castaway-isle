import test from 'node:test';
import assert from 'node:assert/strict';
import { createPortalBridge } from './portalBridge.js';

function fakeDocument() {
  const listeners = new Map();
  return {
    visibilityState: 'visible',
    addEventListener(name, callback) { listeners.set(name, callback); },
    removeEventListener(name) { listeners.delete(name); },
    emit(name) { listeners.get(name)?.(); },
    hasListener(name) { return listeners.has(name); }
  };
}

test('web portal bridge is a safe no-op for SDK calls and pauses on tab visibility changes', () => {
  const documentRef = fakeDocument();
  const pauses = [];
  const bridge = createPortalBridge({
    windowRef: {},
    documentRef,
    onPause: () => pauses.push('pause'),
    onResume: () => pauses.push('resume')
  });
  assert.equal(bridge.portal, 'web');
  bridge.loadingFinished();
  assert.equal(bridge.startGameplay(), true);
  assert.equal(bridge.startGameplay(), false);
  documentRef.visibilityState = 'hidden';
  documentRef.emit('visibilitychange');
  documentRef.visibilityState = 'visible';
  documentRef.emit('visibilitychange');
  assert.deepEqual(pauses, ['pause', 'resume']);
  bridge.destroy();
  assert.equal(documentRef.hasListener('visibilitychange'), false);
});

test('CrazyGames and Poki hooks are optional, idempotent, and never issue ad requests', () => {
  for (const [portal, globalName, sdk, expected] of [
    ['crazygames', 'CrazyGames', { loadingStart: 'loading-start', loadingStop: 'loading-stop', gameplayStart: 'start', gameplayStop: 'stop' }, ['loading-start', 'loading-stop', 'start', 'stop']],
    ['poki', 'PokiSDK', { gameLoadingStart: 'loading-start', gameLoadingFinished: 'loading-stop', gameplayStart: 'start', gameplayStop: 'stop' }, ['loading-start', 'loading-stop', 'start', 'stop']]
  ]) {
    const calls = [];
    const documentRef = fakeDocument();
    const windowRef = globalName === 'CrazyGames'
      ? { CrazyGames: { SDK: { game: Object.fromEntries(Object.entries(sdk).map(([name, value]) => [name, () => calls.push(value)])) } } }
      : { PokiSDK: Object.fromEntries(Object.entries(sdk).map(([name, value]) => [name, () => calls.push(value)])) };
    const bridge = createPortalBridge({ windowRef, documentRef });
    assert.equal(bridge.portal, portal);
    bridge.loadingFinished();
    bridge.startGameplay();
    bridge.stopGameplay();
    bridge.destroy();
    assert.deepEqual(calls, expected);
  }
});
