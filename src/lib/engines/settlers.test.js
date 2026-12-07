import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerrainGeometry, terrainSurfaceHeightAt } from './terrain.js';
import { createSettlerSimulation, CLAN_WORKSITES, ISLAND_CLANS, ISLAND_SETTLERS, sampleSettlerGround, SETTLER_FOOT_OFFSET } from './settlers.js';

const SEED = 41041;

test('island settlers form three named clans with one styled elder in each', () => {
  assert.equal(ISLAND_CLANS.length, 3);
  assert.equal(ISLAND_SETTLERS.length, 15);
  assert.equal(new Set(ISLAND_SETTLERS.map((settler) => settler.id)).size, ISLAND_SETTLERS.length);
  assert.equal(new Set(ISLAND_SETTLERS.map((settler) => settler.bodyTint)).size, ISLAND_SETTLERS.length, 'every settler has a distinct palette');
  for (const clan of ISLAND_CLANS) {
    const members = ISLAND_SETTLERS.filter((settler) => settler.clanId === clan.id);
    assert.equal(members.length, 5);
    assert.equal(new Set(members.map((settler) => settler.householdId)).size, 3, 'extended families share three household dwellings');
    assert.ok(members.every((settler) => settler.householdId.startsWith(`${clan.id}-household-`) && settler.familyRole), 'each resident has a named household role');
    assert.equal(members.filter((settler) => settler.elder).length, 1);
    const elder = members.find((settler) => settler.elder);
    assert.equal(elder.wearsHat, true);
    assert.equal(elder.wearsCape, true);
    assert.equal(elder.carriesStaff, true);
  }
});

test('each clan assigns a settler to a repeatable perimeter patrol', () => {
  const simulation = createSettlerSimulation({ seed: SEED, heightAt: () => 10 });
  const guards = simulation.settlers.filter((settler) => settler.patrol);
  assert.deepEqual(guards.map((settler) => settler.clanId).sort(), ISLAND_CLANS.map((clan) => clan.id).sort());
  let visitedPatrolPoint = false;
  for (let step = 0; step < 1800 && !visitedPatrolPoint; step += 1) {
    simulation.update(0.1);
    visitedPatrolPoint = guards.some((guard) => guard.activity === 'patrol' || guard.target?.patrol);
  }
  assert.equal(visitedPatrolPoint, true, 'a guard walks between safe points around the home territory');
});

test('every settler has a worksite and clan members visibly cycle through assigned activities', () => {
  const assigned = ISLAND_SETTLERS.map((settler) => settler.worksiteId);
  assert.equal(CLAN_WORKSITES.length, ISLAND_SETTLERS.length);
  assert.equal(assigned.filter(Boolean).length, ISLAND_SETTLERS.length);
  assert.equal(new Set(assigned).size, CLAN_WORKSITES.length);
  assert.ok(CLAN_WORKSITES.every((site) => ISLAND_CLANS.some((clan) => clan.id === site.clanId)));
  const worksiteById = new Map(CLAN_WORKSITES.map((site) => [site.id, site]));
  assert.ok(ISLAND_SETTLERS.every((settler) => worksiteById.get(settler.worksiteId)?.clanId === settler.clanId));

  const simulation = createSettlerSimulation({ seed: SEED, heightAt: () => 10 });
  assert.ok(simulation.settlers.every((settler) => settler.worksite?.id === settler.worksiteId));
  const visited = new Set();
  for (let step = 0; step < 12000 && visited.size < CLAN_WORKSITES.length; step += 1) {
    simulation.update(0.1);
    for (const settler of simulation.settlers) {
      if (settler.activitySiteId) visited.add(settler.activitySiteId);
    }
  }
  assert.deepEqual([...visited].sort(), [...assigned].sort(), 'each member reaches their own worksite and reports the site activity');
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
