import { get, writable } from 'svelte/store';
import { settings } from './settings.js';

export const captionState = writable([]);

let sequence = 0;
const expiryTimers = new Map();
const MAX_CAPTIONS = 2;

export function publishCaption({ text, speaker = 'Sound cue', kind = 'sound', duration = 5200 } = {}) {
  const copy = String(text || '').trim();
  if (!copy || !get(settings).captionsEnabled) return null;

  const id = ++sequence;
  const caption = {
    id,
    text: copy,
    speaker: String(speaker || 'Sound cue').trim(),
    kind: kind === 'dialogue' ? 'dialogue' : 'sound'
  };
  let removedIds = [];
  captionState.update((captions) => {
    const next = [...captions, caption];
    if (next.length > MAX_CAPTIONS) {
      removedIds = next.slice(0, next.length - MAX_CAPTIONS).map((item) => item.id);
      return next.slice(-MAX_CAPTIONS);
    }
    return next;
  });
  for (const removedId of removedIds) {
    clearTimeout(expiryTimers.get(removedId));
    expiryTimers.delete(removedId);
  }

  const lifetime = Math.max(1200, Math.min(12000, Number(duration) || 5200));
  const timer = setTimeout(() => {
    expiryTimers.delete(id);
    captionState.update((captions) => captions.filter((item) => item.id !== id));
  }, lifetime);
  timer.unref?.();
  expiryTimers.set(id, timer);
  return id;
}

export function clearCaptions() {
  for (const timer of expiryTimers.values()) clearTimeout(timer);
  expiryTimers.clear();
  captionState.set([]);
}
