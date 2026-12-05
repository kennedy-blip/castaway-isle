import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARG_HIDDEN_MESSAGE,
  ARG_SAMPLE_RATE,
  ARG_TONES_HZ,
  MYSTERY_CLUES,
  MYSTERY_FACTS,
  addMysteryConnection,
  attachMysteryScreenshot,
  checkArgAnswer,
  commitMysteryConclusion,
  computeSpectrogram,
  createArgSignal,
  detachMysteryScreenshot,
  encodeArgBits,
  evaluateMysteryBatch,
  getEndingLayers,
  getVisibleMysteryContent,
  migrateMysteryProgress,
  normalizeMysteryJournal,
  revealMysteryClues,
  validateMysteryContent
} from './mystery.js';

test('mystery content is complete, typed, and independently corroborated', () => {
  const report = validateMysteryContent();
  assert.equal(report.valid, true, report.errors.join('\n'));
  assert.equal(report.factCount, 4);
  assert.ok(report.clueCount >= 15);

  for (const fact of MYSTERY_FACTS) {
    const evidence = MYSTERY_CLUES.filter((clue) => clue.factIds.includes(fact.id));
    assert.ok(new Set(evidence.map((clue) => clue.sourceId)).size >= 3, fact.id);
    assert.deepEqual(new Set(evidence.map((clue) => clue.kind)), new Set(['social', 'physical', 'systemic']), fact.id);
    if (fact.tier === 1) assert.ok(evidence.some((clue) => clue.tier === 1), fact.id);
  }
});

test('build validator rejects duplicated evidence sources and missing tier-one clues', () => {
  const repeatedSources = MYSTERY_CLUES.map((clue) => clue.factIds.includes('beacon-warning')
    ? { ...clue, sourceId: 'one-source-only' }
    : clue);
  const repeatedReport = validateMysteryContent({ clues: repeatedSources });
  assert.equal(repeatedReport.valid, false);
  assert.ok(repeatedReport.errors.some((error) => error.includes('beacon-warning') && error.includes('independent clue sources')));

  const missingSystemic = MYSTERY_CLUES.filter((clue) => !(clue.factIds.includes('beacon-warning') && clue.kind === 'systemic'));
  const kindReport = validateMysteryContent({ clues: missingSystemic });
  assert.ok(kindReport.errors.some((error) => error.includes('Fact “beacon-warning” is missing a systemic clue')));

  const tierTwoOnly = MYSTERY_CLUES.map((clue) => clue.factIds.includes('beacon-warning') ? { ...clue, tier: 2 } : clue);
  const tierReport = validateMysteryContent({ clues: tierTwoOnly });
  assert.ok(tierReport.errors.some((error) => error.includes('Tier-1 fact “beacon-warning” has no tier-1 clue')));

  const badTrigger = MYSTERY_CLUES.map((clue) => clue.id === 'arg-decoded' ? { ...clue, trigger: { type: 'arg', id: 'not-a-real-arg' } } : clue);
  assert.ok(validateMysteryContent({ clues: badTrigger }).errors.some((error) => error.includes('unknown ARG trigger')));
});

test('landmark and settler triggers add clue-web evidence without erasing legacy journal data', () => {
  let journal = normalizeMysteryJournal({ notes: 'Keep this note', entries: [{ day: 2, text: 'Old event' }], screenshots: [{ landmark: 'reef' }] });
  journal = revealMysteryClues(journal, { type: 'landmark', id: 'radio' });
  journal = revealMysteryClues(journal, { type: 'settler', id: 'nuru-rainwood' });

  assert.equal(journal.notes, 'Keep this note');
  assert.equal(journal.entries[0].text, 'Old event');
  assert.equal(journal.screenshots.length, 1);
  assert.ok(journal.clueIds.includes('radio-waveform'));
  assert.ok(journal.clueIds.includes('wreck-system-radio-log'));
  assert.ok(journal.clueIds.includes('wreck-social-nuru'));

  const visible = getVisibleMysteryContent(journal);
  assert.ok(visible.nodes.some((node) => node.type === 'place'));
  assert.ok(visible.nodes.some((node) => node.type === 'person'));
  assert.ok(visible.nodes.some((node) => node.type === 'event'));
  assert.ok(visible.nodes.some((node) => node.type === 'object'));
  assert.ok(visible.relationships.length >= 3);
});

test('legacy saves migrate already-discovered places and met settlers into clues', () => {
  const migrated = migrateMysteryProgress({
    discovered: ['lighthouse', 'radio'],
    metSettlers: ['kito-ashwake'],
    journal: { notes: 'Old field note', entries: [{ type: 'discovery' }], screenshots: [] }
  });
  assert.equal(migrated.journal.notes, 'Old field note');
  assert.ok(migrated.journal.clueIds.includes('signal-physical-lighthouse'));
  assert.ok(migrated.journal.clueIds.includes('radio-waveform'));
  assert.ok(migrated.journal.clueIds.includes('signal-social-kito'));
});

test('player-authored clue links require visible, distinct nodes and persist', () => {
  let journal = revealMysteryClues({}, { type: 'landmark', id: 'radio' });
  const link = addMysteryConnection(journal, { from: 'place:radio', to: 'event:first-distress', relation: 'supports' });
  assert.equal(link.ok, true);
  assert.equal(link.journal.connections.length, 1);
  assert.equal(addMysteryConnection(link.journal, { from: 'place:radio', to: 'event:first-distress', relation: 'supports' }).reason, 'duplicate-connection');
  assert.equal(addMysteryConnection(journal, { from: 'place:radio', to: 'place:radio', relation: 'supports' }).ok, false);
  assert.equal(addMysteryConnection(journal, { from: 'place:reef', to: 'event:first-distress', relation: 'supports' }).ok, false);
});

test('clue screenshots attach and detach without replacing existing journal capabilities', () => {
  let journal = revealMysteryClues({ notes: 'Existing note', entries: [{ type: 'discovery' }], screenshots: [{ id: 'shot-radio-1' }] }, { type: 'landmark', id: 'radio' });
  journal = attachMysteryScreenshot(journal, 'radio-waveform', 'shot-radio-1');
  assert.deepEqual(journal.attachments, [{ clueId: 'radio-waveform', screenshotId: 'shot-radio-1' }]);
  assert.deepEqual(attachMysteryScreenshot(journal, 'radio-waveform', 'shot-radio-1').attachments, journal.attachments);
  journal = detachMysteryScreenshot(journal, 'radio-waveform', 'shot-radio-1');
  assert.equal(journal.attachments.length, 0);
  assert.equal(journal.notes, 'Existing note');
  assert.equal(journal.entries.length, 1);
  assert.equal(journal.screenshots.length, 1);
});

test('deduction verdicts stay sealed until three distinct conclusions are committed', () => {
  let journal = normalizeMysteryJournal({});
  journal = commitMysteryConclusion(journal, 'beacon-warning', 'reef-warning');
  journal = commitMysteryConclusion(journal, 'shared-watch', 'shared-aid');
  const tooEarly = evaluateMysteryBatch(journal);
  assert.equal(tooEarly.eligible, false);
  assert.equal(tooEarly.results, null);
  const duplicateOnly = evaluateMysteryBatch({ conclusions: Array.from({ length: 3 }, () => ({ factId: 'beacon-warning', choiceId: 'reef-warning' })) });
  assert.equal(duplicateOnly.eligible, false);
  assert.equal(duplicateOnly.count, 1);
  assert.equal(duplicateOnly.results, null);

  journal = commitMysteryConclusion(journal, 'mwezi-loss', 'ordinary-wreck');
  assert.equal(journal.conclusions.length, 3);
  const checked = evaluateMysteryBatch(journal);
  assert.equal(checked.eligible, true);
  assert.equal(checked.correctCount, 2);
  assert.deepEqual(checked.results.map((item) => item.correct), [true, true, false]);

  const amended = commitMysteryConclusion({ ...journal, deductionResults: checked.results }, 'mwezi-loss', 'rescue-loss');
  assert.equal(amended.deductionResults.length, 0);
  assert.equal(evaluateMysteryBatch(amended).correctCount, 3);
});

test('escape endings retain rescue/voyage outcomes and add only batch-confirmed story layers', () => {
  const beforeCheck = getEndingLayers('signal', {});
  assert.equal(beforeCheck.length, 1);
  const journal = {
    conclusions: [],
    deductionResults: [
      { factId: 'beacon-warning', correct: true },
      { factId: 'mwezi-loss', correct: true }
    ]
  };
  const signal = getEndingLayers('signal', journal);
  const voyage = getEndingLayers('voyage', journal);
  assert.equal(signal[0].id, 'escape');
  assert.equal(voyage[0].id, 'escape');
  assert.match(signal[0].text, /search vessel|aircraft/i);
  assert.match(voyage[0].text, /raft/i);
  assert.ok(signal.some((layer) => layer.id === 'warning'));
  assert.ok(signal.some((layer) => layer.id === 'wreck' && /rescue launch/i.test(layer.text)));
  assert.equal(getEndingLayers('death', journal).length, 0);
  const archived = getEndingLayers(null, { ...journal, lastEnding: 'voyage' });
  assert.equal(archived[0].title, 'Harbor lights');
  assert.ok(archived.some((layer) => layer.id === 'wreck'));
});

test('glyph script and spectrogram encode the same deterministic hidden tide instruction', () => {
  assert.equal(checkArgAnswer('wait for the third tide!'), true);
  assert.equal(checkArgAnswer('wait for the second tide'), false);
  const bits = encodeArgBits(ARG_HIDDEN_MESSAGE);
  assert.equal(bits.length, ARG_HIDDEN_MESSAGE.length * 8);
  const signal = createArgSignal({ message: 'A' });
  assert.equal(signal.sampleRate, ARG_SAMPLE_RATE);
  assert.equal(signal.samples.length, 8 * Math.round(ARG_SAMPLE_RATE * signal.bitDuration));

  const spectrum = computeSpectrogram(signal.samples, signal.sampleRate);
  assert.ok(spectrum.frames.length > 0);
  const zeroBin = Math.round(ARG_TONES_HZ.zero / (signal.sampleRate / spectrum.frameSize));
  const oneBin = Math.round(ARG_TONES_HZ.one / (signal.sampleRate / spectrum.frameSize));
  for (let bitIndex = 0; bitIndex < 8; bitIndex += 1) {
    const centerSample = bitIndex * signal.samplesPerBit + signal.samplesPerBit / 2;
    const frameIndex = Math.round((centerSample - spectrum.frameSize / 2) / spectrum.hopSize);
    const frame = spectrum.frames[Math.max(0, Math.min(spectrum.frames.length - 1, frameIndex))];
    const expectedBit = encodeArgBits('A')[bitIndex];
    assert.ok(expectedBit === '1' ? frame[oneBin] > frame[zeroBin] : frame[zeroBin] > frame[oneBin], `spectrogram bit ${bitIndex}`);
  }
});
