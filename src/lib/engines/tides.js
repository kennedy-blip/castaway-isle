const TAU = Math.PI * 2;

export function tideHeight(hours, phases = {}) {
  const t = hours;
  const m2 = 0.56 * Math.cos(TAU * t / 12.42 + (phases.m2 || 0.42));
  const s2 = 0.19 * Math.cos(TAU * t / 12.0 + (phases.s2 || -0.15));
  return m2 + s2;
}

export function tideRate(hours, phases = {}) {
  const m2 = 0.56 * (-TAU / 12.42) * Math.sin(TAU * hours / 12.42 + (phases.m2 || 0.42));
  const s2 = 0.19 * (-TAU / 12.0) * Math.sin(TAU * hours / 12.0 + (phases.s2 || -0.15));
  return m2 + s2;
}

export function tideState(hours) {
  const height = tideHeight(hours);
  const rising = tideRate(hours) > 0;
  return { height, rising, label: height > 0.35 ? 'High tide' : height < -0.35 ? 'Low tide' : rising ? 'Flooding tide' : 'Ebbing tide' };
}
