export function fleeState(position, threat, { fleeRadius = 6, speed = 3.5 } = {}) {
  const dx = position.x - threat.x;
  const dz = position.z - threat.z;
  const distance = Math.hypot(dx, dz);
  if (distance >= fleeRadius || distance < 0.001) return { state: 'idle', velocity: { x: 0, z: 0 }, distance };
  const strength = 1 - distance / fleeRadius;
  return { state: 'flee', velocity: { x: dx / distance * speed * strength, z: dz / distance * speed * strength }, distance };
}

export function boarDecision({ distance, alertTime = 0, peaceful = false, health = 100 } = {}) {
  if (peaceful) return { state: 'wander', tell: false, damage: 0 };
  if (distance > 11) return { state: 'wander', tell: false, damage: 0 };
  if (distance > 4 || alertTime < 1.5) return { state: 'alert', tell: true, damage: 0 };
  return { state: 'charge', tell: true, damage: health < 25 ? 8 : 12 };
}

export function sharkPressure({ distance, blood = 0, thrashing = 0, peaceful = false } = {}) {
  if (peaceful) return { state: 'circling', aggression: 0.08 };
  const pressure = Math.max(0, Math.min(1, (blood * 0.55 + thrashing * 0.38 + (18 - distance) / 18 * 0.2)));
  return { state: distance > 8 ? 'circling' : 'stalking', aggression: pressure };
}
