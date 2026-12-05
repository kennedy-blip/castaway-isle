import test from 'node:test';
import assert from 'node:assert/strict';
import { get } from 'svelte/store';
import { createInputRouter, inputState } from './input.js';
import { settings } from './settings.js';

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

function createInputEnvironment(navigatorStub = {}) {
  const windowStub = new EventTargetStub();
  windowStub.matchMedia = () => ({ matches: false });
  const documentStub = new EventTargetStub();
  documentStub.activeElement = null;
  documentStub.pointerLockElement = null;
  documentStub.visibilityState = 'visible';
  documentStub.exitPointerLock = () => {};
  const canvasStub = new EventTargetStub();
  const restoreWindow = replaceGlobal('window', windowStub);
  const restoreDocument = replaceGlobal('document', documentStub);
  const restoreNavigator = replaceGlobal('navigator', navigatorStub);
  const router = createInputRouter(canvasStub);
  return {
    windowStub,
    documentStub,
    router,
    close() {
      router.destroy();
      restoreNavigator();
      restoreDocument();
      restoreWindow();
    }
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
    for (const key of ['sprint', 'crouch', 'jump', 'jumpBuffered', 'interact', 'use', 'drop', 'journal']) assert.equal(cleared[key], false, `${key} clears on blur`);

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

test('arrow keys add movement aliases alongside WASD and suppress browser scrolling', () => {
  const environment = createInputEnvironment();
  let prevented = 0;

  try {
    environment.windowStub.dispatch('keydown', { code: 'ArrowUp', repeat: false, preventDefault() { prevented += 1; } });
    environment.windowStub.dispatch('keydown', { code: 'ArrowRight', repeat: false, preventDefault() { prevented += 1; } });
    assert.equal(environment.router.snapshot().moveY, 1);
    assert.equal(environment.router.snapshot().moveX, 1);

    environment.windowStub.dispatch('keyup', { code: 'ArrowUp' });
    environment.windowStub.dispatch('keyup', { code: 'ArrowRight' });
    environment.windowStub.dispatch('keydown', { code: 'KeyW', repeat: false });
    environment.windowStub.dispatch('keydown', { code: 'ArrowLeft', repeat: false, preventDefault() { prevented += 1; } });
    assert.equal(environment.router.snapshot().moveY, 1, 'WASD and arrow keys can be combined');
    assert.equal(environment.router.snapshot().moveX, -1);
    assert.equal(prevented, 3, 'the browser does not scroll when movement arrows are pressed');
  } finally {
    environment.close();
  }
});

test('touch sprint holds independently from keyboard sprint and releases cleanly', () => {
  const previousSettings = get(settings);
  settings.update((value) => ({ ...value, holdModes: { ...value.holdModes, sprint: 'hold' } }));
  const environment = createInputEnvironment();

  try {
    environment.router.setAction('sprint', true);
    assert.equal(environment.router.snapshot().sprint, true, 'touch hold starts a sprint');

    environment.windowStub.dispatch('keydown', { code: 'ShiftLeft', repeat: false });
    environment.router.setAction('sprint', false);
    assert.equal(environment.router.snapshot().sprint, true, 'releasing touch does not cancel a keyboard sprint');
    environment.windowStub.dispatch('keyup', { code: 'ShiftLeft' });
    assert.equal(environment.router.snapshot().sprint, false, 'sprinting stops when all sprint inputs are released');

    environment.router.setAction('sprint', true);
    environment.windowStub.dispatch('blur');
    assert.equal(environment.router.snapshot().sprint, false, 'a lost focus clears a held touch sprint');
  } finally {
    environment.close();
    settings.set(previousSettings);
  }
});

test('a short jump press buffers for 100 ms of simulation and is not lost during a stop', () => {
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
    windowStub.dispatch('keydown', { code: 'Space', repeat: false });
    windowStub.dispatch('keyup', { code: 'Space' });
    assert.equal(router.snapshot().jump, true, 'a tap remains buffered after keyup');
    assert.equal(router.snapshot().jumpBuffered, true);

    // No simulation time passes during hit-stop, so the buffered input remains available.
    for (let frame = 0; frame < 8; frame += 1) router.poll();
    assert.equal(router.snapshot().jump, true);

    router.advance(0.05);
    assert.equal(router.snapshot().jump, true, 'the buffer is still active after 50 ms');
    router.advance(0.051);
    assert.equal(router.snapshot().jump, false, 'the buffer expires after roughly 100 ms of simulation');
    assert.equal(router.snapshot().jumpBuffered, false);

    windowStub.dispatch('keydown', { code: 'Space', repeat: false });
    assert.equal(router.consumeJumpBuffer(), true);
    assert.equal(router.snapshot().jump, true, 'consuming the tap does not cancel a held jump');
    windowStub.dispatch('keyup', { code: 'Space' });
    assert.equal(router.snapshot().jump, false);

    windowStub.dispatch('keydown', { code: 'Space', repeat: false });
    router.advance(0.2);
    assert.equal(router.snapshot().jump, true, 'holding jump remains active after the tap buffer expires');
    assert.equal(router.snapshot().jumpBuffered, false);
    windowStub.dispatch('keyup', { code: 'Space' });
  } finally {
    router.destroy();
    restoreDocument();
    restoreWindow();
  }
});

test('custom keyboard bindings remap movement and actions; sprint can switch from hold to toggle', () => {
  const previousSettings = get(settings);
  const actions = [];
  settings.update((value) => ({
    ...value,
    inputBindings: {
      ...value.inputBindings,
      keyboard: { ...value.inputBindings.keyboard, moveForward: 'KeyI', interact: 'KeyK' }
    },
    holdModes: { ...value.holdModes, sprint: 'toggle' }
  }));
  const environment = createInputEnvironment();

  try {
    environment.windowStub.dispatch('keydown', { code: 'KeyI', repeat: false });
    assert.equal(environment.router.snapshot().moveY, 1);
    environment.windowStub.dispatch('keyup', { code: 'KeyI' });
    assert.equal(environment.router.snapshot().moveY, 0);

    environment.windowStub.dispatch('keydown', { code: 'KeyK', repeat: false });
    assert.equal(environment.router.snapshot().interact, true);

    environment.windowStub.dispatch('keydown', { code: 'ShiftLeft', repeat: false });
    assert.equal(environment.router.snapshot().sprint, true, 'first press enables toggle mode');
    environment.windowStub.dispatch('keyup', { code: 'ShiftLeft' });
    assert.equal(environment.router.snapshot().sprint, true, 'toggle mode remains enabled after keyup');
    environment.windowStub.dispatch('keydown', { code: 'ShiftLeft', repeat: false });
    assert.equal(environment.router.snapshot().sprint, false, 'the next press disables toggle mode');
    assert.deepEqual(actions, []);
  } finally {
    environment.close();
    settings.set(previousSettings);
  }
});

test('gamepad sticks, adjustable deadzone, and a remapped trigger drive the same input state', () => {
  const previousSettings = get(settings);
  const buttons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
  buttons[7] = { pressed: false, value: 0.9 };
  buttons[0] = { pressed: true, value: 1 };
  const gamepad = { connected: true, axes: [0.15, -0.8, 0.4, 0.2, 0, 0], buttons };
  settings.update((value) => ({
    ...value,
    gamepadDeadzone: 0.2,
    lookSensitivity: 0.005,
    inputBindings: {
      ...value.inputBindings,
      gamepad: {
        ...value.inputBindings.gamepad,
        axes: { moveX: 0, moveY: 1, lookX: 2, lookY: 3 },
        invert: { moveY: true, lookY: false },
        buttons: { ...value.inputBindings.gamepad.buttons, sprint: 7, jump: 0 }
      }
    }
  }));
  const environment = createInputEnvironment({ getGamepads: () => [gamepad] });

  try {
    let snapshot = environment.router.snapshot();
    assert.equal(snapshot.moveX, 0, 'stick drift smaller than the selected deadzone is ignored');
    assert.ok(Math.abs(snapshot.moveY - 0.75) < 1e-9, 'vertical movement follows the remapped inverted stick axis');
    assert.equal(snapshot.sprint, true, 'right-trigger analog value passes the configured digital threshold');
    assert.equal(snapshot.jump, true);
    assert.ok(snapshot.lookX > 0, 'the remapped right-stick axis controls look');

    gamepad.axes[0] = 0.6;
    buttons[7] = { pressed: false, value: 0 };
    snapshot = environment.router.snapshot();
    assert.ok(Math.abs(snapshot.moveX - 0.5) < 1e-9);
    assert.equal(snapshot.sprint, false, 'trigger release clears a hold action');
  } finally {
    environment.close();
    settings.set(previousSettings);
  }
});
