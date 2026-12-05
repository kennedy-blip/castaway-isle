export const DEFAULT_KEY_BINDINGS = Object.freeze({
  moveForward: 'KeyW',
  moveBackward: 'KeyS',
  moveLeft: 'KeyA',
  moveRight: 'KeyD',
  sprint: 'ShiftLeft',
  crouch: 'ControlLeft',
  jump: 'Space',
  interact: 'KeyE',
  use: 'KeyF',
  drop: 'KeyQ',
  journal: 'Tab',
  firstPerson: 'KeyV',
  escape: 'Escape',
  hotbar1: 'Digit1',
  hotbar2: 'Digit2',
  hotbar3: 'Digit3',
  hotbar4: 'Digit4',
  hotbar5: 'Digit5'
});

export const DEFAULT_GAMEPAD_BINDINGS = Object.freeze({
  axes: Object.freeze({ moveX: 0, moveY: 1, lookX: 2, lookY: 3 }),
  invert: Object.freeze({ moveY: true, lookY: false }),
  buttons: Object.freeze({ jump: 0, sprint: 1, crouch: 10, interact: 2, use: 3, drop: 5, journal: 9, firstPerson: 4, escape: 8 })
});

export const GAMEPAD_AXIS_LABELS = Object.freeze([
  'Left stick horizontal',
  'Left stick vertical',
  'Right stick horizontal',
  'Right stick vertical',
  'Extra axis 5',
  'Extra axis 6'
]);

export const GAMEPAD_BUTTON_LABELS = Object.freeze([
  'A / Cross', 'B / Circle', 'X / Square', 'Y / Triangle',
  'Left bumper', 'Right bumper', 'Left trigger', 'Right trigger',
  'Back / Share', 'Start / Menu', 'Left stick press', 'Right stick press',
  'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right',
  ...Array.from({ length: 16 }, (_, index) => `Extra button ${index + 16}`)
]);

const KEY_ACTIONS = Object.keys(DEFAULT_KEY_BINDINGS);
const GAMEPAD_BUTTON_ACTIONS = Object.keys(DEFAULT_GAMEPAD_BINDINGS.buttons);
const GAMEPAD_AXIS_ACTIONS = Object.keys(DEFAULT_GAMEPAD_BINDINGS.axes);
const clampInteger = (value, minimum, maximum, fallback) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= minimum && parsed <= maximum ? parsed : fallback;
};

export function createDefaultInputBindings() {
  return {
    keyboard: { ...DEFAULT_KEY_BINDINGS },
    gamepad: {
      axes: { ...DEFAULT_GAMEPAD_BINDINGS.axes },
      invert: { ...DEFAULT_GAMEPAD_BINDINGS.invert },
      buttons: { ...DEFAULT_GAMEPAD_BINDINGS.buttons }
    }
  };
}

export function normalizeInputBindings(value = {}) {
  const input = value && typeof value === 'object' ? value : {};
  const keyboard = input.keyboard && typeof input.keyboard === 'object' ? input.keyboard : {};
  const gamepad = input.gamepad && typeof input.gamepad === 'object' ? input.gamepad : {};
  const axes = gamepad.axes && typeof gamepad.axes === 'object' ? gamepad.axes : {};
  const invert = gamepad.invert && typeof gamepad.invert === 'object' ? gamepad.invert : {};
  const buttons = gamepad.buttons && typeof gamepad.buttons === 'object' ? gamepad.buttons : {};

  return {
    keyboard: Object.fromEntries(KEY_ACTIONS.map((action) => {
      const binding = keyboard[action];
      const valid = typeof binding === 'string' && /^[A-Za-z][A-Za-z0-9]{0,31}$/.test(binding);
      return [action, valid ? binding : DEFAULT_KEY_BINDINGS[action]];
    })),
    gamepad: {
      axes: Object.fromEntries(GAMEPAD_AXIS_ACTIONS.map((action) => [
        action,
        clampInteger(axes[action], 0, 5, DEFAULT_GAMEPAD_BINDINGS.axes[action])
      ])),
      invert: Object.fromEntries(['moveY', 'lookY'].map((action) => [
        action,
        typeof invert[action] === 'boolean' ? invert[action] : DEFAULT_GAMEPAD_BINDINGS.invert[action]
      ])),
      buttons: Object.fromEntries(GAMEPAD_BUTTON_ACTIONS.map((action) => [
        action,
        clampInteger(buttons[action], -1, 31, DEFAULT_GAMEPAD_BINDINGS.buttons[action])
      ]))
    }
  };
}

export function formatKeyboardBinding(code = '') {
  const named = {
    Space: 'Space', Tab: 'Tab', Escape: 'Esc', ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift',
    ControlLeft: 'Left Ctrl', ControlRight: 'Right Ctrl', AltLeft: 'Left Alt', AltRight: 'Right Alt',
    ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→'
  };
  if (named[code]) return named[code];
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit[0-9]$/.test(code)) return code.slice(5);
  return code || 'Unbound';
}
