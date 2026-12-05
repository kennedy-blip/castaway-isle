import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const CHARACTER_SOURCE = resolve(ROOT, 'assets/models/castaway-human.source.glb');
export const CHARACTER_OUTPUT = resolve(ROOT, 'public/models/castaway-human.glb');
export const MAX_CHARACTER_BYTES = 2_500_000;
const GLB_MAGIC = 0x46546c67;
const JSON_CHUNK = 0x4e4f534a;

export function readGlb(path) {
  const bytes = readFileSync(path);
  if (bytes.length < 20) throw new Error(`${path}: file is too short to be a GLB.`);
  if (bytes.readUInt32LE(0) !== GLB_MAGIC) throw new Error(`${path}: invalid GLB magic.`);
  if (bytes.readUInt32LE(4) !== 2) throw new Error(`${path}: expected glTF binary version 2.`);
  if (bytes.readUInt32LE(8) !== bytes.length) throw new Error(`${path}: GLB declared length does not match the file size.`);

  let offset = 12;
  let json = null;
  while (offset < bytes.length) {
    if (offset + 8 > bytes.length) throw new Error(`${path}: truncated GLB chunk header.`);
    const chunkLength = bytes.readUInt32LE(offset);
    const chunkType = bytes.readUInt32LE(offset + 4);
    offset += 8;
    if (chunkLength > bytes.length - offset) throw new Error(`${path}: truncated GLB chunk.`);
    if (chunkType === JSON_CHUNK) {
      if (json) throw new Error(`${path}: GLB contains more than one JSON chunk.`);
      json = JSON.parse(bytes.subarray(offset, offset + chunkLength).toString('utf8').trim());
    }
    offset += chunkLength;
  }
  if (offset !== bytes.length || !json) throw new Error(`${path}: GLB is missing a valid JSON chunk.`);
  if (json.asset?.version !== '2.0') throw new Error(`${path}: JSON does not declare glTF 2.0.`);
  return { bytes: bytes.length, json };
}

export function validateCharacterAssets({ sourcePath = CHARACTER_SOURCE, outputPath = CHARACTER_OUTPUT, maxBytes = MAX_CHARACTER_BYTES } = {}) {
  const source = readGlb(sourcePath);
  const output = readGlb(outputPath);
  const sourceAnimations = (source.json.animations || []).map((animation) => animation.name || '').sort();
  const outputAnimations = (output.json.animations || []).map((animation) => animation.name || '').sort();
  if (sourceAnimations.length === 0) throw new Error('The source character has no animation clips.');
  if (JSON.stringify(outputAnimations) !== JSON.stringify(sourceAnimations)) {
    throw new Error(`Optimized character animation list differs from source (${outputAnimations.length} vs ${sourceAnimations.length}).`);
  }
  if (!output.json.extensionsRequired?.includes('EXT_meshopt_compression')) {
    throw new Error('The optimized character must require EXT_meshopt_compression.');
  }
  if (!output.json.extensionsUsed?.includes('KHR_mesh_quantization')) {
    throw new Error('The optimized character must declare KHR_mesh_quantization.');
  }
  if ((output.json.images || []).length !== (source.json.images || []).length) {
    throw new Error('The optimized character image count differs from source.');
  }
  if (output.bytes > maxBytes) {
    throw new Error(`Optimized character is ${(output.bytes / 1_048_576).toFixed(2)} MiB; maximum is ${(maxBytes / 1_048_576).toFixed(2)} MiB.`);
  }
  const ratio = output.bytes / source.bytes;
  if (ratio > 0.8) {
    throw new Error(`Character optimization saved less than 20% (${((1 - ratio) * 100).toFixed(1)}% reduction).`);
  }
  return {
    sourceBytes: source.bytes,
    outputBytes: output.bytes,
    reduction: 1 - ratio,
    animationCount: outputAnimations.length,
    meshCount: output.json.meshes?.length || 0,
    requiredExtensions: output.json.extensionsRequired
  };
}

function formatMiB(bytes) { return `${(bytes / 1_048_576).toFixed(2)} MiB`; }

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const result = validateCharacterAssets();
  console.log(
    `Castaway character: ${formatMiB(result.sourceBytes)} → ${formatMiB(result.outputBytes)} ` +
    `(${(result.reduction * 100).toFixed(1)}% smaller), ${result.animationCount} animation clips, ` +
    `${result.meshCount} meshes; required: ${result.requiredExtensions.join(', ')}.`
  );
}
