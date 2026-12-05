# Character and environment realism pipeline

Research date: 2026-12-04.

## Engine decision

Keep **Three.js** as the renderer for this upgrade. Castaway Isle's world, custom Gerstner-water shader, saved-state restoration, scene interactions, and fixed-step simulation already run through Three.js. The official Three.js glTF example demonstrates `GLTFLoader` plus `AnimationMixer` for playing and blending rigged character clips. Replacing the renderer now would require porting the entire scene and every gameplay integration before improving the part the player notices most. Babylon.js remains a credible future option for its broader built-in game features and physics integrations, but switching engines is not the lowest-risk way to improve this game today.

The upgraded hero uses an offline, bundled, skinned glTF character with named locomotion clips. Three.js' mixer cross-fades idle, walk, run and jump states, and adjusts clip playback rate against the actual controller velocity to reduce foot sliding. A procedural avatar remains as a load-failure fallback.

## Bundled character asset

- **Asset:** KayKit Adventurers `Barbarian.glb`, reduced in-scene by hiding the hat, cape, mug, axe and shield meshes so the visible survivor reads as lightly equipped.
- **Source:** [KayKit Adventurers 1.0](https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0), pinned commit `672074b73ba276876a19e8816ecdc5241817ab47`.
- **License:** CC0 1.0. The upstream license is preserved byte-for-byte as `public/models/CASTAWAY-HUMAN-LICENSE.txt`; the upstream README describes the character pack as rigged and animated and states the CC0 license.
- **Asset SHA-256:** `cefc311a0e10c7858b6141f5ada7e33268727564fb8ac1347aab97d000669cc6`.
- **Runtime clips:** `Idle`, `Walking_A`, `Running_A`, `Jump_Full_Short`, `PickUp`, and `Interact` are verified by `humanAsset.test.js`.
- **Tradeoff:** this is a lightweight stylized low-poly human, not a photoreal scan. It is a safe offline character with authored movement rather than the old capsule figure. Replacing it with a realistic MakeHuman/MPFB body is a later art task that needs an audited CC0 model, fitting clothes, and a compatible retargeted clip set.

## Locomotion calibration

A systematic review of 35 outdoor-walking studies covering 14,015 healthy, community-dwelling adults found a mean usual pace of 1.31 m/s, with medium and fast paces at 1.47 and 1.72 m/s. Castaway Isle uses 1.35 world units/s for ordinary walking and scales the authored walk-cycle playback rate to the actual horizontal velocity. Sprinting is intentionally a separate, effortful game action at 4.4 m/s; crouch, swim and dive use distinct slower caps. The units are calibrated as metres because the character is normalized to 1.72 m tall.

## Environment direction

The scene remains asset-independent at runtime. The terrain now combines deterministic elevation/biome colors with tiled procedural albedo and normal detail. Palms, segmented fronds, coastal grass and rocks are placed deterministically and instanced to keep draw calls low; palm crowns, grass and cumulus drift with the weather. The existing sun/shadow rig, six-component ocean simulation, dynamic tropical sky, tides and wind remain the island's art direction anchors. Quality scaling continues to protect mobile devices.

## Research sources

- [Outdoor Walking Speeds of Apparently Healthy Adults: A Systematic Review and Meta-analysis](https://pmc.ncbi.nlm.nih.gov/articles/PMC7806575/) (Sports Medicine, 2020; DOI: 10.1007/s40279-020-01351-3).
- [Three.js official skeletal animation blending example](https://github.com/mrdoob/three.js/blob/master/examples/webgl_animation_skinning_blending.html)
- [KayKit Adventurers official README](https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0/blob/main/README.md)
- [KayKit Adventurers official license](https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0/blob/main/LICENSE.txt)
- [Babylon.js specifications](https://www.babylonjs.com/specifications/)
