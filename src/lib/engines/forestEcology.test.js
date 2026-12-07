import test from 'node:test';
import assert from 'node:assert/strict';
import { ART_DIRECTION_PALETTE, FOREST_HEIGHT_CLASSES } from './artDirectionPalette.js';
import { CANOPY_COVERAGE_HEIGHT, generateForestLayout, forestSeasonForDay, SEASONAL_TREE_SPECIES, treeCanopyProfile } from './forestEcology.js';

test('forest placements are reproducible, biome-weighted, and reserve settlement, spawn, and water clearings', () => {
  const heightAt = (x, z) => 10 + Math.sin(x * 0.03) * 8 + Math.cos(z * 0.025) * 12;
  const isWater = (x, z) => Math.hypot(x - 30, z + 20) < 8;
  const options = { seed: 41041, heightAt, isWater, count: 260 };
  const first = generateForestLayout(options);
  const second = generateForestLayout(options);
  assert.equal(first.length, 260, 'the accepted habitat area supports the target canopy');
  assert.deepEqual(first, second, 'a fixed seed gives stable tree positions and species');
  assert.ok(first.some((tree) => tree.species === 'palm'));
  assert.ok(first.some((tree) => tree.species === 'baobab'));
  assert.ok(first.some((tree) => tree.species === 'wild-fig'));
  assert.ok(first.some((tree) => tree.species === 'acacia'));
  assert.ok(first.some((tree) => tree.species === 'miombo'));
  assert.deepEqual([...new Set(first.map((tree) => tree.species).filter((species) => species !== 'palm'))].sort(), [...SEASONAL_TREE_SPECIES].sort());
  assert.ok(first.every((tree) => !isWater(tree.x, tree.z) && Math.hypot(tree.x, tree.z - 235) >= 11));
  assert.ok(first.filter((tree) => tree.species === 'palm').every((tree) => tree.y < 34), 'coastal palms are favored below the upland groves');
});

test('additional stream clearings keep upland trees off a watershed corridor', () => {
  const clearings = [{ x: -20, z: 40, radius: 18 }, { x: 65, z: -70, radius: 12 }];
  const trees = generateForestLayout({ seed: 41041, heightAt: () => 20, count: 180, zones: [], clearings });
  assert.equal(trees.length, 180);
  assert.ok(trees.every((tree) => clearings.every((zone) => Math.hypot(tree.x - zone.x, tree.z - zone.z) >= zone.radius)));
});

test('tree sizes use the approved height classes and the exact shared foliage ramp', () => {
  const trees = generateForestLayout({ seed: 98531, heightAt: () => 20, count: 520, zones: [] });
  const classRanges = { ...FOREST_HEIGHT_CLASSES, palm: [6, 9] };
  for (const tree of trees) {
    const [minimum, maximum] = classRanges[tree.sizeClass];
    assert.ok(tree.height >= minimum && tree.height <= maximum, `${tree.species} ${tree.sizeClass} height stays in range`);
    assert.equal(tree.canopy, tree.y <= CANOPY_COVERAGE_HEIGHT);
    if (tree.species === 'palm') assert.ok(tree.lean >= -0.09 && tree.lean <= 0.09);
  }
  assert.deepEqual([...new Set(trees.map((tree) => tree.sizeClass))].sort(), ['mid', 'palm', 'sapling', 'tall']);
  assert.deepEqual(ART_DIRECTION_PALETTE.foliage, ['#16382a', '#1a4d34', '#295523', '#4a8a3c', '#8fbf3f']);
  assert.equal(treeCanopyProfile('palm').color, '#4a8a3c');
});

test('the canopy advances through wet and dry foliage phases with species-specific phenology', () => {
  assert.deepEqual([1, 22, 43, 64, 85].map(forestSeasonForDay), ['wet-flush', 'late-wet', 'dry-transition', 'dry-season', 'wet-flush']);
  assert.equal(treeCanopyProfile('palm', 'dry-season').coverage, 1, 'coastal palms stay evergreen');
  assert.equal(treeCanopyProfile('wild-fig', 'dry-season').coverage, 0.92, 'wild figs retain their canopy through the dry phase');
  assert.ok(treeCanopyProfile('baobab', 'dry-season').coverage < 0.1, 'baobabs shed most leaves in the dry phase');
  const dryColors = SEASONAL_TREE_SPECIES.map((species) => treeCanopyProfile(species, 'dry-transition').color);
  assert.equal(new Set(dryColors).size, SEASONAL_TREE_SPECIES.length, 'species keep individual dry-season color signatures');
  for (const species of ['miombo', 'acacia', 'baobab']) {
    assert.ok(treeCanopyProfile(species, 'dry-season').coverage < treeCanopyProfile(species, 'late-wet').coverage);
  }
});
