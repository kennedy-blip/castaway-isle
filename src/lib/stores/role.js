import { writable } from 'svelte/store';
export const role = writable('survivor');
export const roles = [
  { id: 'survivor', label: 'Survivor' },
  { id: 'explorer', label: 'Explorer' },
  { id: 'director', label: 'Island Director' }
];
