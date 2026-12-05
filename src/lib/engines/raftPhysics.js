import { sampleBuoyancyCloud, GRAVITY, RAFT_HULL_POINTS } from './buoyancy.js';
import { sampleOceanSurface, oceanDepthAt } from './oceanSurface.js';
import { sailForce } from './sailAerodynamics.js';

export function createRaftState({ x = 0, y = 0, z = 0, yaw = 0, mass = 155 } = {}) {
  return { x, y, z, yaw, mass, effectiveMass: mass + 0.5 * 1025 * 1.25, vx: 0, vy: 0, vz: 0, pitch: 0, pitchRate: 0, roll: 0, rollRate: 0, yawRate: 0, speed: 0, sailTrim: 0.5, rudder: 0, hull: 100, seaworthy: false, damage: 0, aboard: false };
}

export function stepRaft(state, dt, { time = 0, wind = { x: 2, z: 0 }, weather = 'clear', current = { x: 0, z: 0 }, seaLevel = 0, sailArea = 0, trim = state.sailTrim, rudder = state.rudder } = {}) {
  const delta = Math.min(1 / 30, Math.max(0, dt));
  const substeps = Math.max(1, Math.ceil(delta * 120));
  const step = delta / substeps;
  let raft = { ...state, sailTrim: trim, rudder };
  for (let i = 0; i < substeps; i += 1) {
    const cloud = sampleBuoyancyCloud(raft, time + i * step, { weather, seaLevel });
    const weight = raft.effectiveMass * GRAVITY;
    const buoyancyAcceleration = (cloud.totalForce - weight) / raft.effectiveMass;
    raft.vy = (raft.vy + buoyancyAcceleration * step) * Math.max(0, 1 - step * 1.6);
    raft.y += raft.vy * step;
    const normalizedX = cloud.samples.reduce((sum, point, index) => sum + point.force * RAFT_HULL_POINTS[index].x, 0) / Math.max(1, cloud.totalForce);
    const normalizedZ = cloud.samples.reduce((sum, point, index) => sum + point.force * RAFT_HULL_POINTS[index].z, 0) / Math.max(1, cloud.totalForce);
    raft.pitchRate += (-normalizedZ * 0.08 - raft.pitch * 0.7) * step;
    raft.rollRate += (normalizedX * 0.08 - raft.roll * 0.7) * step;
    raft.pitch = Math.max(-0.35, Math.min(0.35, raft.pitch + raft.pitchRate * step));
    raft.roll = Math.max(-0.35, Math.min(0.35, raft.roll + raft.rollRate * step));
    const depth = oceanDepthAt(raft.x, raft.z);
    if (depth < 1.25 && Math.hypot(raft.vx, raft.vz) > 2.4) {
      raft.damage = Math.min(100, raft.damage + (Math.hypot(raft.vx, raft.vz) - 2.4) * step * 1.7);
      raft.hull = Math.max(0, 100 - raft.damage);
    }
    const sail = sailForce({
      wind, boatVelocity: { x: raft.vx, z: raft.vz }, heading: raft.yaw,
      sailArea, trim: raft.sailTrim, rudder: raft.rudder
    });
    raft.vx += (sail.force.x / raft.effectiveMass + current.x - raft.vx * 0.075) * step;
    raft.vz += (sail.force.z / raft.effectiveMass + current.z - raft.vz * 0.075) * step;
    raft.yawRate += (sail.yawTorque / (raft.effectiveMass * 3.4) - raft.yawRate * 0.65) * step;
    raft.yaw += raft.yawRate * step;
    raft.x += raft.vx * step;
    raft.z += raft.vz * step;
  }
  const surface = sampleOceanSurface(raft.x, raft.z, time, { weather, seaLevel });
  raft.speed = Math.hypot(raft.vx, raft.vz);
  return { ...raft, surfaceHeight: surface.height };
}
