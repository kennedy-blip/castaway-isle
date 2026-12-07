import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerrainGeometry, terrainSurfaceHeightAt } from './terrain.js';
import { carveFreshwaterBasins } from './islandEcology.js';
import { carveWaterfallChannel } from './waterfallVisuals.js';
import {
  advanceHarborFerryService,
  HARBOR_DOCKS,
  HARBOR_FERRY_ROUTE,
  HARBOR_FERRYMEN,
  HARBOR_PASSENGERS,
  harborSecondsUntilDock,
  harborServiceStatus,
  createHarborFerryService
} from './harborFerry.js';

const SEED = 41041;

function advanceFor(service, seconds, options) {
  const frames = Math.ceil(seconds / 0.1);
  for (let frame = 0; frame < frames; frame += 1) advanceHarborFerryService(service, Math.min(0.1, seconds - frame * 0.1), options);
}

test('the two harbor landings sit on shore and the scheduled ferry route stays over water', (t) => {
  const terrain = createTerrainGeometry(SEED);
  t.after(() => terrain.dispose());
  carveFreshwaterBasins(terrain, { seed: SEED });
  carveWaterfallChannel(terrain, (x, z) => terrainSurfaceHeightAt(terrain, x, z));
  const heightAt = (x, z) => terrainSurfaceHeightAt(terrain, x, z);
  assert.equal(HARBOR_DOCKS.length, 2);
  for (const dock of HARBOR_DOCKS) {
    assert.ok(heightAt(dock.land.x, dock.land.z) > 1, `${dock.name} has walkable ground beside the pier`);
    assert.ok(heightAt(dock.water.x, dock.water.z) < -0.5, `${dock.name} has water deep enough to float a skiff`);
  }

  let maximumRouteHeight = -Infinity;
  for (let segment = 0; segment < HARBOR_FERRY_ROUTE.length - 1; segment += 1) {
    const from = HARBOR_FERRY_ROUTE[segment];
    const to = HARBOR_FERRY_ROUTE[segment + 1];
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z));
    for (let index = 0; index <= steps; index += 1) {
      const t = index / steps;
      maximumRouteHeight = Math.max(maximumRouteHeight, heightAt(from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t));
    }
  }
  assert.ok(maximumRouteHeight < 0, 'the crossing rounds the west coast without cutting across the island or islet');
});

test('permanent ferrymen cycle two passenger groups between the main shore and satellite islet', () => {
  const heightAt = () => 8;
  const surfaceAt = () => 0;
  const service = createHarborFerryService({ heightAt, surfaceAt });
  const initialStatus = harborServiceStatus(service);
  assert.equal(harborSecondsUntilDock(service, HARBOR_DOCKS[0].id), 0);
  assert.equal(harborSecondsUntilDock(service, HARBOR_DOCKS[1].id), initialStatus.secondsToArrival);
  assert.ok(initialStatus.secondsToArrival > HARBOR_FERRY_ROUTE.length * 30, 'the remote landing receives a realistic arrival estimate');
  assert.equal(service.crew.length, HARBOR_FERRYMEN.length);
  assert.equal(service.passengers.length, HARBOR_PASSENGERS.length);
  assert.ok(service.crew.every((person) => Number.isFinite(person.x + person.y + person.z)));

  advanceFor(service, 8.2, { heightAt, surfaceAt });
  assert.equal(service.status, 'underway');
  assert.equal(service.riders.length, 2, 'two waiting islanders board the scheduled ferry');
  const firstRiders = service.riders.map((person) => person.id);
  const firstDestination = service.toDockId;
  const firstTrip = service.tripDuration;
  assert.ok(firstTrip > 150, 'the route takes time rather than teleporting passengers');
  advanceFor(service, firstTrip + 0.2, { heightAt, surfaceAt });
  assert.equal(service.status, 'docked');
  assert.equal(service.currentDockId, firstDestination);
  assert.equal(service.arrivals, 1);
  assert.ok(firstRiders.every((id) => service.passengers.find((person) => person.id === id)?.dockId === firstDestination));
  assert.ok(service.passengers.every((person) => Number.isFinite(person.x + person.y + person.z)));

  advanceFor(service, 13.2, { heightAt, surfaceAt });
  assert.equal(service.status, 'underway', 'the ferry departs again after boarding at the far shore');
  assert.notDeepEqual(service.riders.map((person) => person.id), [], 'the return leg also carries passengers');
  advanceFor(service, service.tripDuration + 0.2, { heightAt, surfaceAt });
  assert.equal(service.currentDockId, HARBOR_DOCKS[0].id);
  assert.equal(service.arrivals, 2);
  assert.ok(service.crew.every((person) => person.activity === 'ferrying'));
  assert.equal(harborServiceStatus(service).ferrymen, 2);
});
