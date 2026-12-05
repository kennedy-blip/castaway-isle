export function createFellingState(length = 8, mass = 52) {
  return { length, mass, angle: 0.015, angularVelocity: 0, damage: 0, fallen: false, direction: 0 };
}

export function damageTree(state, amount = 0.14, direction = 0) {
  return { ...state, damage: Math.min(1, state.damage + amount), direction };
}

export function stepTreeFall(state, dt) {
  if (state.fallen || state.damage < 1) return state;
  const angularAcceleration = (9.81 / Math.max(1, state.length)) * Math.sin(state.angle);
  const angularVelocity = state.angularVelocity + angularAcceleration * dt;
  const angle = Math.min(Math.PI / 2, state.angle + angularVelocity * dt);
  return { ...state, angularVelocity, angle, fallen: angle >= Math.PI / 2 };
}
