import { get } from 'svelte/store';
import { gameState } from '../stores/game.js';
import { settings } from '../stores/settings.js';
import { RECIPES } from './recipes.js';

export const BUILD_COSTS = Object.freeze({
  leanTo: 'lean-to', aframe: 'aframe', platform: 'platform', wall: 'wall', door: 'door',
  dryingRack: 'drying-rack', storageCrate: 'storage-crate', rainCollector: 'rain-collector',
  raftFrame: 'raft-frame', raft: 'raft-frame'
});

export function snapBuildPosition(x, z, rotation = 0) {
  return { x: Math.round(x), z: Math.round(z), rotation: Math.round(rotation / (Math.PI / 12)) * (Math.PI / 12) };
}

export function validateBuildSite({ x, z, height = 1, waterLevel = 0, slope = 0, existing = [] } = {}) {
  if (height <= waterLevel + 0.45) return { valid: false, reason: 'Build on dry land above the swash line.' };
  if (slope > 0.65) return { valid: false, reason: 'The ground is too steep for a stable foundation.' };
  const blocked = existing.some((piece) => Math.hypot(piece.x - x, piece.z - z) < 1.2);
  if (blocked) return { valid: false, reason: 'Another structure is in the way.' };
  return { valid: true, reason: 'Stable ground' };
}

export function checkLoadPath(pieces) {
  const supported = new Set();
  const byId = new Map(pieces.map((piece) => [piece.id, piece]));
  const stack = pieces.filter((piece) => piece.support === true || piece.type === 'ground').map((piece) => piece.id);
  while (stack.length) {
    const id = stack.pop();
    if (supported.has(id)) continue;
    supported.add(id);
    const current = byId.get(id);
    for (const neighbor of current?.neighbors || []) if (!supported.has(neighbor)) stack.push(neighbor);
  }
  return pieces.map((piece) => ({ ...piece, supported: supported.has(piece.id), integrity: supported.has(piece.id) ? (piece.integrity ?? 1) : 0 }));
}

export function placeBuild(kind, position, { free = false } = {}) {
  const recipeId = BUILD_COSTS[kind] || kind;
  const recipe = RECIPES.find((entry) => entry.id === recipeId);
  if (!recipe) return { ok: false, reason: 'No blueprint exists for that structure.' };
  const state = get(gameState);
  const inventory = { ...state.inventory };
  const freeBuild = free || (get(settings).preset === 'calm');
  if (!freeBuild && (inventory[Object.keys(recipe.output)[0]] || 0) < 1) return { ok: false, reason: `Craft ${recipe.name} first.` };
  if (!freeBuild) inventory[Object.keys(recipe.output)[0]] -= 1;
  const snapped = snapBuildPosition(position.x, position.z, position.rotation || 0);
  const piece = { id: `build-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, type: kind, ...snapped, y: position.y || 0, integrity: 1, support: true, createdAt: Date.now() };
  gameState.update((current) => ({ ...current, inventory, built: [...current.built, piece] }));
  gameState.notify(`${recipe.name} placed`, 'success');
  return { ok: true, piece };
}
