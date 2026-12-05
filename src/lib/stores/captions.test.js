import test from 'node:test';
import assert from 'node:assert/strict';
import { get } from 'svelte/store';
import { captionState, clearCaptions, publishCaption } from './captions.js';
import { settings } from './settings.js';

test('caption events preserve mixed-case text, speaker labels, and the most recent two cues', () => {
  const previousSettings = get(settings);
  clearCaptions();
  settings.update((value) => ({ ...value, captionsEnabled: true }));
  try {
    const first = publishCaption({ text: 'The tide is turning.', speaker: 'Mara', kind: 'dialogue', duration: 5000 });
    publishCaption({ text: 'Birds call from the trees.', speaker: 'Environment', duration: 3600 });
    const third = publishCaption({ text: 'A gust rattles the wreckage.', speaker: 'Environment', duration: 4000 });
    assert.ok(first < third);
    assert.deepEqual(get(captionState).map((caption) => caption.text), [
      'Birds call from the trees.', 'A gust rattles the wreckage.'
    ]);
    assert.equal(get(captionState)[0].speaker, 'Environment');
    assert.equal(publishCaption({ text: '“Welcome, castaway.”', speaker: 'Sana', kind: 'dialogue' }) > third, true);
    assert.equal(get(captionState).at(-1).speaker, 'Sana');
    assert.equal(get(captionState).at(-1).kind, 'dialogue');
  } finally {
    clearCaptions();
    settings.set(previousSettings);
  }
});

test('captions do not populate when the user has turned them off', () => {
  const previousSettings = get(settings);
  clearCaptions();
  settings.update((value) => ({ ...value, captionsEnabled: false }));
  try {
    assert.equal(publishCaption({ text: 'Birds call nearby.' }), null);
    assert.deepEqual(get(captionState), []);
  } finally {
    settings.set(previousSettings);
    clearCaptions();
  }
});
