import { get, writable } from 'svelte/store';
import { sensorState } from './sensors.js';

export const inputState = writable({
  moveX: 0,
  moveY: 0,
  lookX: 0,
  lookY: 0,
  sprint: false,
  crouch: false,
  jump: false,
  interact: false,
  use: false,
  drop: false,
  hotbar: 0,
  journal: false,
  firstPerson: false,
  pointerLocked: false
});

export function createInputRouter(canvas, onAction = () => {}) {
  const keys = new Set();
  const state = {
    moveX: 0, moveY: 0, lookX: 0, lookY: 0,
    sprint: false, crouch: false, jump: false, interact: false,
    use: false, drop: false, hotbar: 0, journal: false, firstPerson: false,
    pointerLocked: false, lookSensitivity: 0.0028
  };
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let touchStick = null;
  let lastPublish = 0;
  const emptyPadInput = () => ({ x: 0, y: 0, lookX: 0, lookY: 0, sprint: false, jump: false, interact: false, use: false });
  let padInput = emptyPadInput();
  let previousPadButtons = [];
  let lastTilt = null;

  const axis = (value = 0) => {
    const magnitude = Math.abs(value);
    if (magnitude <= 0.16) return 0;
    return Math.sign(value) * Math.min(1, (magnitude - 0.16) / 0.84);
  };

  const readGamepad = () => {
    if (!navigator.getGamepads) { padInput = emptyPadInput(); return; }
    const gamepad = Array.from(navigator.getGamepads() || []).find((item) => item?.connected);
    if (!gamepad) {
      padInput = emptyPadInput();
      previousPadButtons = [];
      return;
    }
    const buttons = gamepad.buttons.map((button) => Boolean(button?.pressed || button?.value > 0.55));
    const pressed = (index) => Boolean(buttons[index]);
    const rising = (index) => pressed(index) && !previousPadButtons[index];
    padInput = {
      x: axis(gamepad.axes[0]), y: -axis(gamepad.axes[1]),
      lookX: axis(gamepad.axes[2]), lookY: axis(gamepad.axes[3]),
      jump: pressed(0), sprint: pressed(1) || pressed(10), interact: pressed(2), use: pressed(3)
    };
    if (rising(2)) onAction('interact');
    if (rising(3)) onAction('use');
    if (rising(9)) onAction('journal');
    if (rising(8)) onAction('escape');
    previousPadButtons = buttons;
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
    const keyboardX = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
    const keyboardY = Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown'));
    state.moveX = touchStick ? touchStick.x : Math.abs(padInput.x) > 0.04 ? padInput.x : keyboardX;
    state.moveY = touchStick ? touchStick.y : Math.abs(padInput.y) > 0.04 ? padInput.y : keyboardY;
    state.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight') || padInput.sprint;
    state.crouch = keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('KeyC');
    state.jump = keys.has('Space') || padInput.jump;
    state.interact = keys.has('KeyE') || padInput.interact;
    state.use = keys.has('KeyF') || padInput.use;
    state.drop = keys.has('KeyQ');
    state.pointerLocked = document.pointerLockElement === canvas;
    const now = performance.now();
    if (now - lastPublish > 32) {
      lastPublish = now;
      inputState.set({ ...state });
    }
  };
  const onKeyDown = (event) => {
    if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
    keys.add(event.code);
    if (/^Digit[1-5]$/.test(event.code)) state.hotbar = Number(event.code.slice(-1)) - 1;
    if (event.code === 'Tab') { event.preventDefault(); state.journal = true; onAction('journal'); }
    if (event.code === 'KeyV' && !event.repeat) { state.firstPerson = !state.firstPerson; onAction('camera', state.firstPerson); }
    if (event.code === 'KeyE' && !event.repeat) onAction('interact');
    if (event.code === 'KeyF' && !event.repeat) onAction('use');
    if (event.code === 'Escape') onAction('escape');
    publish();
  };
  const clearHeldInput = () => {
    keys.clear();
    touchStick = null;
    padInput = emptyPadInput();
    previousPadButtons = [];
    state.moveX = 0;
    state.moveY = 0;
    state.sprint = false;
    state.crouch = false;
    state.jump = false;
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
    if (event.code === 'Tab') state.journal = false;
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
    touchStick = x === 0 && y === 0 ? null : { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)) };
    publish();
  };
  const setLookDelta = (x, y) => {
    state.lookX += x * state.lookSensitivity * 1.2;
    state.lookY += y * state.lookSensitivity * 1.2;
    publish();
  };
  const setAction = (action, value = true) => {
    state[action] = value;
    publish();
  };
  const consumeLook = () => {
    const delta = { x: state.lookX, y: state.lookY };
    state.lookX = 0;
    state.lookY = 0;
    return delta;
  };
  const snapshot = () => {
    readGamepad();
    updateGyro();
    publish();
    state.lookX += padInput.lookX * 0.024;
    state.lookY += padInput.lookY * 0.024;
    return { ...state };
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
  };
  return { snapshot, consumeLook, setTouchStick, setLookDelta, setAction, destroy };
}
