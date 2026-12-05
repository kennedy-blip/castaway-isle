# Castaway Isle audio mix

The audio runtime is intentionally self-contained: `src/lib/engines/audioEngine.js` creates all tones, filtered noise beds, music layers, and action cues with the Web Audio API. It downloads no tracks or samples and adds no audio dependencies. The game does not assume or bundle unlicensed music assets.

## Mixer and settings

The engine routes audio through four independently adjustable buses:

- **Master** (`volume`, default 0.45): final output gate, including mute.
- **Music** (`musicVolume`, default 0.34): procedural adaptive score.
- **SFX** (`sfxVolume`, default 0.82): action, discovery, and rescue transients.
- **Ambience** (`ambienceVolume`, default 0.58): ocean, wind, fire, and environmental events.

`DrawerSurvive.svelte` exposes 0–100 sliders. The `settings` store normalizes levels to 0–1, older saves inherit the category defaults, and malformed or out-of-range values are clamped. Settings are written to the existing IndexedDB profile after a short debounce, with the regular vault autosave and save-file export as additional persistence paths. Gain changes use `setTargetAtTime`; category changes do not rebuild the audio graph.

Muting affects only the audio output. The existing action-feedback event, on-screen impact marker, and reduced-motion-safe visual cue remain available. Setting SFX to zero suppresses its transients but still allows discovery/reveal and rescue music state changes.

## Adaptive music

The score is synthesized as four quiet layers (pad, melody, pulse, and mystery motif) over a 72 BPM, four-bar phrase. State changes are adopted at phrase boundaries; noncritical states must remain stable for 1.6 seconds. Danger and rescue-window states skip that debounce but still join at a phrase boundary. This prevents momentary weather/health changes from chattering the mix.

Priority in the state resolver is rescue window/ending, danger (health at or below 20), storm/squall, mystery reveal, wildlife alert, night (20:00–04:59), then calm. A discovery starts a short reveal motif; a rescue cue starts the homeward motif. `updateWorldState()` consumes the live game snapshot, including the `wildlifeAlert` flag, while `setMusicState()` is available to other event sources. Wildlife-alert audio is ready for a published threat event; the current ecology panel does not itself simulate an active wildlife encounter.

## Ambience and variation

Ocean and wind loops are persistent while audio is enabled. A positioned waterfall bed uses the existing waterfall landmark coordinates; occasional deterministic, seeded bird/night calls, distant storm gusts, and fire crackles add environmental variation. The listener follows the player, and suitable events use Web Audio panners. Weather and time-of-day changes retarget ambience gain over seconds rather than snapping to a new mix.

Repeated action cues use eight seeded pitch/brightness/noise/tail profiles and avoid reusing the immediately previous profile for the same cue type. Discovery, meeting, raft launch, and rescue cues duck music and ambience. Ducking retains the highest active cue priority and extends to the latest cue's release time without attenuating the action bus.

Swimming partially applies the underwater filter; diving applies it fully. Music, SFX, and ambience retain the existing 18 kHz surface to 900 Hz underwater low-pass range, smoothed over 0.32 seconds, with a restrained wet-delay send. Returning to the surface restores the open mix.

## Verification

Run `node --test src/lib/engines/audioEngine.test.js src/lib/stores/settings.test.js` for bus gains, persistence normalization, phrase/hysteresis transitions, repeat variation, ducking priorities, ambience beds, and underwater filtering. The full engine suite is `npm run test:engines`.
