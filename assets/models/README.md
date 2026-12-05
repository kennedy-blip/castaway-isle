# Character model source

`castaway-human.source.glb` is the unoptimized upstream model kept as the reproducible input for the shipped character. The attribution/license is in `public/models/CASTAWAY-HUMAN-LICENSE.txt`.

Regenerate the runtime asset with:

```sh
npm run assets:optimize
```

The pinned glTF Transform CLI uses Meshopt compression and quantization, resamples/deduplicates animation data, and does not flatten the skeleton, join skinned meshes, simplify geometry, or recompress the texture. Validation checks GLB structure, required extensions, exact animation-name preservation, a maximum output size of 2.5 MB, and at least a 20% reduction. The current optimized artifact is about 1.92 MiB (44% smaller than the 3.45 MiB source); exact bytes may vary with toolchain updates, which are intentionally pinned by the lockfile.
