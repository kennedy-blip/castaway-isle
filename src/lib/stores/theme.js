import { writable } from 'svelte/store';

export const themes = [
  { id: 'obsidian', label: 'Obsidian', accent: '#73e3c1' },
  { id: 'daylight', label: 'Daylight Frost', accent: '#167563' },
  { id: 'nightwatch', label: 'Night Watch', accent: '#ff6a26' },
  { id: 'eco', label: 'Eco-Glass', accent: '#9dc8b7' }
];

function getInitialTheme() {
  if (typeof localStorage === 'undefined') return 'obsidian';
  try { return localStorage.getItem('castaway-theme') || 'obsidian'; } catch { return 'obsidian'; }
}

export const theme = writable(getInitialTheme());
if (typeof window !== 'undefined') {
  theme.subscribe((value) => {
    document.documentElement.dataset.theme = value;
    try { localStorage.setItem('castaway-theme', value); } catch { /* storage may be restricted */ }
  });
}
