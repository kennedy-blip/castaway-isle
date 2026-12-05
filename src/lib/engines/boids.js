export function updateBoid(boid, neighbors, { separationRadius = 2.4, maxSpeed = 2.6, maxForce = 0.9 } = {}) {
  let sepX = 0, sepZ = 0, aliX = 0, aliZ = 0, cohX = 0, cohZ = 0, count = 0, separateCount = 0;
  for (const other of neighbors) {
    if (other === boid) continue;
    const dx = boid.x - other.x;
    const dz = boid.z - other.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 0.001) continue;
    if (distance < separationRadius) { sepX += dx / distance; sepZ += dz / distance; separateCount += 1; }
    aliX += other.vx; aliZ += other.vz;
    cohX += other.x; cohZ += other.z;
    count += 1;
  }
  let desiredX = 0, desiredZ = 0;
  if (separateCount) { sepX /= separateCount; sepZ /= separateCount; const length = Math.hypot(sepX, sepZ) || 1; desiredX += sepX / length * maxSpeed * 1.6; desiredZ += sepZ / length * maxSpeed * 1.6; }
  if (count) {
    const align = Math.hypot(aliX / count, aliZ / count) || 1;
    desiredX += aliX / count / align * maxSpeed * 0.75;
    desiredZ += aliZ / count / align * maxSpeed * 0.75;
    const cx = cohX / count - boid.x, cz = cohZ / count - boid.z;
    const cohesion = Math.hypot(cx, cz) || 1;
    desiredX += cx / cohesion * maxSpeed * 0.45;
    desiredZ += cz / cohesion * maxSpeed * 0.45;
  }
  const forceX = Math.max(-maxForce, Math.min(maxForce, desiredX - boid.vx));
  const forceZ = Math.max(-maxForce, Math.min(maxForce, desiredZ - boid.vz));
  const vx = boid.vx + forceX;
  const vz = boid.vz + forceZ;
  const speed = Math.hypot(vx, vz) || 1;
  return { ...boid, vx: vx / speed * Math.min(speed, maxSpeed), vz: vz / speed * Math.min(speed, maxSpeed) };
}
