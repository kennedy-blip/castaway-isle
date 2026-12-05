import test from 'node:test';
import assert from 'node:assert/strict';
import { get } from 'svelte/store';
import { createInputRouter, inputState } from './input.js';

class EventTargetStub {
  listeners = new Map();

  addEventListener(type, listener) {
    const listeners = this.listeners.get(type) || new Set();
    listeners.add(listener);
    this.listeners.set(type, listeners);
  }

  removeEventListener(type, listener) {
    this.listeners.get(type)?.delete(listener);
  }

  dispatch(type, event = {}) {
    for (const listener of this.listeners.get(type) || []) {
      listener({ type, target: this, preventDefault() {}, ...event });
    }
  }
}

function replaceGlobal(name, value) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, name);
  Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  return () => {
    if (previous) Object.defineProperty(globalThis, name, previous);
    else delete globalThis[name];
  };
}

test('held controls clear on window blur and page visibility loss', () => {
  const windowStub = new EventTargetStub();
  const documentStub = new EventTargetStub();
  documentStub.activeElement = null;
  documentStub.pointerLockElement = null;
  documentStub.visibilityState = 'visible';
  documentStub.exitPointerLock = () => {};
  const canvasStub = new EventTargetStub();
  const restoreWindow = replaceGlobal('window', windowStub);
  const restoreDocument = replaceGlobal('document', documentStub);
  const router = createInputRouter(canvasStub);

  try {
    for (const code of ['KeyW', 'KeyD', 'ShiftLeft', 'ControlLeft', 'Space', 'KeyE', 'KeyF', 'KeyQ', 'Tab']) {
      windowStub.dispatch('keydown', { code, repeat: false });
    }
    let snapshot = router.snapshot();
    assert.equal(snapshot.moveX, 1);
    assert.equal(snapshot.moveY, 1);
    assert.equal(snapshot.sprint, true);
    assert.equal(snapshot.crouch, true);
    assert.equal(snapshot.jump, true);
    assert.equal(snapshot.interact, true);
    assert.equal(snapshot.use, true);
    assert.equal(snapshot.drop, true);
    assert.equal(snapshot.journal, true);

    windowStub.dispatch('blur');
    let cleared = get(inputState);
    for (const key of ['moveX', 'moveY', 'lookX', 'lookY']) assert.equal(cleared[key], 0, `${key} clears on blur`);
    for (const key of ['sprint', 'crouch', 'jump', 'interact', 'use', 'drop', 'journal']) assert.equal(cleared[key], false, `${key} clears on blur`);

    windowStub.dispatch('keydown', { code: 'KeyW', repeat: false });
    documentStub.visibilityState = 'hidden';
    documentStub.dispatch('visibilitychange');
    cleared = get(inputState);
    assert.equal(cleared.moveY, 0, 'hidden-page transitions clear held movement');
    assert.equal(cleared.sprint, false);
  } finally {
    router.destroy();
    restoreDocument();
    restoreWindow();
  }
});
