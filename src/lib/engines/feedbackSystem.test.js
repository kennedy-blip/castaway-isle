import test from 'node:test';
import assert from 'node:assert/strict';
import { createFeedbackSystem, FEEDBACK_EVENT_TIERS, feedbackTierForEvent } from './feedbackSystem.js';

test('discrete world events map to feedback tiers without changing the event outcome', () => {
  assert.equal(feedbackTierForEvent('pickup'), 'small');
  assert.equal(feedbackTierForEvent('craft'), 'medium');
  assert.equal(feedbackTierForEvent('discovery'), 'large');
  assert.equal(feedbackTierForEvent('landing'), 'medium');
  assert.ok(Object.isFrozen(FEEDBACK_EVENT_TIERS));

  const feedback = createFeedbackSystem();
  const pickup = feedback.dispatch('pickup');
  assert.equal(pickup.type, 'pickup');
  assert.equal(pickup.tier, 'small');
  assert.equal(pickup.hitStopSeconds, 0);
  assert.ok(pickup.particleCount > 0);
  assert.throws(() => feedback.dispatch('mystery'), /Unknown feedback event/);
});

test('overlapping hit-stops extend the real-time deadline without blocking the feedback clock', () => {
  const feedback = createFeedbackSystem();
  feedback.dispatch('craft');
  assert.equal(feedback.sample().timeScale, 0, 'a triggered stop is visible immediately to the next loop boundary');
  feedback.advance(0.01);
  assert.equal(feedback.sample().timeScale, 0);

  feedback.advance(0.035);
  feedback.dispatch('landing');
  feedback.dispatch('pickup');
  feedback.advance(0.03);
  assert.equal(feedback.sample().timeScale, 0, 'a later stop extends the earlier one');
  feedback.advance(0.03);
  assert.equal(feedback.sample().timeScale, 1, 'simulation resumes at the longest deadline');
  assert.ok(feedback.sample().elapsed >= 0.1, 'real time continues through the pause');
});

test('a frame crossing a stop deadline contributes only its unpaused real-time remainder', () => {
  const feedback = createFeedbackSystem();
  feedback.advance(0.02);
  feedback.dispatch('craft');
  const frame = feedback.advance(0.1);
  assert.equal(feedback.sample().timeScale, 1);
  assert.ok(Math.abs(frame.unpausedDelta - 0.05) < 1e-12);
  assert.ok(Math.abs(frame.frameScale - 0.5) < 1e-12);
});

test('trauma shake is deterministic, decays in real time, and stays clamped', () => {
  const first = createFeedbackSystem({ traumaDecay: 2.7, maxScreenFraction: 0.02 });
  const second = createFeedbackSystem({ traumaDecay: 2.7, maxScreenFraction: 0.02 });
  first.dispatch('discovery', { intensity: 1.6 });
  second.dispatch('discovery', { intensity: 1.6 });
  const initial = first.sample();
  assert.equal(initial.trauma, 1, 'trauma clamps at its maximum');
  assert.equal(initial.screenFraction, 0.02);
  assert.deepEqual(initial, second.sample(), 'identical events and real-time deltas produce identical shake');

  first.advance(0.2);
  second.advance(0.2);
  assert.deepEqual(first.sample(), second.sample());
  assert.ok(first.sample().trauma < initial.trauma);
  assert.ok(first.sample().trauma >= 0);
  assert.ok(first.sample().screenFraction <= 0.02);
  assert.ok(Math.abs(first.sample().shakeX) <= 1);
  assert.ok(Math.abs(first.sample().shakeY) <= 1);
  assert.ok(Math.abs(first.sample().shakeRoll) <= 1);

  first.advance(2);
  assert.equal(first.sample().trauma, 0);
  assert.equal(first.sample().screenFraction, 0);
});

test('reduced-motion options can suppress shake and hit-stop independently of event routing', () => {
  const feedback = createFeedbackSystem();
  const cue = feedback.dispatch('landing', { shake: false, hitStop: false, particles: false });
  assert.equal(cue.hitStopSeconds, 0);
  assert.equal(cue.particleCount, 0);
  assert.equal(feedback.sample().trauma, 0);
  assert.equal(feedback.sample().timeScale, 1);
});
