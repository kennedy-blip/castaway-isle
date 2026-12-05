export function createAudioEngine() {
  let context;
  let master;
  let waterFilter;
  let noiseBuffer;
  let running = false;
  let muted = false;
  let volume = 0.45;
  const nodes = [];
  function ensureContext() {
    if (context) return context;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    context = new AudioContextClass();
    master = context.createGain();
    master.gain.value = volume;
    waterFilter = context.createBiquadFilter();
    waterFilter.type = 'lowpass';
    waterFilter.frequency.value = 18000;
    waterFilter.connect(master);
    master.connect(context.destination);
    noiseBuffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const channel = noiseBuffer.getChannelData(0);
    for (let i = 0; i < channel.length; i += 1) channel[i] = (Math.random() * 2 - 1) * 0.25;
    return context;
  }
  function startAmbient() {
    const audio = ensureContext();
    if (!audio || running) return false;
    if (audio.state === 'suspended') audio.resume();
    running = true;
    const surf = audio.createBufferSource();
    surf.buffer = noiseBuffer;
    surf.loop = true;
    const surfFilter = audio.createBiquadFilter();
    surfFilter.type = 'lowpass'; surfFilter.frequency.value = 680;
    const surfGain = audio.createGain(); surfGain.gain.value = 0.06;
    surf.connect(surfFilter).connect(surfGain).connect(waterFilter);
    surf.start();
    nodes.push(surf, surfFilter, surfGain);
    const wind = audio.createBufferSource();
    wind.buffer = noiseBuffer; wind.loop = true;
    const windFilter = audio.createBiquadFilter(); windFilter.type = 'lowpass'; windFilter.frequency.value = 1350;
    const windGain = audio.createGain(); windGain.gain.value = 0.027;
    wind.connect(windFilter).connect(windGain).connect(waterFilter); wind.start();
    nodes.push(wind, windFilter, windGain);
    return true;
  }
  function crackle() {
    const audio = ensureContext();
    if (!audio) return;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(900 + Math.random() * 1300, audio.currentTime);
    gain.gain.setValueAtTime(0.035 * volume, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.055);
    oscillator.connect(gain).connect(waterFilter);
    oscillator.start(); oscillator.stop(audio.currentTime + 0.06);
  }
  return {
    startAmbient,
    crackle,
    setMuted(value) { muted = value; if (master) master.gain.setTargetAtTime(muted ? 0 : volume, context.currentTime, 0.15); },
    setVolume(value) { volume = Math.max(0, Math.min(1, value)); if (master && !muted) master.gain.setTargetAtTime(volume, context.currentTime, 0.15); },
    setUnderwater(value) { if (waterFilter) waterFilter.frequency.setTargetAtTime(value ? 900 : 18000, context.currentTime, 0.35); },
    stop() { nodes.forEach((node) => { try { node.stop?.(); node.disconnect?.(); } catch {} }); nodes.length = 0; running = false; context?.close?.(); context = null; },
    get active() { return running; }
  };
}
