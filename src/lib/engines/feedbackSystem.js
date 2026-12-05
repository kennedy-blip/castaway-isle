const TAU = Math.PI * 2;
const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));

export const FEEDBACK_TIERS = Object.freeze({
  small: Object.freeze({ hitStop: 0, trauma: 0.16, particles: 3 }),
  medium: Object.freeze({ hitStop: 0.05, trauma: 0.42, particles: 10 }),
  large: Object.freeze({ hitStop: 0.12, trauma: 0.92, particles: 24 })
});

export const FEEDBACK_EVENT_TIERS = Object.freeze({
  pickup: 'small',
  use: 'small',
  meeting: 'small',
  craft: 'medium',
  build: 'medium',
  fire: 'medium',
  landing: 'medium',
  'raft-board': 'small',
  'raft-launch': 'large',
  discovery: 'large',
  rescue: 'large'
});

export function feedbackTierForEvent(eventType) {
  const tier = FEEDBACK_EVENT_TIERS[eventType];
  if (!tier) throw new RangeError(`Unknown feedback event: ${eventType}`);
  return tier;
}

export function createFeedbackSystem({ traumaDecay = 2.7, maxScreenFraction = 0.015 } = {}) {
  let elapsed = 0;
  let hitStopUntil = 0;
  let trauma = 0;
  let sequence = 0;
  let phase = 0;
  const decayRate = clamp(Number(traumaDecay) || 0, 0, 20);
  const shakeLimit = clamp(Number(maxScreenFraction) || 0, 0, 0.03);

  function trigger(tier, { intensity = 1, hitStop = true, shake = true, particles = true } = {}) {
    const profile = FEEDBACK_TIERS[tier];
    if (!profile) throw new RangeError(`Unknown feedback tier: ${tier}`);
    const strength = clamp(Number(intensity) || 0, 0, 2);
    const hitStopSeconds = hitStop && strength > 0 ? profile.hitStop * strength : 0;
    if (hitStopSeconds > 0) {
      // Keep the longest real-time deadline so overlapping stops can never shorten one another.
      hitStopUntil = Math.max(hitStopUntil, elapsed + hitStopSeconds);
    }
    if (shake && strength > 0) trauma = clamp(trauma + profile.trauma * strength, 0, 1);
    sequence += 1;
    // Irrational phase spacing avoids a repeating two-hit pattern without introducing randomness.
    phase = (sequence * 2.399963229728653) % TAU;
    return {
      id: sequence,
      tier,
      intensity: strength,
      hitStopSeconds,
      trauma,
      particleCount: particles ? Math.round(profile.particles * strength) : 0
    };
  }

  function dispatch(eventType, options = {}) {
    const tier = feedbackTierForEvent(eventType);
    return { ...trigger(tier, options), type: eventType };
  }

  function advance(realDelta) {
    const dt = Math.max(0, Number(realDelta) || 0);
    const frameStart = elapsed;
    elapsed += dt;
    trauma = clamp(trauma - dt * decayRate, 0, 1);
    const pausedTime = clamp(hitStopUntil - frameStart, 0, dt);
    const unpausedDelta = dt - pausedTime;
    const frameScale = dt > 0 ? unpausedDelta / dt : sample().timeScale;
    return { ...sample(), unpausedDelta, frameScale: clamp(frameScale, 0, 1) };
  }

  function sample() {
    const time = elapsed;
    const shakeX = clamp((Math.sin(time * 37 + phase) + Math.sin(time * 59 + phase * 1.71) * 0.38) / 1.38, -1, 1);
    const shakeY = clamp((Math.sin(time * 43 + phase * 0.73) + Math.sin(time * 67 + phase * 1.31) * 0.32) / 1.32, -1, 1);
    const shakeRoll = clamp((Math.sin(time * 29 + phase * 1.11) + Math.sin(time * 53 + phase * 0.47) * 0.24) / 1.24, -1, 1);
    return {
      elapsed,
      timeScale: elapsed < hitStopUntil ? 0 : 1,
      trauma,
      screenFraction: clamp(shakeLimit * trauma * trauma, 0, shakeLimit),
      shakeX,
      shakeY,
      shakeRoll
    };
  }

  function reset() {
    elapsed = 0;
    hitStopUntil = 0;
    trauma = 0;
    sequence = 0;
    phase = 0;
  }

  return { trigger, dispatch, advance, sample, reset };
}
