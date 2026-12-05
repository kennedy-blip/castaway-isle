import { get, writable } from 'svelte/store';
import { sensorState } from './sensors.js';
import { settings } from './settings.js';
import { JUMP_BUFFER_SECONDS } from '../engines/groundMotion.js';
import { normalizeInputBindings } from '../engines/inputBindings.js';

export const inputState = writable({
  moveX: 0,
  moveY: 0,
  lookX: 0,
  lookY: 0,
  sprint: false,
  crouch: false,
  jump: false,
  jumpBuffered: false,
  interact: false,
  use: false,
  drop: false,
  hotbar: 0,
  journal: false,
  firstPerson: false,
  pointerLocked: false
});

const HOLD_ACTIONS = ['sprint', 'crouch'];
const ALTERNATE_MOVEMENT_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const LOOK_SENSITIVITY_DEFAULT = 0.0028;
const GAMEPAD_LOOK_STEP_DEFAULT = 0.024;
const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));

export function createInputRouter(canvas, onAction = () => {}) {
  const keys = new Set();
  const state = {
    moveX: 0, moveY: 0, lookX: 0, lookY: 0,
    sprint: false, crouch: false, jump: false, jumpBuffered: false, interact: false,
    use: false, drop: false, hotbar: 0, journal: false, firstPerson: false,
    pointerLocked: false, lookSensitivity: LOOK_SENSITIVITY_DEFAULT
  };
  let preferences = get(settings);
  let bindings = normalizeInputBindings(preferences.inputBindings);
  let detachSettings = () => {};
  const unsubscribeSettings = settings.subscribe((value) => {
    preferences = value;
    bindings = normalizeInputBindings(value.inputBindings);
    state.lookSensitivity = clamp(Number(value.lookSensitivity) || LOOK_SENSITIVITY_DEFAULT, 0.001, 0.01);
  });
  detachSettings = unsubscribeSettings;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let touchStick = null;
  let lastPublish = 0;
  const emptyPadInput = () => ({ x: 0, y: 0, lookX: 0, lookY: 0, sprint: false, crouch: false, jump: false, interact: false, use: false, drop: false });
  let padInput = emptyPadInput();
  let previousPadButtons = [];
  let lastTilt = null;
  let jumpBufferRemaining = 0;
  const toggled = { sprint: false, crouch: false };
  const manualHoldActions = { sprint: false, crouch: false };

  const registerJumpPress = () => { jumpBufferRemaining = JUMP_BUFFER_SECONDS; };
  const actionKeyDown = (action) => Boolean(bindings.keyboard[action] && keys.has(bindings.keyboard[action]));
  const actionUsesToggle = (action) => preferences.holdModes?.[action] === 'toggle';
  const axis = (value = 0) => {
    const deadzone = clamp(Number(preferences.gamepadDeadzone) || 0, 0, 0.45);
    const magnitude = Math.abs(Number(value) || 0);
    if (magnitude <= deadzone) return 0;
    return Math.sign(value) * Math.min(1, (magnitude - deadzone) / (1 - deadzone));
  };
  const gamepadButtonPressed = (gamepad, action) => {
    const index = bindings.gamepad.buttons[action];
    if (!Number.isInteger(index) || index < 0) return false;
    const button = gamepad.buttons?.[index];
    return Boolean(button?.pressed || Number(button?.value) > 0.55);
  };
  const gamepadButtonRising = (action) => {
    const index = bindings.gamepad.buttons[action];
    return Number.isInteger(index) && index >= 0 && gamepadButtonPressedCurrent[index] && !previousPadButtons[index];
  };
  let gamepadButtonPressedCurrent = [];

  const readGamepad = () => {
    const gamepads = globalThis.navigator?.getGamepads?.();
    if (!gamepads) { padInput = emptyPadInput(); gamepadButtonPressedCurrent = []; return; }
    const gamepad = Array.from(gamepads).find((item) => item?.connected);
    if (!gamepad) {
      padInput = emptyPadInput();
      gamepadButtonPressedCurrent = [];
      previousPadButtons = [];
      return;
    }
    gamepadButtonPressedCurrent = gamepad.buttons.map((button) => Boolean(button?.pressed || Number(button?.value) > 0.55));
    const rising = (action) => gamepadButtonRising(action);
    const readAxis = (action) => {
      const index = bindings.gamepad.axes[action];
      const raw = axis(gamepad.axes?.[index]);
      return bindings.gamepad.invert[action] ? -raw : raw;
    };
    padInput = {
      x: readAxis('moveX'), y: readAxis('moveY'),
      lookX: readAxis('lookX'), lookY: readAxis('lookY'),
      sprint: gamepadButtonPressed(gamepad, 'sprint'),
      crouch: gamepadButtonPressed(gamepad, 'crouch'),
      jump: gamepadButtonPressed(gamepad, 'jump'),
      interact: gamepadButtonPressed(gamepad, 'interact'),
      use: gamepadButtonPressed(gamepad, 'use'),
      drop: gamepadButtonPressed(gamepad, 'drop')
    };
    if (rising('jump')) registerJumpPress();
    for (const action of HOLD_ACTIONS) {
      if (actionUsesToggle(action) && rising(action)) toggled[action] = !toggled[action];
    }
    if (rising('interact')) onAction('interact');
    if (rising('use')) onAction('use');
    if (rising('journal')) onAction('journal');
    if (rising('firstPerson')) {
      state.firstPerson = !state.firstPerson;
      onAction('camera', state.firstPerson);
    }
    if (rising('escape')) onAction('escape');
    previousPadButtons = gamepadButtonPressedCurrent;
  };

  const updateGyro = () => {
    const gyro = get(sensorState).gyro;
    if (!gyro?.active) { lastTilt = null; return; }
    if (lastTilt) {
      state.lookX += Math.max(-8, Math.min(8, gyro.gamma - lastTilt.gamma)) * state.lookSensitivity * 1.8;
      state.lookY += Math.max(-8, Math.min(8, gyro.beta - lastTilt.beta)) * state.lookSensitivity * 1.8;
    }
    lastTilt = { beta: gyro.beta, gamma: gyro.gamma };
  };

  const publish = () => {
    const movementKeyDown = (action, arrowKey) => actionKeyDown(action) || keys.has(arrowKey);
    const keyboardX = Number(movementKeyDown('moveRight', 'ArrowRight')) - Number(movementKeyDown('moveLeft', 'ArrowLeft'));
    const keyboardY = Number(movementKeyDown('moveForward', 'ArrowUp')) - Number(movementKeyDown('moveBackward', 'ArrowDown'));
    state.moveX = touchStick ? touchStick.x : Math.abs(padInput.x) > 0.04 ? padInput.x : keyboardX;
    state.moveY = touchStick ? touchStick.y : Math.abs(padInput.y) > 0.04 ? padInput.y : keyboardY;
    state.sprint = (actionUsesToggle('sprint') ? toggled.sprint : actionKeyDown('sprint') || padInput.sprint) || manualHoldActions.sprint;
    state.crouch = (actionUsesToggle('crouch') ? toggled.crouch : actionKeyDown('crouch') || padInput.crouch) || manualHoldActions.crouch;
    state.jump = actionKeyDown('jump') || padInput.jump || jumpBufferRemaining > 0;
    state.jumpBuffered = jumpBufferRemaining > 0;
    state.interact = actionKeyDown('interact') || padInput.interact;
    state.use = actionKeyDown('use') || padInput.use;
    state.drop = actionKeyDown('drop') || padInput.drop;
    state.journal = actionKeyDown('journal');
    state.pointerLocked = document.pointerLockElement === canvas;
    const now = performance.now();
    if (now - lastPublish > 32) {
      lastPublish = now;
      inputState.set({ ...state });
    }
  };
  const isTextEntry = () => ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(document.activeElement?.tagName)
    || Boolean(document.activeElement?.isContentEditable)
    || Boolean(document.activeElement?.closest?.('[role="dialog"]'));
  const isMappedKey = (code) => Object.values(bindings.keyboard).includes(code) || ALTERNATE_MOVEMENT_KEYS.has(code);
  const onKeyDown = (event) => {
    if (isTextEntry()) return;
    if (isMappedKey(event.code)) event.preventDefault();
    keys.add(event.code);
    for (const action of HOLD_ACTIONS) {
      if (bindings.keyboard[action] === event.code && actionUsesToggle(action) && !event.repeat) toggled[action] = !toggled[action];
    }
    for (let index = 0; index < 5; index += 1) {
      if (bindings.keyboard[`hotbar${index + 1}`] === event.code) state.hotbar = index;
    }
    if (bindings.keyboard.jump === event.code && !event.repeat) registerJumpPress();
    if (bindings.keyboard.journal === event.code) {
      state.journal = true;
      if (!event.repeat) onAction('journal');
    }
    if (bindings.keyboard.firstPerson === event.code && !event.repeat) {
      state.firstPerson = !state.firstPerson;
      onAction('camera', state.firstPerson);
    }
    if (bindings.keyboard.interact === event.code && !event.repeat) onAction('interact');
    if (bindings.keyboard.use === event.code && !event.repeat) onAction('use');
    if (bindings.keyboard.escape === event.code && !event.repeat) onAction('escape');
    publish();
  };
  const clearHeldInput = () => {
    keys.clear();
    touchStick = null;
    padInput = emptyPadInput();
    gamepadButtonPressedCurrent = [];
    previousPadButtons = [];
    toggled.sprint = false;
    toggled.crouch = false;
    manualHoldActions.sprint = false;
    manualHoldActions.crouch = false;
    jumpBufferRemaining = 0;
    state.moveX = 0;
    state.moveY = 0;
    state.sprint = false;
    state.crouch = false;
    state.jump = false;
    state.jumpBuffered = false;
    state.interact = false;
    state.use = false;
    state.drop = false;
    state.journal = false;
    state.lookX = 0;
    state.lookY = 0;
    if (document.pointerLockElement === canvas) document.exitPointerLock?.();
    state.pointerLocked = false;
    dragging = false;
    lastTilt = null;
    inputState.set({ ...state });
  };
  const onKeyUp = (event) => {
    keys.delete(event.code);
    if (bindings.keyboard.journal === event.code) state.journal = false;
    publish();
  };
  const onWindowBlur = () => clearHeldInput();
  const onVisibilityChange = () => {
    if (document.visibilityState === 'hidden') clearHeldInput();
  };
  const onMouseMove = (event) => {
    if (!state.pointerLocked && !dragging) return;
    const dx = state.pointerLocked ? event.movementX : event.clientX - lastX;
    const dy = state.pointerLocked ? event.movementY : event.clientY - lastY;
    if (!state.pointerLocked) { lastX = event.clientX; lastY = event.clientY; }
    state.lookX += dx * state.lookSensitivity;
    state.lookY += dy * state.lookSensitivity;
    publish();
  };
  const onPointerDown = (event) => {
    if (event.pointerType === 'touch') return;
    if (event.button !== 0) return;
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    if (canvas.requestPointerLock && !window.matchMedia('(pointer: coarse)').matches) {
      const lockRequest = canvas.requestPointerLock();
      lockRequest?.catch?.(() => {});
    }
  };
  const onPointerUp = () => { dragging = false; };
  const onPointerLockChange = () => publish();
  const onContext = (event) => event.preventDefault();

  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('blur', onWindowBlur);
  window.addEventListener('gamepadconnected', publish);
  window.addEventListener('gamepaddisconnected', publish);
  document.addEventListener('pointerlockchange', onPointerLockChange);
  document.addEventListener('visibilitychange', onVisibilityChange);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('contextmenu', onContext);

  const setTouchStick = (x, y) => {
    touchStick = x === 0 && y === 0 ? null : { x: clamp(x, -1, 1), y: clamp(y, -1, 1) };
    publish();
  };
  const setLookDelta = (x, y) => {
    state.lookX += x * state.lookSensitivity * 1.2;
    state.lookY += y * state.lookSensitivity * 1.2;
    publish();
  };
  const setAction = (action, value = true) => {
    const pressed = Boolean(value);
    if (action === 'sprint' || action === 'crouch') manualHoldActions[action] = pressed;
    if (action === 'jump') {
      if (pressed && !state.jump) registerJumpPress();
      if (!pressed) jumpBufferRemaining = 0;
    }
    state[action] = pressed;
    publish();
  };
  const consumeLook = () => {
    const delta = { x: state.lookX, y: state.lookY };
    state.lookX = 0;
    state.lookY = 0;
    return delta;
  };
  const poll = () => {
    readGamepad();
    updateGyro();
    publish();
    return { ...state };
  };
  const snapshot = () => {
    poll();
    const sensitivityScale = state.lookSensitivity / LOOK_SENSITIVITY_DEFAULT;
    state.lookX += padInput.lookX * GAMEPAD_LOOK_STEP_DEFAULT * sensitivityScale;
    state.lookY += padInput.lookY * GAMEPAD_LOOK_STEP_DEFAULT * sensitivityScale;
    return { ...state };
  };
  const advance = (dt) => {
    jumpBufferRemaining = Math.max(0, jumpBufferRemaining - Math.max(0, Number(dt) || 0));
    publish();
  };
  const consumeJumpBuffer = () => {
    const buffered = jumpBufferRemaining > 0;
    jumpBufferRemaining = 0;
    publish();
    return buffered;
  };
  const destroy = () => {
    clearHeldInput();
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('blur', onWindowBlur);
    window.removeEventListener('gamepadconnected', publish);
    window.removeEventListener('gamepaddisconnected', publish);
    document.removeEventListener('pointerlockchange', onPointerLockChange);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('contextmenu', onContext);
    detachSettings();
  };
  return { snapshot, poll, advance, consumeJumpBuffer, consumeLook, setTouchStick, setLookDelta, setAction, destroy };
}
