import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerrainGeometry, terrainSurfaceHeightAt } from './terrain.js';
import { createSettlerSimulation, ISLAND_CLANS, ISLAND_SETTLERS, sampleSettlerGround, SETTLER_FOOT_OFFSET } from './settlers.js';

const SEED = 41041;

test('island settlers form three named clans with one styled elder in each', () => {
  assert.equal(ISLAND_CLANS.length, 3);
  assert.equal(ISLAND_SETTLERS.length, 9);
  assert.equal(new Set(ISLAND_SETTLERS.map((settler) => settler.id)).size, ISLAND_SETTLERS.length);
  assert.equal(new Set(ISLAND_SETTLERS.map((settler) => settler.bodyTint)).size, ISLAND_SETTLERS.length, 'every settler has a distinct palette');
  for (const clan of ISLAND_CLANS) {
    const members = ISLAND_SETTLERS.filter((settler) => settler.clanId === clan.id);
    assert.equal(members.length, 3);
    assert.equal(members.filter((settler) => settler.elder).length, 1);
    const elder = members.find((settler) => settler.elder);
    assert.equal(elder.wearsHat, true);
    assert.equal(elder.wearsCape, true);
    assert.equal(elder.carriesStaff, true);
  }
});

test('settlers wander deterministically while staying on dry, walkable ground in clan territory', (t) => {
  const geometry = createTerrainGeometry(SEED);
  t.after(() => geometry.dispose());
  const heightAt = (x, z) => terrainSurfaceHeightAt(geometry, x, z);
  const first = createSettlerSimulation({ seed: SEED, heightAt });
  const second = createSettlerSimulation({ seed: SEED, heightAt });
  const starts = first.settlers.map(({ x, z }) => ({ x, z }));
  let seaLevel = 0;
  for (let step = 0; step < 360; step += 1) {
    seaLevel = Math.sin(step / 35) * 0.42;
    first.update(1 / 60, seaLevel);
    second.update(1 / 60, seaLevel);
    if (step % 30 === 0) {
      for (const settler of first.settlers) {
        assert.ok(sampleSettlerGround(settler.x, settler.z, heightAt, seaLevel), `${settler.name} remains clear of the moving tide`);
      }
    }
  }

  let walked = false;
  first.settlers.forEach((settler, index) => {
    const ground = sampleSettlerGround(settler.x, settler.z, heightAt, seaLevel);
    assert.ok(ground, `${settler.name} remains on safe land`);
    assert.ok(Math.hypot(settler.x - settler.homeX, settler.z - settler.homeZ) <= settler.clan.roamRadius + 1e-9);
    assert.ok(Math.abs(settler.y - (ground.y + SETTLER_FOOT_OFFSET)) < 1e-9, 'feet follow the sampled heightfield');
    if (Math.hypot(settler.x - starts[index].x, settler.z - starts[index].z) > 0.25) walked = true;
    assert.deepEqual(
      [settler.x, settler.y, settler.z, settler.heading, settler.moving],
      [second.settlers[index].x, second.settlers[index].y, second.settlers[index].z, second.settlers[index].heading, second.settlers[index].moving]
    );
  });
  assert.equal(walked, true, 'the population does not remain frozen at its camps');
});
