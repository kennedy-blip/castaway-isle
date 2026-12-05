const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));

export const AUDIO_MIX_DEFAULTS = Object.freeze({ master: 0.45, music: 0.34, sfx: 0.82, ambience: 0.58 });

export function normalizeAudioMix(values = {}) {
  const input = values && typeof values === 'object' ? values : {};
  const normalize = (value, fallback) => clamp(Number.isFinite(Number(value)) ? Number(value) : fallback, 0, 1);
  return {
    master: normalize(input.master ?? input.volume, AUDIO_MIX_DEFAULTS.master),
    music: normalize(input.music ?? input.musicVolume, AUDIO_MIX_DEFAULTS.music),
    sfx: normalize(input.sfx ?? input.sfxVolume, AUDIO_MIX_DEFAULTS.sfx),
    ambience: normalize(input.ambience ?? input.ambienceVolume, AUDIO_MIX_DEFAULTS.ambience)
  };
}
