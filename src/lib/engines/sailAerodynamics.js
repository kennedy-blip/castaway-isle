const AIR_DENSITY = 1.225;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function sailForce({ wind = { x: 0, z: 0 }, boatVelocity = { x: 0, z: 0 }, heading = 0, sailArea = 6, trim = 0.5, rudder = 0 } = {}) {
  const apparent = { x: wind.x - boatVelocity.x, z: wind.z - boatVelocity.z };
  const speed = Math.hypot(apparent.x, apparent.z);
  if (speed < 0.05 || sailArea <= 0) return { force: { x: 0, z: 0 }, yawTorque: 0, speed, angleOfAttack: 0, lift: 0, drag: 0 };
  const windAngle = Math.atan2(apparent.x, apparent.z);
  const sailAngle = heading + (trim - 0.5) * Math.PI * 0.9;
  let alpha = ((windAngle - sailAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  alpha = clamp(alpha, -Math.PI * 0.48, Math.PI * 0.48);
  const stalledAlpha = clamp(alpha, -Math.PI / 12, Math.PI / 12);
  const liftCoefficient = 2 * Math.PI * Math.sin(stalledAlpha) * Math.cos(stalledAlpha);
  const dragCoefficient = 0.12 + 0.95 * Math.sin(alpha) ** 2;
  const dynamicPressure = 0.5 * AIR_DENSITY * sailArea * speed * speed;
  const forward = { x: Math.sin(heading), z: Math.cos(heading) };
  const crosswind = { x: apparent.z, z: -apparent.x };
  const crossLength = Math.hypot(crosswind.x, crosswind.z) || 1;
  const forceX = forward.x * dynamicPressure * (Math.max(0, Math.cos(alpha)) * 0.62 - dragCoefficient) + crosswind.x / crossLength * dynamicPressure * liftCoefficient * 0.48;
  const forceZ = forward.z * dynamicPressure * (Math.max(0, Math.cos(alpha)) * 0.62 - dragCoefficient) + crosswind.z / crossLength * dynamicPressure * liftCoefficient * 0.48;
  const yawTorque = rudder * speed * speed * 3.8;
  return { force: { x: forceX, z: forceZ }, yawTorque, speed, angleOfAttack: alpha, lift: dynamicPressure * liftCoefficient, drag: dynamicPressure * dragCoefficient };
}
