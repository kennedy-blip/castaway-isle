import { writable } from 'svelte/store';

export const sensorState = writable({
  gyro: { active: false, beta: 0, gamma: 0, sampledAt: 0 },
  breath: { active: false, level: 0, event: 0 },
  lastPermissionChange: null
});
