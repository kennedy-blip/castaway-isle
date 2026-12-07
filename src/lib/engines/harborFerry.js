import { createRowboatState } from './rowboatPhysics.js';

const TAU = Math.PI * 2;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

// Seed 41041's south-shore harbor and satellite-islet landing, joined by a protected lee-side route.
export const HARBOR_PLAYER_START = Object.freeze({ x: 0, z: 238.5, heading: 0 });

export const HARBOR_DOCKS = Object.freeze([
  Object.freeze({
    id: 'south-shoal-harbor', name: 'South Shoal Harbor',
    land: Object.freeze({ x: 0, z: 235 }), water: Object.freeze({ x: 0, z: 241 }),
    sign: 'SOUTH SHOAL', routeLabel: 'Main island'
  }),
  Object.freeze({
    id: 'satellite-islet-landing', name: 'Satellite-islet Landing',
    land: Object.freeze({ x: -295, z: 38 }), water: Object.freeze({ x: -286, z: 38 }),
    sign: 'ISLET CAMP', routeLabel: 'Satellite islet'
  })
]);

export const HARBOR_FERRY_SPEED = 1.45;
export const HARBOR_FERRY_DWELL_SECONDS = 13;
export const HARBOR_FERRY_ROUTE = Object.freeze([
  Object.freeze({ x: 0, z: 241 }),
  Object.freeze({ x: -100, z: 240 }),
  Object.freeze({ x: -200, z: 150 }),
  Object.freeze({ x: -255, z: 40 }),
  Object.freeze({ x: -286, z: 38 })
]);
export const HARBOR_FERRY_DEPARTURE_DELAY_SECONDS = 8;

export const HARBOR_FERRYMEN = Object.freeze([
  Object.freeze({
    id: 'samira-ferrymaster', name: 'Samira', title: 'Harbor ferrymaster', clanId: 'tideglass',
    familyRole: 'ferrymaster', bodyTint: '#a6cbb8', legTint: '#65796e', capeTint: '#438f83', hatTint: '#d2b987',
    wearsHat: true, wearsCape: true, elder: false, worksite: Object.freeze({ activity: 'ferrying' }),
    greeting: 'The South Shoal crossing follows the lee of the island. We wait for a gentle tide.'
  }),
  Object.freeze({
    id: 'jabari-ferryman', name: 'Jabari', title: 'Ferry oarsman', clanId: 'tideglass',
    familyRole: 'ferry oarsman', bodyTint: '#bb916e', legTint: '#66594e', capeTint: '#508f81', hatTint: '#c0a875',
    wearsHat: false, wearsCape: true, elder: false, worksite: Object.freeze({ activity: 'rowing' }),
    greeting: 'Keep your weight low in the skiff. The reef shallows are easier at slack water.'
  })
]);

export const HARBOR_PASSENGERS = Object.freeze([
  Object.freeze({
    id: 'nala-south-shoal', name: 'Nala', title: 'Harbor basket-weaver', clanId: 'tideglass', homeDockId: 'south-shoal-harbor',
    familyRole: 'traveler', bodyTint: '#d2b78c', legTint: '#756957', capeTint: '#75a59a', hatTint: '#c5ae81',
    wearsHat: true, wearsCape: false, elder: false, worksite: Object.freeze({ activity: 'waiting for the ferry' })
  }),
  Object.freeze({
    id: 'tamu-south-shoal', name: 'Tamu', title: 'Harbor net trader', clanId: 'tideglass', homeDockId: 'south-shoal-harbor',
    familyRole: 'traveler', bodyTint: '#91b7a5', legTint: '#596c61', capeTint: '#57968a', hatTint: '#c5a878',
    wearsHat: false, wearsCape: true, elder: false, worksite: Object.freeze({ activity: 'waiting for the ferry' })
  }),
  Object.freeze({
    id: 'pili-islet-camp', name: 'Pili', title: 'Islet fruit gatherer', clanId: 'rainwood', homeDockId: 'satellite-islet-landing',
    familyRole: 'traveler', bodyTint: '#bac58e', legTint: '#687259', capeTint: '#79956c', hatTint: '#c6ae7c',
    wearsHat: true, wearsCape: true, elder: false, worksite: Object.freeze({ activity: 'waiting for the ferry' })
  }),
  Object.freeze({
    id: 'kesi-islet-camp', name: 'Kesi', title: 'Islet camp tender', clanId: 'ashwake', homeDockId: 'satellite-islet-landing',
    familyRole: 'traveler', bodyTint: '#c59775', legTint: '#685c56', capeTint: '#a97055', hatTint: '#b9a487',
    wearsHat: false, wearsCape: true, elder: false, worksite: Object.freeze({ activity: 'waiting for the ferry' })
  })
]);

const dockById = new Map(HARBOR_DOCKS.map((dock) => [dock.id, dock]));
export const getHarborDock = (id) => dockById.get(id) || null;

export function nearestHarborDock(x, z, within = Infinity, position = 'land') {
  let selected = null;
  let distance = within;
  for (const dock of HARBOR_DOCKS) {
    const point = dock[position] || dock.land;
    const next = Math.hypot(point.x - x, point.z - z);
    if (next < distance) { selected = dock; distance = next; }
  }
  return selected ? { dock: selected, distance } : null;
}

function headingToward(from, to) {
  return Math.atan2(to.x - from.x, -(to.z - from.z));
}

function ferryRoute(fromDockId, toDockId) {
  const route = fromDockId === HARBOR_DOCKS[0].id ? HARBOR_FERRY_ROUTE : [...HARBOR_FERRY_ROUTE].reverse();
  return route.map((point) => ({ x: point.x, z: point.z }));
}

function routeLength(points) {
  return points.slice(1).reduce((length, point, index) => {
    const previous = points[index];
    return length + Math.hypot(point.x - previous.x, point.z - previous.z);
  }, 0);
}

function sampleRoute(points, distance) {
  let remaining = Math.max(0, distance);
  for (let index = 0; index < points.length - 1; index += 1) {
    const from = points[index];
    const to = points[index + 1];
    const segmentLength = Math.hypot(to.x - from.x, to.z - from.z);
    if (remaining <= segmentLength || index === points.length - 2) {
      const t = clamp(remaining / Math.max(0.001, segmentLength), 0, 1);
      return {
        x: from.x + (to.x - from.x) * t,
        z: from.z + (to.z - from.z) * t,
        yaw: headingToward(from, to),
        speedX: (to.x - from.x) / Math.max(0.001, segmentLength),
        speedZ: (to.z - from.z) / Math.max(0.001, segmentLength)
      };
    }
    remaining -= segmentLength;
  }
  const last = points.at(-1);
  return { x: last.x, z: last.z, yaw: 0, speedX: 0, speedZ: 0 };
}

function boatPoint(boat, offsetX, offsetZ) {
  const rightX = Math.cos(boat.yaw);
  const rightZ = Math.sin(boat.yaw);
  const forwardX = Math.sin(boat.yaw);
  const forwardZ = -Math.cos(boat.yaw);
  return {
    x: boat.x + rightX * offsetX + forwardX * offsetZ,
    z: boat.z + rightZ * offsetX + forwardZ * offsetZ
  };
}

function positionCrew(service) {
  const offsets = [[-0.28, 0.28], [0.28, -0.28]];
  service.crew.forEach((person, index) => {
    const point = boatPoint(service.boat, ...offsets[index]);
    person.x = point.x;
    person.y = service.boat.y + 0.34;
    person.z = point.z;
    person.heading = service.boat.yaw;
    person.moving = service.status === 'underway';
    person.activity = service.status === 'underway' ? 'rowing' : 'ferrying';
  });
}

function positionPassengersAtDock(service, person) {
  const dock = getHarborDock(person.dockId);
  if (!dock) return;
  const phase = service.elapsed * 0.42 + person.phase;
  const x = dock.land.x + person.shoreOffsetX + Math.sin(phase) * 0.68;
  const z = dock.land.z + person.shoreOffsetZ + Math.cos(phase * 0.78) * 0.46;
  person.x = x;
  person.y = service.heightAt(x, z) + 0.04;
  person.z = z;
  person.heading = Math.atan2(Math.cos(phase * 0.78), Math.cos(phase) * 0.72);
  person.moving = Math.abs(Math.cos(phase)) + Math.abs(Math.sin(phase * 0.78)) > 0.5;
  person.activity = person.dockId === service.currentDockId ? 'waiting for the ferry' : 'shore visit';
  person.onboard = false;
}

function boardWaitingPassengers(service) {
  const available = service.passengers
    .filter((person) => person.dockId === service.currentDockId && !person.onboard)
    .sort((a, b) => Number(b.homeDockId === service.currentDockId) - Number(a.homeDockId === service.currentDockId));
  service.riders = available.slice(0, 2);
  service.riders.forEach((person, index) => {
    person.onboard = true;
    person.targetDockId = service.toDockId;
    person.moving = false;
    person.activity = 'riding the ferry';
    person.seatIndex = index;
  });
}

function positionRiders(service) {
  const seatOffsets = [[-0.23, -0.48], [0.23, 0.48]];
  service.riders.forEach((person, index) => {
    const point = boatPoint(service.boat, ...seatOffsets[index % seatOffsets.length]);
    person.x = point.x;
    person.y = service.boat.y + 0.25;
    person.z = point.z;
    person.heading = service.boat.yaw;
    person.moving = false;
    person.activity = 'riding the ferry';
    person.onboard = true;
  });
}

function depart(service, surfaceAt) {
  service.fromDockId = service.currentDockId;
  service.toDockId = service.currentDockId === HARBOR_DOCKS[0].id ? HARBOR_DOCKS[1].id : HARBOR_DOCKS[0].id;
  service.routePoints = ferryRoute(service.fromDockId, service.toDockId);
  service.routeDistance = routeLength(service.routePoints);
  service.tripDuration = service.routeDistance / HARBOR_FERRY_SPEED;
  service.routeElapsed = 0;
  service.status = 'underway';
  const point = sampleRoute(service.routePoints, 0);
  service.boat.yaw = point.yaw;
  service.boat.vx = point.speedX * HARBOR_FERRY_SPEED;
  service.boat.vz = point.speedZ * HARBOR_FERRY_SPEED;
  service.boat.speed = HARBOR_FERRY_SPEED;
  service.boat.moored = false;
  service.boat.x = point.x;
  service.boat.z = point.z;
  service.boat.y = surfaceAt(point.x, point.z) + 0.12;
  boardWaitingPassengers(service);
  positionCrew(service);
  positionRiders(service);
  service.departures += 1;
}

function arrive(service, surfaceAt) {
  service.currentDockId = service.toDockId;
  service.fromDockId = service.currentDockId;
  service.toDockId = service.currentDockId === HARBOR_DOCKS[0].id ? HARBOR_DOCKS[1].id : HARBOR_DOCKS[0].id;
  const dock = getHarborDock(service.currentDockId);
  service.boat.x = dock.water.x;
  service.boat.z = dock.water.z;
  service.boat.y = surfaceAt(dock.water.x, dock.water.z) + 0.12;
  service.boat.vx = 0;
  service.boat.vz = 0;
  service.boat.speed = 0;
  service.boat.moored = true;
  service.status = 'docked';
  service.dwellRemaining = HARBOR_FERRY_DWELL_SECONDS;
  service.riders.forEach((person) => {
    person.onboard = false;
    person.dockId = service.currentDockId;
    person.targetDockId = null;
    person.activity = 'shore visit';
    person.moving = true;
  });
  service.riders = [];
  service.arrivals += 1;
  positionCrew(service);
  for (const person of service.passengers) positionPassengersAtDock(service, person);
}

export function createHarborFerryService({
  heightAt = () => 8,
  surfaceAt = () => 0,
  startDockId = HARBOR_DOCKS[0].id
} = {}) {
  const startingDock = getHarborDock(startDockId) || HARBOR_DOCKS[0];
  const boat = createRowboatState({
    id: 'south-shoal-ferry',
    x: startingDock.water.x,
    y: surfaceAt(startingDock.water.x, startingDock.water.z) + 0.12,
    z: startingDock.water.z,
    yaw: 0,
    moored: true
  });
  const crew = HARBOR_FERRYMEN.map((profile) => ({ ...profile, x: boat.x, y: boat.y + 0.34, z: boat.z, heading: boat.yaw, moving: false, activity: 'ferrying' }));
  const passengers = HARBOR_PASSENGERS.map((profile, index) => {
    const dock = getHarborDock(profile.homeDockId);
    const phase = index * Math.PI * 0.74 + 0.25;
    return {
      ...profile,
      dockId: profile.homeDockId,
      targetDockId: null,
      onboard: false,
      phase,
      shoreOffsetX: (index % 2 ? 1 : -1) * (0.5 + Math.floor(index / 2) * 0.35),
      shoreOffsetZ: index % 2 ? -0.6 : 0.55,
      x: dock.land.x,
      y: heightAt(dock.land.x, dock.land.z) + 0.04,
      z: dock.land.z,
      heading: 0,
      moving: false,
      activity: 'waiting for the ferry'
    };
  });
  const service = {
    docks: HARBOR_DOCKS,
    boat,
    crew,
    passengers,
    riders: [],
    currentDockId: startingDock.id,
    fromDockId: startingDock.id,
    toDockId: startingDock.id === HARBOR_DOCKS[0].id ? HARBOR_DOCKS[1].id : HARBOR_DOCKS[0].id,
    status: 'docked',
    dwellRemaining: HARBOR_FERRY_DEPARTURE_DELAY_SECONDS,
    routeElapsed: 0,
    tripDuration: 0,
    elapsed: 0,
    departures: 0,
    arrivals: 0,
    heightAt
  };
  positionCrew(service);
  for (const person of passengers) positionPassengersAtDock(service, person);
  return service;
}

/** A permanent two-stop service: board on the pier, row the lee-side crossing, unload, repeat. */
export function advanceHarborFerryService(service, dt, {
  surfaceAt = () => 0,
  heightAt = service?.heightAt || (() => 8)
} = {}) {
  if (!service) return service;
  const step = clamp(Number(dt) || 0, 0, 0.1);
  if (!step) return service;
  service.elapsed += step;
  service.heightAt = heightAt;

  if (service.status === 'underway') {
    service.routeElapsed = Math.min(service.tripDuration, service.routeElapsed + step);
    const routePoint = sampleRoute(service.routePoints, service.routeElapsed * HARBOR_FERRY_SPEED);
    service.boat.x = routePoint.x;
    service.boat.z = routePoint.z;
    service.boat.y = surfaceAt(service.boat.x, service.boat.z) + 0.12;
    service.boat.yaw = routePoint.yaw;
    service.boat.vx = routePoint.speedX * HARBOR_FERRY_SPEED;
    service.boat.vz = routePoint.speedZ * HARBOR_FERRY_SPEED;
    service.boat.speed = HARBOR_FERRY_SPEED;
    service.boat.oarPhase = (service.boat.oarPhase + step * 7.2) % TAU;
    service.boat.moored = false;
    positionCrew(service);
    positionRiders(service);
    if (service.routeElapsed >= service.tripDuration) arrive(service, surfaceAt);
  } else {
    service.boat.moored = true;
    service.boat.vx = 0;
    service.boat.vz = 0;
    service.boat.speed = 0;
    service.dwellRemaining = Math.max(0, service.dwellRemaining - step);
    for (const person of service.passengers) {
      if (!person.onboard) positionPassengersAtDock(service, person);
    }
    positionCrew(service);
    if (service.dwellRemaining <= 0) depart(service, surfaceAt);
  }
  return service;
}

export function harborSecondsUntilDock(service, dockId) {
  if (!service || !getHarborDock(dockId)) return Infinity;
  if (service.status === 'docked') {
    if (service.currentDockId === dockId) return 0;
    const route = ferryRoute(service.currentDockId, dockId);
    return service.dwellRemaining + routeLength(route) / HARBOR_FERRY_SPEED;
  }
  const remaining = Math.max(0, service.tripDuration - service.routeElapsed);
  if (service.toDockId === dockId) return remaining;
  if (service.fromDockId === dockId) {
    const returnRoute = ferryRoute(service.toDockId, dockId);
    return remaining + HARBOR_FERRY_DWELL_SECONDS + routeLength(returnRoute) / HARBOR_FERRY_SPEED;
  }
  return Infinity;
}

export function harborServiceStatus(service) {
  if (!service) return null;
  const dock = getHarborDock(service.currentDockId);
  return {
    status: service.status,
    currentDockId: service.currentDockId,
    currentDockName: dock?.name || 'Harbor',
    fromDockId: service.fromDockId,
    toDockId: service.toDockId,
    destinationName: getHarborDock(service.toDockId)?.name || 'Harbor',
    secondsToDeparture: service.status === 'docked' ? service.dwellRemaining : null,
    secondsToArrival: service.status === 'underway'
      ? Math.max(0, service.tripDuration - service.routeElapsed)
      : service.dwellRemaining + routeLength(ferryRoute(service.currentDockId, service.toDockId)) / HARBOR_FERRY_SPEED,
    passengersAboard: service.riders.length,
    totalPassengers: service.passengers.length,
    ferrymen: service.crew.length,
    departures: service.departures,
    arrivals: service.arrivals
  };
}
