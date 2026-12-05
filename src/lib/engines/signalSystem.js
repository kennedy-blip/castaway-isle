import { hash32 } from './noise.js';

export function signalCueScore({ fires = 0, greenFuelKg = 0, sosVisible = false, mirrorAligned = false, visibility = 1, weather = 'clear', signalBonus = 0 } = {}) {
  const weatherVisibility = weather === 'storm' ? 0.12 : weather === 'squall' ? 0.38 : weather === 'trade' ? 0.72 : 1;
  let cues = fires * 0.26 + Math.min(1.6, greenFuelKg * 0.28);
  if (sosVisible) cues += 0.62;
  if (mirrorAligned) cues += 1.25;
  return Math.max(0, cues * Math.max(0, Math.min(1, visibility)) * weatherVisibility + signalBonus);
}

export function detectionProbability(score) { return 1 - Math.exp(-Math.max(0, score)); }

export function attemptRescueDetection({ seed = 41, day = 1, hour = 12, cues = {}, signalBonus = 0 } = {}) {
  const scheduled = ((hash32(seed ^ (day * 0x9e3779b9) ^ Math.floor(hour * 2)) % 100) < 37);
  if (!scheduled) return { scheduled: false, detected: false, probability: 0, visitor: null };
  const visitor = hash32(seed + day * 131 + Math.floor(hour * 37)) % 2 === 0 ? 'passing ship' : 'search aircraft';
  const score = signalCueScore({ ...cues, signalBonus });
  const probability = detectionProbability(score);
  const roll = hash32(seed ^ (day * 7919) ^ Math.floor(hour * 113)) / 0x100000000;
  return { scheduled: true, detected: roll < probability, probability, visitor };
}

export function canSeeSOSLetters({ heightMeters = 3, distanceMeters = 5000, minArcMinutes = 1.6 } = {}) {
  const arcMinutes = (heightMeters / Math.max(1, distanceMeters)) * 3437.75;
  return { visible: arcMinutes >= minArcMinutes, arcMinutes };
}

export function mirrorAlignment(reflectedRay, lineOfSight, toleranceDegrees = 2) {
  const dot = Math.max(-1, Math.min(1, reflectedRay.x * lineOfSight.x + reflectedRay.y * lineOfSight.y + reflectedRay.z * lineOfSight.z));
  return Math.acos(dot) * 180 / Math.PI <= toleranceDegrees;
}
