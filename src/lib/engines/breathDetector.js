export function createBreathDetector({ threshold = 0.035, minDuration = 300 } = {}) {
  let activeSince = null;
  let envelope = 0;
  return {
    process(samples, timestamp = performance.now()) {
      let energy = 0;
      for (const sample of samples) energy += sample * sample;
      const rms = Math.sqrt(energy / Math.max(1, samples.length));
      envelope += (rms - envelope) * 0.22;
      if (envelope >= threshold) {
        if (activeSince === null) activeSince = timestamp;
        return { active: timestamp - activeSince >= minDuration, envelope, duration: timestamp - activeSince };
      }
      activeSince = null;
      return { active: false, envelope, duration: 0 };
    },
    reset() { activeSince = null; envelope = 0; }
  };
}
