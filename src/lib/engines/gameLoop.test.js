import test from 'node:test';
import assert from 'node:assert/strict';
import { createFeedbackSystem } from './feedbackSystem.js';
import { createFixedLoop } from './gameLoop.js';

function replaceGlobal(name, value) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, name);
  Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  return () => {
    if (previous) Object.defineProperty(globalThis, name, previous);
    else delete globalThis[name];
  };
}

test('one-second renderer telemetry averages samples and preserves the frame-time peak', () => {
  const pending = new Map();
  const samples = [];
  let callbackId = 0;
  let performanceNow = 0;
  let renderIndex = 0;
  const restoreRaf = replaceGlobal('requestAnimationFrame', (callback) => {
    callbackId += 1;
    pending.set(callbackId, callback);
    return callbackId;
  });
  const restoreCancel = replaceGlobal('cancelAnimationFrame', (id) => pending.delete(id));
  const restorePerformance = replaceGlobal('performance', { now: () => performanceNow });
  const runFrame = (timestamp) => {
    const next = [...pending.entries()].at(-1);
    assert.ok(next);
    pending.delete(next[0]);
    next[1](timestamp);
  };
  try {
    const loop = createFixedLoop({
      update: () => {},
      render: () => { performanceNow += renderIndex++ % 2 ? 20 : 10; },
      onStats: (stats) => samples.push(stats)
    });
    loop.start();
    runFrame(0);
    for (let frame = 1; frame <= 61; frame += 1) runFrame(frame * (1000 / 60));
    assert.equal(samples.length, 1);
    assert.ok(samples[0].frameTime >= 14 && samples[0].frameTime <= 16);
    assert.equal(samples[0].frameTimePeak, 20);
    assert.ok(samples[0].sampleSeconds >= 1);
    loop.stop();
  } finally {
    restorePerformance();
    restoreCancel();
    restoreRaf();
  }
});

test('hit-stop keeps real-time polling and rendering active without catching up simulation', () => {
  const pending = new Map();
  let callbackId = 0;
  let fakeNow = 0;
  let updates = 0;
  let renders = 0;
  let realFrames = 0;
  let inputPolls = 0;
  let frameScale = 1;
  const feedback = createFeedbackSystem();
  const restoreRaf = replaceGlobal('requestAnimationFrame', (callback) => {
    callbackId += 1;
    pending.set(callbackId, callback);
    return callbackId;
  });
  const restoreCancel = replaceGlobal('cancelAnimationFrame', (id) => pending.delete(id));
  const restorePerformance = replaceGlobal('performance', { now: () => fakeNow });
  const runFrame = (timestamp) => {
    fakeNow = timestamp;
    const next = [...pending.entries()].at(-1);
    assert.ok(next, 'the loop schedules its next frame');
    pending.delete(next[0]);
    next[1](timestamp);
  };

  try {
    const loop = createFixedLoop({
      update: () => {
        updates += 1;
        if (updates === 1) feedback.dispatch('craft');
      },
      render: () => { renders += 1; },
      beforeFrame: (realDelta) => {
        realFrames += 1;
        inputPolls += 1;
        frameScale = feedback.advance(realDelta).frameScale;
      },
      getTimeScale: () => feedback.sample().timeScale,
      getFrameTimeScale: () => frameScale
    });
    loop.start();
    runFrame(0);
    runFrame(100);
    assert.equal(updates, 1, 'a stop started in the first update prevents same-frame catch-up steps');
    assert.equal(feedback.sample().timeScale, 0);

    runFrame(117);
    runFrame(134);
    assert.equal(updates, 1, 'simulation stays stopped');
    assert.equal(renders, 4, 'the world continues rendering while stopped');
    assert.equal(realFrames, 4, 'real-time input and feedback polling continue while stopped');
    assert.equal(inputPolls, 4);
    assert.equal(feedback.sample().timeScale, 0);

    runFrame(151);
    assert.equal(updates, 1, 'the frame fraction that was still stopped is not added to the simulation');
    runFrame(168);
    assert.equal(updates, 2, 'simulation resumes without replaying paused accumulator time');
    loop.stop();
  } finally {
    restorePerformance();
    restoreCancel();
    restoreRaf();
  }
});
