import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { generateWorldSummary, normalizeSeed, xoshiro128ss, fairnessReport } from './islandWorldgen.js';
import { simulateEcology } from './ecologyMirror.js';

function pythonJson(source) {
  const output = execFileSync('python', ['-c', source], { encoding: 'utf8' });
  return JSON.parse(output);
}

test('seed normalization, fairness and world summary are deterministic', () => {
  const first = generateWorldSummary(41041, 24);
  const second = generateWorldSummary(41041, 24);
  assert.deepEqual(first, second);
  assert.equal(first.hash, '82374f5b');
});

test('Python and JavaScript world summaries and PRNG vectors match exactly', () => {
  for (const seed of [41041, 'archipelago-7', 90210]) {
    const js = generateWorldSummary(seed, 16);
    const py = pythonJson(`import json; from python_island.island_worldgen import generate_world_summary; print(json.dumps(generate_world_summary(${JSON.stringify(seed)}, 16), separators=(',', ':')))`);
    assert.deepEqual(py, js);
    assert.equal(fairnessReport(seed).satelliteIslet.height > 2.2, true);
    assert.equal(normalizeSeed(seed), js.seed);
  }
});

test('Python and JavaScript ecological mirrors match integer and decimal inputs', () => {
  for (const [state, days, harvest] of [
    [{ fish: 140, crab: 61, boar: 25, bird: 68, shark: 6 }, 7, {}],
    [{ fish: 25.5, crab: 13, boar: 44, bird: 72, shark: 2, plants: 0.44, day: 11 }, 3, { fish: 2, plants: 1 }]
  ]) {
    const js = simulateEcology(state, days, harvest);
    const py = pythonJson(`import json; from python_island.survival_ecology_sim import simulate_ecology; print(json.dumps(simulate_ecology(${JSON.stringify(state)}, ${days}, ${JSON.stringify(harvest)}), separators=(',', ':')))`);
    assert.deepEqual(py, js);
  }
});

test('golden xoshiro128** seed vector is stable', () => {
  const random = xoshiro128ss(41041);
  assert.deepEqual(Array.from({ length: 5 }, () => random.uint32()), [2978831354, 1262253026, 3745233460, 2150652910, 2683709320]);
});
