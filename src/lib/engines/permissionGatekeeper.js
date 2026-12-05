import { writable } from 'svelte/store';
import { sensorState } from '../stores/sensors.js';

let orientationListener = null;
function stopOrientationListener() {
  if (orientationListener && typeof window !== 'undefined') window.removeEventListener('deviceorientation', orientationListener);
  orientationListener = null;
}

const definitions = [
  { id: 'gyro', name: 'Gyroscope / IMU', icon: '⌖', realPath: 'DeviceOrientationEvent on web; IslandSensorPlugin on APK (200 Hz).', simulator: 'Smoothed virtual tilt from mouse drag.' },
  { id: 'gamepad', name: 'Gamepad', icon: '◎', realPath: 'W3C Gamepad API with radial deadzone.', simulator: 'Keyboard and on-screen virtual pad.' },
  { id: 'microphone', name: 'Unprocessed microphone', icon: '◖', realPath: 'getUserMedia with echo cancellation, noise suppression and AGC disabled.', simulator: 'Hold the Blow button to fan embers.' },
  { id: 'haptics', name: 'Haptics', icon: '⌁', realPath: 'VibrationEffect in APK or navigator.vibrate on web.', simulator: 'Visual pulse and local pattern log.' },
  { id: 'camera', name: 'Camera · Sky Scan', icon: '◉', realPath: 'Camera luminance sampled locally; no frame upload.', simulator: 'Ambient-light slider.' },
  { id: 'storage', name: 'Persistent storage', icon: '▣', realPath: 'navigator.storage.persist() and IndexedDB.', simulator: 'Export a save file for safekeeping.' }
];

const initial = Object.fromEntries(definitions.map((item) => [item.id, { ...item, status: 'RESTRICTED', simulatorActive: false, detail: 'Not requested' }]));
export const permissionState = writable(initial);

function setCapability(id, patch) {
  permissionState.update((current) => ({ ...current, [id]: { ...current[id], ...patch } }));
}

export function useSimulator(id) {
  if (id === 'gyro') {
    stopOrientationListener();
    sensorState.update((state) => ({ ...state, gyro: { ...state.gyro, active: false, beta: 0, gamma: 0 }, lastPermissionChange: Date.now() }));
  }
  setCapability(id, { status: 'SIMULATOR ACTIVE', simulatorActive: true, detail: 'Local simulator selected' });
  return true;
}

export async function requestCapability(id) {
  if (typeof window === 'undefined') return { ok: false, reason: 'Browser APIs are not available.' };
  try {
    if (id === 'gyro') {
      const request = window.DeviceOrientationEvent?.requestPermission;
      if (typeof request === 'function') {
        const permission = await request.call(window.DeviceOrientationEvent);
        if (permission !== 'granted') throw new Error('Orientation permission was not granted.');
      }
      if (!('DeviceOrientationEvent' in window)) throw new Error('Device orientation is not supported by this browser.');
      stopOrientationListener();
      orientationListener = (event) => sensorState.update((state) => ({ ...state, gyro: { active: true, beta: Number(event.beta) || 0, gamma: Number(event.gamma) || 0, sampledAt: Date.now() } }));
      window.addEventListener('deviceorientation', orientationListener, { passive: true });
      sensorState.update((state) => ({ ...state, gyro: { ...state.gyro, active: true }, lastPermissionChange: Date.now() }));
      setCapability(id, { status: 'ACTIVE', simulatorActive: false, detail: 'Browser orientation stream active; rate is browser-controlled, not 200 Hz.' });
    } else if (id === 'gamepad') {
      if (!('getGamepads' in navigator)) throw new Error('The Gamepad API is not available.');
      const pads = navigator.getGamepads();
      const connected = Array.from(pads || []).some(Boolean);
      setCapability(id, { status: connected ? 'ACTIVE' : 'RESTRICTED', simulatorActive: !connected, detail: connected ? 'Controller connected' : 'Connect a controller, then press a button' });
    } else if (id === 'microphone') {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      stream.getTracks().forEach((track) => track.stop());
      setCapability(id, { status: 'ACTIVE', simulatorActive: false, detail: 'Permission granted; microphone stays inactive until a breath action is used' });
    } else if (id === 'camera') {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      stream.getTracks().forEach((track) => track.stop());
      setCapability(id, { status: 'ACTIVE', simulatorActive: false, detail: 'Camera permission granted; frames remain on device' });
    } else if (id === 'haptics') {
      if (!navigator.vibrate) throw new Error('Web vibration is unavailable; on APK use the native plugin.');
      navigator.vibrate(12);
      setCapability(id, { status: 'ACTIVE', simulatorActive: false, detail: 'navigator.vibrate is available' });
    } else if (id === 'storage') {
      if (!navigator.storage?.persist) throw new Error('Persistent storage API is unavailable.');
      const persisted = await navigator.storage.persist();
      setCapability(id, { status: persisted ? 'ACTIVE' : 'RESTRICTED', simulatorActive: false, detail: persisted ? 'Browser granted persistent storage' : 'Browser declined; export your save regularly' });
    }
    return { ok: true };
  } catch (error) {
    setCapability(id, { status: 'RESTRICTED', simulatorActive: false, detail: error.message || 'Permission request failed' });
    return { ok: false, reason: error.message || 'Permission request failed' };
  }
}

export function refreshCapabilities() {
  if (typeof navigator === 'undefined') return;
  if ('getGamepads' in navigator && Array.from(navigator.getGamepads() || []).some(Boolean)) {
    setCapability('gamepad', { status: 'ACTIVE', simulatorActive: false, detail: 'Controller connected' });
  }
  if (navigator.storage?.persisted) navigator.storage.persisted().then((persisted) => {
    if (persisted) setCapability('storage', { status: 'ACTIVE', detail: 'Persistent storage already granted' });
  }).catch(() => {});
}

export function permissionDefinitions() { return definitions; }
