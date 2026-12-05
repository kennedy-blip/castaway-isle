import { sampleOceanSurface } from './oceanSurface.js';

export const WATER_DENSITY = 1025;
export const GRAVITY = 9.81;
export const RAFT_HULL_POINTS = Object.freeze(Array.from({ length: 16 }, (_, index) => {
  const row = Math.floor(index / 4);
  const column = index % 4;
  return { x: -2.7 + column * 1.8, z: -3.2 + row * 2.1, y: -0.18, area: 0.85 };
}));

export function buoyancyAtPoint(point, raft, time, options = {}) {
  const cos = Math.cos(raft.yaw || 0);
  const sin = Math.sin(raft.yaw || 0);
  const x = raft.x + point.x * cos - point.z * sin;
  const z = raft.z + point.x * sin + point.z * cos;
  const surface = sampleOceanSurface(x, z, time, { weather: options.weather, seaLevel: options.seaLevel });
  const pointY = raft.y + point.y;
  const submerged = Math.max(0, Math.min(0.9, surface.height - pointY));
  return { x, z, surface, submerged, force: WATER_DENSITY * GRAVITY * point.area * submerged };
}

export function sampleBuoyancyCloud(raft, time, options = {}) {
  const samples = RAFT_HULL_POINTS.map((point) => buoyancyAtPoint(point, raft, time, options));
  return { samples, totalForce: samples.reduce((sum, sample) => sum + sample.force, 0) };
}
