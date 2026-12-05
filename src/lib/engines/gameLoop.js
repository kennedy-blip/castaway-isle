export const FIXED_STEP = 1 / 60;

const normalizedTimeScale = (value) => {
  const scale = Number(value);
  return Number.isFinite(scale) ? Math.max(0, Math.min(1, scale)) : 1;
};

export function createFixedLoop({
  update,
  render,
  onStats = () => {},
  beforeFrame = () => {},
  getTimeScale = () => 1,
  getFrameTimeScale = () => 1,
  maxSteps = 5
}) {
  let raf = 0;
  let last = null;
  let accumulator = 0;
  let running = false;
  let frames = 0;
  let statElapsed = 0;
  let renderTimeTotal = 0;
  let renderTimePeak = 0;
  const frame = (timestamp) => {
    if (!running) return;
    const now = timestamp / 1000;
    const realDelta = Math.max(0, now - (last ?? now));
    const frameDelta = Math.min(0.1, realDelta);
    last = now;

    // Real-time systems (input polling, feedback decay) keep running while gameplay is stopped.
    beforeFrame(realDelta);
    const timeScale = normalizedTimeScale(getTimeScale());
    const frameTimeScale = normalizedTimeScale(getFrameTimeScale(realDelta));
    if (timeScale === 0) accumulator = 0;
    else accumulator += frameDelta * frameTimeScale;

    let steps = 0;
    while (accumulator >= FIXED_STEP && steps < maxSteps) {
      const stepScale = normalizedTimeScale(getTimeScale());
      if (stepScale === 0) {
        // Do not catch up simulation steps after a hit-stop ends.
        accumulator = 0;
        break;
      }
      update(FIXED_STEP);
      accumulator -= FIXED_STEP;
      steps += 1;
    }
    if (steps === maxSteps && accumulator > FIXED_STEP) accumulator = 0;
    const before = performance.now();
    render(accumulator / FIXED_STEP, frameDelta);
    const frameTime = performance.now() - before;
    renderTimeTotal += frameTime;
    renderTimePeak = Math.max(renderTimePeak, frameTime);
    frames += 1;
    statElapsed += frameDelta;
    if (statElapsed >= 1) {
      onStats({
        fps: frames / statElapsed,
        frameTime: renderTimeTotal / frames,
        frameTimePeak: renderTimePeak,
        sampleSeconds: statElapsed
      });
      frames = 0;
      statElapsed = 0;
      renderTimeTotal = 0;
      renderTimePeak = 0;
    }
    raf = requestAnimationFrame(frame);
  };
  return {
    start() { if (running) return; running = true; last = null; raf = requestAnimationFrame(frame); },
    stop() { running = false; cancelAnimationFrame(raf); },
    get running() { return running; }
  };
}
