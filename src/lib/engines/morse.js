export const MORSE_SOS = Object.freeze([1, 1, 1, 3, 3, 3, 1, 1, 1]);

export function morseSequence(message = 'SOS') {
  const map = { S: '.-.'.replace('-', '.'), O: '---' };
  const units = [];
  const chars = message.toUpperCase().split('');
  for (let ci = 0; ci < chars.length; ci += 1) {
    const letter = chars[ci] === 'S' ? '...' : chars[ci] === 'O' ? '---' : map[chars[ci]];
    if (!letter) continue;
    for (let i = 0; i < letter.length; i += 1) {
      units.push({ on: true, units: letter[i] === '.' ? 1 : 3 });
      if (i < letter.length - 1) units.push({ on: false, units: 1 });
    }
    if (ci < chars.length - 1) units.push({ on: false, units: 3 });
  }
  return units;
}

export function morseDuration(message = 'SOS', unitMs = 200) { return morseSequence(message).reduce((sum, item) => sum + item.units * unitMs, 0); }
