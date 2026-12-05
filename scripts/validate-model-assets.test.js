import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readGlb, validateCharacterAssets } from './validate-model-assets.mjs';

test('optimized character GLB is valid, size-bounded, Meshopt-compressed, and preserves named animation clips', () => {
  const result = validateCharacterAssets();
  assert.ok(result.outputBytes < result.sourceBytes);
  assert.ok(result.outputBytes <= 2_500_000);
  assert.ok(result.reduction >= 0.2);
  assert.equal(result.animationCount, 76);
  assert.ok(result.requiredExtensions.includes('EXT_meshopt_compression'));
});

test('character asset validator rejects output that exceeds its configured byte ceiling', () => {
  assert.throws(() => validateCharacterAssets({ maxBytes: 1 }), /maximum is/);
});

test('GLB reader rejects truncated and incorrectly identified files', () => {
  const directory = mkdtempSync(join(tmpdir(), 'castaway-glb-'));
  const shortPath = join(directory, 'short.glb');
  const invalidPath = join(directory, 'invalid.glb');
  try {
    writeFileSync(shortPath, Buffer.alloc(8));
    writeFileSync(invalidPath, Buffer.alloc(24));
    assert.throws(() => readGlb(shortPath), /too short/);
    assert.throws(() => readGlb(invalidPath), /invalid GLB magic/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
