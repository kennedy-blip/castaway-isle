import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_KEY_BINDINGS,
  createDefaultInputBindings,
  formatKeyboardBinding,
  normalizeInputBindings
} from './inputBindings.js';

test('default remap profile covers the full keyboard and standard gamepad', () => {
  const bindings = createDefaultInputBindings();
  assert.deepEqual(bindings.keyboard, DEFAULT_KEY_BINDINGS);
  assert.deepEqual(bindings.gamepad.axes, { moveX: 0, moveY: 1, lookX: 2, lookY: 3 });
  assert.equal(bindings.gamepad.buttons.sprint, 1);
  assert.equal(bindings.gamepad.buttons.crouch, 10);
});

test('binding normalization retains valid custom sticks, buttons, and keys while repairing bad values', () => {
  const bindings = normalizeInputBindings({
    keyboard: { moveForward: 'KeyI', interact: 'KeyK', jump: 'bad value' },
    gamepad: {
      axes: { moveX: 4, moveY: 1, lookX: 5, lookY: 99 },
      invert: { moveY: false, lookY: true },
      buttons: { sprint: 7, jump: 0, interact: -1, use: 2, escape: 'nope' }
    }
  });
  assert.equal(bindings.keyboard.moveForward, 'KeyI');
  assert.equal(bindings.keyboard.interact, 'KeyK');
  assert.equal(bindings.keyboard.jump, DEFAULT_KEY_BINDINGS.jump);
  assert.deepEqual(bindings.gamepad.axes, { moveX: 4, moveY: 1, lookX: 5, lookY: 3 });
  assert.deepEqual(bindings.gamepad.invert, { moveY: false, lookY: true });
  assert.equal(bindings.gamepad.buttons.sprint, 7, 'right trigger is a remappable gamepad input');
  assert.equal(bindings.gamepad.buttons.interact, -1, 'actions may be unbound');
  assert.equal(bindings.gamepad.buttons.escape, 8);
});

test('keyboard labels are readable for letters, digits, modifiers, and navigation keys', () => {
  assert.equal(formatKeyboardBinding('KeyI'), 'I');
  assert.equal(formatKeyboardBinding('Digit5'), '5');
  assert.equal(formatKeyboardBinding('ShiftLeft'), 'Left Shift');
  assert.equal(formatKeyboardBinding('ArrowUp'), '↑');
  assert.equal(formatKeyboardBinding('Unrecognized'), 'Unrecognized');
  assert.equal(formatKeyboardBinding(''), 'Unbound');
});
