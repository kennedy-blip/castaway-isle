export const FIXED_STEP = 1 / 60;

export function createFixedLoop({ update, render, onStats = () => {}, maxSteps = 5 }) {
  let raf = 0;
  let last = 0;
  let accumulator = 0;
  let running = false;
  let frames = 0;
  let statElapsed = 0;
  let lastFrameTime = 0;
  const frame = (timestamp) => {
    if (!running) return;
    const now = timestamp / 1000;
    const frameDelta = Math.min(0.1, Math.max(0, now - (last || now)));
    last = now;
    accumulator += frameDelta;
    let steps = 0;
    while (accumulator >= FIXED_STEP && steps < maxSteps) {
      update(FIXED_STEP);
      accumulator -= FIXED_STEP;
      steps += 1;
    }
    if (steps === maxSteps && accumulator > FIXED_STEP) accumulator = 0;
    const before = performance.now();
    render(accumulator / FIXED_STEP, frameDelta);
    lastFrameTime = performance.now() - before;
    frames += 1;
    statElapsed += frameDelta;
    if (statElapsed >= 1) {
      onStats({ fps: frames / statElapsed, frameTime: lastFrameTime });
      frames = 0;
      statElapsed = 0;
    }
    raf = requestAnimationFrame(frame);
  };
  return {
    start() { if (running) return; running = true; last = 0; raf = requestAnimationFrame(frame); },
    stop() { running = false; cancelAnimationFrame(raf); },
    get running() { return running; }
  };
}
