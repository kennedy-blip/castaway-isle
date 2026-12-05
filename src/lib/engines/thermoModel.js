export function updateBodyTemperature(bodyTemp, { airTemp = 27, wind = 2, wet = false, metabolicWatts = 90, fireHeat = 0, shelterHeat = 0, dt = 1 } = {}) {
  const area = 1.8;
  const thermalCapacity = 245000;
  const h = 7.5 + Math.sqrt(Math.max(0, wind)) * 2.1 + (wet ? 9 : 0);
  const convection = h * area * (bodyTemp - airTemp);
  const evaporation = wet ? 62 : 17;
  const energy = metabolicWatts - convection - evaporation + fireHeat + shelterHeat;
  return Math.max(31, Math.min(40.5, bodyTemp + (energy * dt) / thermalCapacity));
}

export function hypothermiaRisk(bodyTemp) { return Math.max(0, Math.min(1, (35.5 - bodyTemp) / 4.5)); }
export function heatStressRisk(bodyTemp) { return Math.max(0, Math.min(1, (bodyTemp - 37.4) / 2.3)); }
