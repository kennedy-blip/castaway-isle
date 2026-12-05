import { writable } from 'svelte/store';

export const WEATHER = Object.freeze({
  clear: { label: 'Clear', wind: 3.2, waveScale: 1, rain: 0, cloud: 0.18 },
  trade: { label: 'Trade-wind cumulus', wind: 6.8, waveScale: 1.16, rain: 0, cloud: 0.42 },
  squall: { label: 'Squall', wind: 14.5, waveScale: 1.8, rain: 0.46, cloud: 0.87 },
  storm: { label: 'Tropical storm', wind: 25, waveScale: 2.15, rain: 0.92, cloud: 1 }
});

export const weatherState = writable({ type: 'clear', ...WEATHER.clear, elapsed: 0 });

export function updateWeather(dt, day, seed = 41) {
  const current = Math.floor((day * 1664525 + seed * 1013904223) >>> 0) % 1000;
  const storm = current < 18;
  const squall = !storm && current < 123;
  const trade = !storm && !squall && current < 440;
  const type = storm ? 'storm' : squall ? 'squall' : trade ? 'trade' : 'clear';
  weatherState.update((state) => {
    const elapsed = state.type === type ? state.elapsed + dt : 0;
    return { type, ...WEATHER[type], elapsed };
  });
  return type;
}

export function weatherForcing(type) { return WEATHER[type] || WEATHER.clear; }
