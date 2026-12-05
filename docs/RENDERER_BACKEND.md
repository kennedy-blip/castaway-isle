# Rendering backend and performance notes

## Current WebGL boundary

The engine remains a Three.js scene/game loop; this track does not replace it with another renderer. WebGL-specific setup is isolated in `src/lib/engines/webglBackend.js`. The existing post-processing implementation in `postfx.js` is intentionally WebGL-only today: it uses `WebGLRenderTarget`, a `DepthTexture`, `ShaderMaterial`, and GLSL. `renderer.js` also owns the custom GLSL3 ocean, the foliage shader patch, WebGL renderer counters, and the renderer-specific KTX2 capability probe. The glTF loader setup is in `gltfAssetLoader.js`; it chooses the Basis transcode target by calling `KTX2Loader.detectSupport(renderer)` before the scene starts loading a model.

The scene graph, simulation, camera pose, quality policy, and asset-loading contract are the useful future seams. A WebGPU experiment should add a parallel backend/post-process path behind these boundaries, first porting or replacing the ocean and post effects, and compare output/performance before switching production. Do not make game systems depend on `WebGLRenderer` details, and do not start a renderer-wide rewrite until WebGPU has parity for these effects, asset formats, and Capacitor/WebGL fallback.

## Draw-call and instance audit

Palms, grass, rocks, and clouds already use instancing. Gatherable resources were still one mesh/draw per node, so `instancedResources.js` now batches them by type while keeping stable logical resource records for nearest-resource interaction, depletion/save restoration, and per-instance highlight colors. This adds at most one resource draw per populated type, rather than one per object. The forest remains one broad instance set; it is intentionally not split into more batches without a real device/profile trace.

The Director Runtime Inspector reports draw calls and triangles for the latest presented frame, along with batched mesh/instance totals, live resource count, nearby settler count, GPU geometry/texture allocations, and the active quality tier. `renderer.info` is not reset between passes, so the draw-call figure includes the world, selective bloom when enabled, and fullscreen post pass. Treat the playbook's 100–150 call goal as a device-profile target, not as a claimed benchmark: no automated browser/WebGL device trace is available in this repository. Use the Inspector on representative desktop and mobile devices before further batching, which can trade draw calls for overdraw/culling.

Settlers now use a distance LOD with separate enter/exit radii (118/132 world units) to prevent visibility popping; their cast shadows switch off beyond a second hysteretic band (52/66 units). This avoids animating/rendering distant skinned actors and reduces far shadow work without simplifying their close-up model.

## Character asset pipeline

The licensed source GLB is kept under `assets/models/`; the optimized, Meshopt-compressed GLB is served from `public/models/castaway-human.glb`. Run `npm run assets:optimize` to regenerate it, or `npm run assets:validate` to check GLB structure, animation-name preservation, required compression extensions, and output-size limits, then run the Khronos validator through glTF Transform. The current validator reports no errors; it also reports six existing `NODE_SKINNED_MESH_NON_ROOT` warnings and an informational note that its validator does not decode `EXT_meshopt_compression` itself. Three.js `GLTFLoader` is configured with its Meshopt decoder for runtime decode.

The shipped character uses its original embedded PNG texture, so the Basis JS/WASM files are not requested for this model. They are copied from the installed Three.js package before dev/build and are loaded only if a future/current glTF contains KTX2/Basis textures. KTX2 support is detected against the live renderer before the GLTFLoader is used, allowing the loader to select a supported GPU format or its fallback.

## Dynamic resolution and long sessions

The quality governor uses one-second average render-time samples, steps down after sustained >18 ms frames, and only recovers after a much longer sustained <13 ms window. Resolution remains capped at 1.65× device pixel ratio before quality scaling. The separated LOD thresholds and conservative recovery hysteresis are intended to avoid mobile quality oscillation during warm/long sessions; validate on thermally throttled devices rather than assuming desktop results generalize.
