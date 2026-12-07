import { writable } from 'svelte/store';
import { DEFAULT_MYSTERY_JOURNAL } from '../engines/mystery.js';
import { createRetentionState } from '../engines/retention.js';
import { DEFAULT_COMPANION } from '../engines/companionAI.js';
import { HARBOR_PLAYER_START } from '../engines/harborFerry.js';

export const gameController = writable(null);
export const performanceState = writable({ fps: 0, frameTime: 0, frameTimePeak: 0, drawCalls: 0, triangles: 0, instancedMeshes: 0, batchedInstances: 0, availableResources: 0, visibleSettlers: 0, gpuGeometries: 0, gpuTextures: 0, gpuPrograms: 0, shadowCascades: 0, shadowMapSize: 0, postMsaaSamples: 0, bloomLevels: 0, heap: null, quality: 'balanced' });
export function setGameController(controller) { gameController.set(controller); }

const initialState = {
  day: 1,
  clock: 6.1,
  weather: 'clear',
  wildlifeAlert: false,
  preset: 'castaway',
  tide: 0.15,
  player: { ...HARBOR_PLAYER_START, y: 0, swimming: false, grounded: true, bodyTemp: 36.8, oxygen: 45 },
  vitals: { health: 100, food: 84, water: 91, energy: 88 },
  depletedResources: [],
  inventory: {
    stick: 0, stone: 0, fiber: 0, palmLeaf: 0, coconut: 0, clay: 0, flint: 0,
    bamboo: 0, shell: 0, driftwood: 0, resin: 0, fish: 0, cord: 0, rope: 0,
    tinder: 0, stoneAxe: 0, spear: 0, knife: 0, fishingRod: 0, fishTrap: 0,
    torch: 0, bowDrill: 0, fireKit: 0, waterPot: 0, clayPot: 0, tarp: 0,
    rainCollector: 0, leanToKit: 0, aframeKit: 0, platformKit: 0, wallKit: 0,
    doorKit: 0, dryingRackKit: 0, storageCrateKit: 0, raftFrameKit: 0,
    sailKit: 0, keelKit: 0, signalMirror: 0, signalBundle: 0, poultice: 0,
    bow: 0, lens: 0
  },
  durability: {},
  crafted: [],
  bonuses: { stamina: 0, signal: 0, mapReveal: 0 },
  fire: { lit: false, fuelKg: 0, greenFuelKg: 0, temperature: 20, smoke: 0, embers: 0, ignition: 'none', sheltered: false },
  built: [],
  raft: { built: false, launched: false, seaworthy: false, x: 0, y: 0, z: 0, speed: 0, distance: 0, heading: 0, sailTrim: 0.5, hull: 100, aboard: false },
  rowboat: { x: 4.2, y: 0, z: 241, speed: 0, heading: 0, distance: 7.3, aboard: false, moored: true },
  ferry: { status: 'docked', currentDockId: 'south-shoal-harbor', destinationName: 'Satellite-islet Landing', toDockId: 'satellite-islet-landing', currentDockName: 'South Shoal Harbor', secondsToDeparture: 8, secondsToArrival: null, passengersAboard: 0, ferrymen: 2, playerAboard: false, playerDestinationId: null },
  navigation: { track: { x: 0, z: 0, distance: 0, error: 0 }, starFix: null, course: null },
  signal: { active: false, mirrorAligned: false, lastWindow: -1, attempts: 0, flash: false, lastDetection: null },
  ecology: { fish: 180, crab: 86, boar: 28, bird: 72, shark: 8, plants: 0.75, day: 1 },
  discovered: [],
  metSettlers: [],
  companion: { ...DEFAULT_COMPANION },
  journal: { notes: '', entries: [], screenshots: [], ...DEFAULT_MYSTERY_JOURNAL },
  retention: createRetentionState(),
  goals: { fire: false, water: false, shelter: false, firstNight: false, landmarks: 0, signal: false, voyage: false },
  activeModule: null,
  activeAction: { label: 'Gather', icon: '✦', kind: 'gather', enabled: true },
  toast: null,
  gameReady: false,
  paused: false,
  ending: null,
  sceneTime: 0
};

function createGameStore() {
  const { subscribe, update, set } = writable(initialState);
  let toastTimer;
  return {
    subscribe,
    set,
    update,
    reset: () => set(structuredClone(initialState)),
    patch: (patch) => update((state) => ({ ...state, ...patch })),
    patchPlayer: (patch) => update((state) => ({ ...state, player: { ...state.player, ...patch } })),
    patchVitals: (patch) => update((state) => ({ ...state, vitals: { ...state.vitals, ...patch } })),
    notify: (message, kind = 'info') => {
      update((state) => ({ ...state, toast: { message, kind, id: Date.now() } }));
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => update((state) => ({ ...state, toast: null })), 2800);
    }
  };
}

export const gameState = createGameStore();
export const initialGameState = initialState;
