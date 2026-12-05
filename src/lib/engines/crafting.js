import { get } from 'svelte/store';
import { gameState } from '../stores/game.js';
import { settings } from '../stores/settings.js';
import { RECIPES } from './recipes.js';

export function canCraft(recipe, inventory, free = false) {
  if (free) return true;
  return Object.entries(recipe.cost).every(([item, amount]) => (inventory[item] || 0) >= amount);
}

export function craftRecipe(recipeId, { free = false } = {}) {
  const recipe = RECIPES.find((entry) => entry.id === recipeId);
  if (!recipe) return { ok: false, reason: 'That blueprint is not available.' };
  const state = get(gameState);
  const calmFree = get(settings).preset === 'calm' && get(settings).fastCraft;
  const isFree = free || calmFree;
  if (!canCraft(recipe, state.inventory, isFree)) {
    const missing = Object.entries(recipe.cost).filter(([item, amount]) => (state.inventory[item] || 0) < amount).map(([item, amount]) => `${Math.max(0, amount - (state.inventory[item] || 0))} ${item}`).join(', ');
    return { ok: false, reason: `Need ${missing}.` };
  }
  const inventory = { ...state.inventory };
  if (!isFree) for (const [item, amount] of Object.entries(recipe.cost)) inventory[item] = Math.max(0, (inventory[item] || 0) - amount);
  for (const [item, amount] of Object.entries(recipe.output)) inventory[item] = (inventory[item] || 0) + amount;
  const durability = { ...(state.durability || {}) };
  if (recipe.durability) durability[Object.keys(recipe.output)[0]] = recipe.durability;
  gameState.patch({ inventory, durability, crafted: [...(state.crafted || []), recipeId] });
  gameState.notify(`${recipe.name} crafted`, 'success');
  return { ok: true, recipe, inventory };
}

export function consumeItem(item, quantity = 1) {
  const state = get(gameState);
  if ((state.inventory[item] || 0) < quantity) return false;
  gameState.patch({ inventory: { ...state.inventory, [item]: state.inventory[item] - quantity } });
  return true;
}

export function grantResource(item, quantity = 1) {
  const state = get(gameState);
  gameState.patch({ inventory: { ...state.inventory, [item]: (state.inventory[item] || 0) + quantity } });
}
