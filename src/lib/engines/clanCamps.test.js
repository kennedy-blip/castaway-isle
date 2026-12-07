import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createClanCamps, updateClanCamps } from './clanCamps.js';
import { createSettlerSimulation, ISLAND_SETTLERS } from './settlers.js';
import { createClanActivityVisuals } from './clanActivityVisuals.js';
import { carveWaterfallChannel } from './waterfallVisuals.js';
import { createTerrainGeometry, terrainSurfaceHeightAt } from './terrain.js';
import { findWalkablePath, isPositionBlocked, moveCircleWithObstacles } from './worldCollision.js';

test('clan settlements contain enterable family homes and a communal hearth that lights at night', () => {
  const scene = new THREE.Scene();
  const settlements = createClanCamps(scene, () => 10);
  assert.equal(settlements.camps.length, 3);
  assert.equal(settlements.homes.length, 9, 'each five-person clan shares three extended-family dwellings');
  assert.ok(settlements.homes.every((home) => home.doorWidth >= 1.1 && home.obstacles.length === 5 && home.residentId && home.residentName && home.residents.length >= 1));
  assert.equal(settlements.homes.reduce((total, home) => total + home.residents.length, 0), 15, 'all five residents in each clan are housed');
  assert.equal(settlements.homes.filter((home) => home.residents.length === 2).length, 6, 'extended-family homes share space without multiplying the dwelling count');
  assert.equal(new Set(settlements.homes.map((home) => home.styleId)).size, 3, 'each clan uses its own coastal, forest, or volcanic house style');
  assert.equal(new Set(settlements.homes.map((home) => home.householdId)).size, 9, 'each open-door dwelling is assigned to one named household');
  assert.ok(settlements.obstacles.filter((obstacle) => obstacle.kind === 'home-wall').length >= 45);
  const home = settlements.homes[0];
  const localToWorld = (x, z) => ({
    x: home.center.x + Math.cos(home.group.rotation.y) * x + Math.sin(home.group.rotation.y) * z,
    z: home.center.z - Math.sin(home.group.rotation.y) * x + Math.cos(home.group.rotation.y) * z
  });
  const doorway = localToWorld(0, 1.85);
  const wall = localToWorld(-1.2, 1.85);
  assert.equal(isPositionBlocked(doorway.x, doorway.z, home.obstacles, { radius: 0.35, footY: 10 }), false, 'the front-center doorway remains walkable');
  assert.equal(isPositionBlocked(wall.x, wall.z, home.obstacles, { radius: 0.35, footY: 10 }), true, 'the adjacent wall still blocks entry');
  updateClanCamps(settlements, 4, 1, 0);
  assert.ok(settlements.camps.every((camp) => camp.hearth.flame.visible && camp.hearth.light.intensity > 0));
  updateClanCamps(settlements, 5, 1, 1);
  assert.ok(settlements.camps.every((camp) => !camp.hearth.flame.visible && camp.hearth.light.intensity === 0));
});

test('players and assigned NPCs can path through every clan-house doorway and back out', () => {
  const scene = new THREE.Scene();
  const settlements = createClanCamps(scene, () => 10);
  const movementObstacles = settlements.obstacles;

  for (const home of settlements.homes) {
    const playerRoute = findWalkablePath(home.approach, home.interior, movementObstacles, {
      radius: 0.32, footY: 10, cellSize: 0.2, padding: 4, snapRadius: 1, maxSearchNodes: 6000
    });
    assert.ok(playerRoute, `${home.clan.name} player route is open through ${home.householdId}`);
    let player = { x: home.approach.x, z: home.approach.z };
    for (const waypoint of playerRoute.slice(1)) {
      const dx = waypoint.x - player.x;
      const dz = waypoint.z - player.z;
      const distance = Math.hypot(dx, dz);
      const steps = Math.max(1, Math.ceil(distance / 0.07));
      for (let step = 0; step < steps; step += 1) {
        const movement = moveCircleWithObstacles(player, dx / steps, dz / steps, movementObstacles, {
          radius: 0.32, footY: 10, maxSubstep: 0.05
        });
        player = { x: movement.x, z: movement.z };
        assert.equal(isPositionBlocked(player.x, player.z, movementObstacles, { radius: 0.32, footY: 10 }), false,
          `${home.householdId} route stays clear of walls`);
      }
    }
    assert.ok(Math.hypot(player.x - home.interior.x, player.z - home.interior.z) < 0.42,
      `the player reaches the interior of ${home.householdId}`);
  }

  const simulation = createSettlerSimulation({ seed: 41041, heightAt: () => 10, homes: settlements.homes, obstacles: movementObstacles });
  assert.equal(simulation.settlers.length, ISLAND_SETTLERS.length);
  for (const home of settlements.homes) {
    const visitor = simulation.settlers.find((settler) => settler.id === home.residentId);
    assert.ok(visitor?.home, `${home.householdId} is assigned to its resident`);
    visitor.visitedHomeId = null;
    assert.equal(simulation.requestHomeVisit(visitor.id, 0), true, `${visitor.name} receives a walkable route home`);
    for (let frame = 0; frame < 1100 && visitor.visitedHomeId !== home.householdId; frame += 1) simulation.update(0.1, 0);
    assert.equal(visitor.visitedHomeId, home.householdId, `${visitor.name} actually walks into ${home.householdId}`);
    assert.ok(Math.hypot(visitor.x - home.interior.x, visitor.z - home.interior.z) < 0.42);
    assert.equal(simulation.requestHomeExit(visitor.id, 0), true, `${visitor.name} can route back through the doorway`);
    for (let frame = 0; frame < 900 && visitor.target; frame += 1) simulation.update(0.1, 0);
    assert.equal(visitor.target, null, `${visitor.name} completes the home exit route`);
    assert.ok(Math.hypot(visitor.x - home.approach.x, visitor.z - home.approach.z) < 0.42);
  }
});

test('all fifteen residents can route to shared household homes across terrain and clan walls', (t) => {
  const terrain = createTerrainGeometry(41041);
  t.after(() => terrain.dispose());
  const originalHeight = (x, z) => terrainSurfaceHeightAt(terrain, x, z);
  carveWaterfallChannel(terrain, originalHeight);
  const heightAt = (x, z) => terrainSurfaceHeightAt(terrain, x, z);
  const scene = new THREE.Scene();
  const settlements = createClanCamps(scene, heightAt, { terrainGeometry: terrain });
  const territory = createClanActivityVisuals(scene, heightAt);
  const obstacles = [...territory.obstacles, ...settlements.obstacles];
  const simulation = createSettlerSimulation({ seed: 41041, heightAt, homes: settlements.homes, obstacles });
  assert.equal(simulation.settlers.length, ISLAND_SETTLERS.length);
  assert.ok(simulation.settlers.every((resident) => resident.home?.residents.includes(resident.id)), 'extended-family residents share a reachable home interior');

  for (const home of settlements.homes) {
    const resident = simulation.settlers.find((settler) => settler.id === home.residentId);
    resident.visitedHomeId = null;
    assert.equal(simulation.requestHomeVisit(resident.id, 0), true, `${resident.name} can plan through clan boundaries and home walls`);
    for (let frame = 0; frame < 1500 && resident.visitedHomeId !== home.householdId; frame += 1) simulation.update(0.1, 0);
    assert.equal(resident.visitedHomeId, home.householdId, `${resident.name} reaches ${home.clan.name}'s assigned home`);
    assert.ok(Math.hypot(resident.x - home.interior.x, resident.z - home.interior.z) < 0.42);
  }
});

test('clan homes smooth their terrain pads and seat the floor into the sampled ground', (t) => {
  const terrain = createTerrainGeometry(41041);
  t.after(() => terrain.dispose());
  const heightAt = (x, z) => terrainSurfaceHeightAt(terrain, x, z);
  const scene = new THREE.Scene();
  const settlements = createClanCamps(scene, heightAt, { terrainGeometry: terrain });
  assert.equal(settlements.homes.length, 9);
  for (const home of settlements.homes) {
    assert.ok(home.terrainSpread < 0.8, `${home.householdId} terrain is smoothed beneath the footprint`);
    assert.ok(home.terrainSpread <= home.naturalTerrainSpread + 0.01, `${home.householdId} pad is less uneven than the untouched slope`);
    assert.ok(Math.abs(heightAt(home.center.x, home.center.z) - home.ground) < 0.02, `${home.householdId} footing matches its terrain`);
    assert.ok(Math.abs(home.group.position.y + 0.16 - home.ground) < 0.02, `${home.householdId} floor top meets the ground rather than floating above it`);
  }
});
