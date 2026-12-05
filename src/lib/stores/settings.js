import { writable } from 'svelte/store';

export const settings = writable({
  preset: 'castaway',
  volume: 0.45,
  muted: false,
  quality: 'balanced',
  firstPerson: false,
  mobileFrame: false,
  showHints: true,
  fastCraft: false,
  peacefulWildlife: false,
  steadyWinds: false
});
