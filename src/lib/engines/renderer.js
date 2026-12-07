import * as THREE from 'three';
import { get } from 'svelte/store';
import { createTerrain, terrainSurfaceHeightAt } from './terrain.js';
import { islandHeightAt, islandBiomeAt } from './noise.js';
import { createFixedLoop } from './gameLoop.js';
import { createInputRouter } from './inputRouter.js';
import { gameState, setGameController } from '../stores/game.js';
import { settings } from '../stores/settings.js';
import { publishCaption } from '../stores/captions.js';
import { theme as activeTheme } from '../stores/theme.js';
import { sampleOceanSurface, waveUniformData } from './oceanSurface.js';
import { blendSkyLighting, createLightningController, skyLighting, WEATHER_TRANSITION_SECONDS } from './sky.js';
import { tideHeight } from './tides.js';
import { updateWeather, weatherForcing } from './weather.js';
import { advanceVitals } from './vitals.js';
import { updateBodyTemperature } from './thermoModel.js';
import { igniteFire, addFireFuel, updateFire } from './fire.js';
import { placeBuild, validateBuildSite } from './buildSystem.js';
import { craftRecipe } from './crafting.js';
import { LANDMARKS } from './landmarks.js';
import { createPostProcessor, createQualityGovernor, renderScaleForQuality } from './postfx.js';
import { createGltfAssetLoader } from './gltfAssetLoader.js';
import { createInstancedResourceBatches, setInstancedResourceColor, setInstancedResourceVisible } from './instancedResources.js';
import { isDistanceLodActive } from './lod.js';
import { createWebGLRenderer } from './webglBackend.js';
import { createDynamicEnvironmentProbe } from './environmentProbe.js';
import { createShadowCascades, installShadowCascadesOnObject } from './shadowCascades.js';
import { createRaftState, stepRaft } from './raftPhysics.js';
import { createRowboatState, stepRowboat } from './rowboatPhysics.js';
import { advanceHarborFerryService, createHarborFerryService, getHarborDock, HARBOR_PLAYER_START, harborSecondsUntilDock, harborServiceStatus, nearestHarborDock } from './harborFerry.js';
import { createHarborVisuals } from './harborVisuals.js';
import { getHumanFacingYaw, HUMAN_TURN_RATE, playerMoveSpeed, selectHumanMotion, turnHumanYaw } from './humanMotion.js';
import { COYOTE_TIME_SECONDS, motionEaseFactor, stepGroundMotion } from './groundMotion.js';
import { createFeedbackSystem } from './feedbackSystem.js';
import { clampFirstPersonEntryPitch, geometrySafeCameraPosition, pushCameraOutOfGeometry, terrainSafeCameraPosition, terrainSafeFirstPersonCameraPose, keepCameraAboveGround } from './cameraRig.js';
import { createSettlerSimulation } from './settlers.js';
import { createSettlerActors, preparePlayerHumanRig, setSettlerShadow } from './settlerVisuals.js';
import { CLAN_HOUSING_CLEARINGS, createClanCamps, updateClanCamps } from './clanCamps.js';
import { carveWaterfallChannel, createWaterfallVisuals, updateWaterfallVisuals } from './waterfallVisuals.js';
import { createClanActivityVisuals, openClanGatesNear, setClanGateOpen } from './clanActivityVisuals.js';
import { createHumanAnimator } from './humanAnimation.js';
import { createWildlifeVisuals } from './wildlifeVisuals.js';
import { carveFreshwaterBasins, isInsideFreshwaterPond } from './islandEcology.js';
import { companionOrDefault, createCompanionChoice, createCompanionRuntime, normalizeCompanion, setCompanionMode, stepCompanion } from './companionAI.js';
import { createProceduralCompanion, updateProceduralCompanion } from './companionVisuals.js';
import { GRASS_WIND_UNIFORM, setGrassWindTime } from './foliageWind.js';
import { ART_DIRECTION_PALETTE as PALETTE } from './artDirectionPalette.js';
import { CANOPY_COVERAGE_HEIGHT, generateForestLayout } from './forestEcology.js';
import { createForestVisuals, setForestVisualQuality, updateForestVisuals } from './forestVisuals.js';
import { createPalmVisuals, setPalmVisualQuality, updatePalmVisuals } from './palmVisuals.js';
import { createMountainStipple, setMountainStippleQuality } from './mountainStipple.js';
import { moveCircleWithObstacles } from './worldCollision.js';
import { installStylizedShadingOnObject } from './stylizedShading.js';
import { getInteractableHighlightIntensity } from './resourceHighlight.js';
import { currentAt, deadReckon, poleStarLatitude } from './navigation.js';
import { attemptRescueDetection, canSeeSOSLetters, mirrorAlignment } from './signalSystem.js';
import { morseDuration, morseSequence } from './morse.js';
import { daylightAt, solarPosition } from './timeOfDay.js';
import { simulateEcology } from './ecologyMirror.js';
import { normalizeMysteryJournal, revealMysteryClues } from './mystery.js';
import { recordRetentionEvent } from './retentionRuntime.js';
import { travelPromptUnlocked } from './retention.js';
import oceanShader from '../../shaders/ocean_island.glsl?raw';

const SEED = 41041;
const WORLD_HALF = 410;
const TAU = Math.PI * 2;
const BLOOM_LAYER = 1;
const INTERACTABLE_HIGHLIGHT_RANGE = 4.6;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const lerp = (a, b, t) => a + (b - a) * t;

function seededRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let next = value;
    next = Math.imul(next ^ (next >>> 15), next | 1);
    next ^= next + Math.imul(next ^ (next >>> 7), next | 61);
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
  };
}

function makeSky(scene) {
  const geometry = new THREE.SphereGeometry(1000, 36, 24);
  const colors = [];
  const position = geometry.attributes.position;
  const heightWeights = new Float32Array(position.count);
  const upper = new THREE.Color(PALETTE.skyTeal);
  const middle = new THREE.Color(PALETTE.ridgeMist);
  const horizon = new THREE.Color(PALETTE.skyGold);
  const color = new THREE.Color();
  for (let i = 0; i < position.count; i += 1) {
    const height = clamp(position.getY(i) / 1000, -1, 1);
    heightWeights[i] = height;
    if (height > 0.02) color.copy(middle).lerp(upper, clamp((height - 0.02) / 0.9, 0, 1));
    else color.copy(horizon).lerp(middle, clamp((height + 1) / 1.02, 0, 1));
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const sky = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false }));
  sky.name = 'procedural island sky';
  scene.add(sky);
  scene.background = new THREE.Color(PALETTE.skyTeal);
  scene.fog = new THREE.FogExp2(PALETTE.ridgeMist, 0.00145);
  const hemisphere = new THREE.HemisphereLight(0xd7f0e7, 0x3a493b, 1.5);
  scene.add(hemisphere);
  // The directional source remains as the time-of-day model; CSM supplies the live scene lights.
  const sun = new THREE.DirectionalLight(0xffd4a7, 2.55);
  sun.position.set(-110, 130, 150);
  sun.castShadow = false;
  const disc = new THREE.Mesh(new THREE.SphereGeometry(8, 20, 14), new THREE.MeshBasicMaterial({ color: '#fff0c8', fog: false, toneMapped: false }));
  disc.layers.enable(BLOOM_LAYER);
  scene.add(disc);
  return {
    sky, sun, hemisphere, disc, heightWeights, colors: geometry.attributes.color,
    paletteTop: new THREE.Color(), paletteMiddle: new THREE.Color(), paletteHorizon: new THREE.Color(), paletteColor: new THREE.Color()
  };
}

function updateSkyPalette(skyState, lighting) {
  const { heightWeights, colors, paletteTop, paletteMiddle, paletteHorizon, paletteColor } = skyState;
  paletteTop.set(lighting.skyTop);
  paletteMiddle.set(lighting.skyMiddle);
  paletteHorizon.set(lighting.skyHorizon);
  for (let index = 0; index < heightWeights.length; index += 1) {
    const height = heightWeights[index];
    if (height > 0.02) paletteColor.copy(paletteMiddle).lerp(paletteTop, clamp((height - 0.02) / 0.9, 0, 1));
    else paletteColor.copy(paletteHorizon).lerp(paletteMiddle, clamp((height + 1) / 1.02, 0, 1));
    colors.setXYZ(index, paletteColor.r, paletteColor.g, paletteColor.b);
  }
  colors.needsUpdate = true;
}

function createOcean(scene) {
  const geometry = new THREE.PlaneGeometry(2600, 2600, 300, 300);
  geometry.rotateX(-Math.PI / 2);
  const [vertexSource, fragmentSource = ''] = oceanShader.split('##FRAGMENT');
  const vertexShader = vertexSource.replace('##VERTEX', '').trim();
  const fragmentShader = fragmentSource.trim();
  const waves = waveUniformData();
  const material = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader,
    fragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uWaveScale: { value: 1 },
      uSeaLevel: { value: 0 },
      uWaveBase: { value: waves.map((wave) => new THREE.Vector4(...wave.base)) },
      uWavePhase: { value: new Float32Array(waves.map((wave) => wave.phase)) },
      uCameraPosition: { value: new THREE.Vector3() },
      uSunDirection: { value: new THREE.Vector3(0.3, 0.8, -0.4) },
      uWaterColor: { value: new THREE.Color('#0c5265') },
      uShallowColor: { value: new THREE.Color('#43a998') },
      uFogColor: { value: new THREE.Color('#a8c9c9') },
      uFogDensity: { value: 0.00135 },
      uDaylight: { value: 0.72 }
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false
  });
  const water = new THREE.Mesh(geometry, material);
  water.name = 'six-wave Gerstner ocean';
  water.renderOrder = 1;
  scene.add(water);
  return water;
}

function addFoliage(scene, seed, heightAt = (x, z) => islandHeightAt(x, z, seed), day = 1, clearings = [], quality = 'balanced') {
  const random = seededRandom(seed + 803);
  const trees = generateForestLayout({
    seed, heightAt, isWater: isInsideFreshwaterPond, count: 520,
    clearings: [...clearings, ...CLAN_HOUSING_CLEARINGS]
  });
  const canopyTrees = trees.filter((tree) => tree.canopy !== false && tree.species !== 'palm');
  const palms = trees.filter((tree) => tree.species === 'palm' && tree.canopy !== false);
  const aboveTreeline = trees.filter((tree) => tree.y > CANOPY_COVERAGE_HEIGHT);
  const seasonalForest = createForestVisuals(scene, canopyTrees, { day, quality });
  const palmVisuals = createPalmVisuals(scene, palms, { quality });
  const mountainStipple = createMountainStipple(scene, aboveTreeline, { quality });
  const grassGeometry = new THREE.BufferGeometry();
  grassGeometry.setAttribute('position', new THREE.Float32BufferAttribute([
    -0.09, 0, 0, 0, 0.76, 0, 0.09, 0, 0,
    -0.07, 0, -0.03, 0, 0.55, -0.03, 0.07, 0, -0.03,
    -0.08, 0, 0.04, 0, 0.63, 0.04, 0.08, 0, 0.04
  ], 3));
  grassGeometry.setIndex([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  grassGeometry.computeVertexNormals();
  const grassMaterial = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, side: THREE.DoubleSide });
  grassMaterial.onBeforeCompile = (shader) => {
    shader.uniforms[GRASS_WIND_UNIFORM] = { value: 0 };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nuniform float ${GRASS_WIND_UNIFORM};`);
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\n  float windPhase = ${GRASS_WIND_UNIFORM} * 1.4 + instanceMatrix[3].x * 0.11 + instanceMatrix[3].z * 0.09;\n  transformed.x += sin(windPhase) * max(0.0, transformed.y) * 0.11;\n  transformed.z += cos(windPhase * 0.82) * max(0.0, transformed.y) * 0.06;\n#endif`);
    grassMaterial.userData.windShader = shader;
  };
  grassMaterial.customProgramCacheKey = () => 'castaway-instanced-grass-wind-v1';
  const grassCapacity = 1500;
  const grass = new THREE.InstancedMesh(grassGeometry, grassMaterial, grassCapacity);
  grass.name = 'instanced coastal grass';
  grass.castShadow = false;
  grass.receiveShadow = false;
  const grassDummy = new THREE.Object3D();
  let grassCount = 0;
  for (let attempt = 0; attempt < 4500 && grassCount < grassCapacity; attempt += 1) {
    const angle = random() * TAU;
    const radius = 18 + Math.sqrt(random()) * 216;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = heightAt(x, z);
    if (y < 2.5 || y > 27 || isInsideFreshwaterPond(x, z, 0.5) || clearings.some((zone) => Math.hypot(x - zone.x, z - zone.z) < zone.radius) || random() < 0.43) continue;
    grassDummy.position.set(x, y + 0.025, z);
    grassDummy.rotation.y = random() * TAU;
    const scale = 0.36 + random() * 0.58;
    grassDummy.scale.set(scale, scale, scale);
    grassDummy.updateMatrix();
    grass.setMatrixAt(grassCount, grassDummy.matrix);
    grass.setColorAt(grassCount, new THREE.Color(PALETTE.grass[0]).lerp(new THREE.Color(PALETTE.grass[1]), random()));
    grassCount += 1;
  }
  grass.count = grassCount;
  grass.computeBoundingSphere();
  if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
  scene.add(grass);

  const rockGeometry = new THREE.IcosahedronGeometry(1, 1);
  const rockMesh = new THREE.InstancedMesh(rockGeometry, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 }), 150);
  const dummy = new THREE.Object3D();
  const rocks = [];
  const rockClearings = [
    { x: 0, z: 235, radius: 10 }, { x: -61, z: -111, radius: 7 },
    ...CLAN_HOUSING_CLEARINGS.map((zone) => ({ ...zone, radius: zone.radius + 1.5 })),
    ...clearings.map((zone) => ({ ...zone, radius: zone.radius + 1.5 }))
  ];
  let rockCount = 0;
  for (let attempt = 0; attempt < 500 && rockCount < 150; attempt += 1) {
    const angle = random() * TAU;
    const radius = 75 + random() * 208;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = heightAt(x, z);
    if (y < 0.8 || y > 58 || isInsideFreshwaterPond(x, z, 0.6) || rockClearings.some((zone) => Math.hypot(x - zone.x, z - zone.z) < zone.radius) || random() < 0.55) continue;
    const scaleX = 0.45 + random() * 1.9;
    const scaleY = 0.35 + random() * 1.0;
    const scaleZ = 0.55 + random() * 1.5;
    dummy.position.set(x, y + scaleY * 0.45, z);
    dummy.rotation.set(random() * 0.24, random() * TAU, random() * 0.24);
    dummy.scale.set(scaleX, scaleY, scaleZ);
    dummy.updateMatrix();
    rockMesh.setMatrixAt(rockCount, dummy.matrix);
    rockMesh.setColorAt(rockCount, new THREE.Color(PALETTE.rock).offsetHSL(0, 0, (random() - 0.5) * 0.04));
    rocks.push({ x, y, z, radius: Math.max(scaleX, scaleZ) * 0.74, height: scaleY * 0.95, kind: 'boulder' });
    rockCount += 1;
  }
  rockMesh.count = rockCount;
  if (rockMesh.instanceColor) rockMesh.instanceColor.needsUpdate = true;
  rockMesh.computeBoundingSphere();
  rockMesh.castShadow = true;
  rockMesh.receiveShadow = true;
  scene.add(rockMesh);
  const treeObstacles = trees.map((tree) => ({
    type: 'circle', kind: 'tree', x: tree.x, z: tree.z, y: tree.y,
    radius: tree.radius, height: tree.height
  }));
  const rockObstacles = rocks.map((rock) => ({
    type: 'circle', kind: 'boulder', x: rock.x, z: rock.z, y: rock.y,
    radius: rock.radius, height: rock.height
  }));
  const fullCanopyTrees = trees.filter((tree) => tree.canopy !== false);
  return {
    trees, canopyTrees, fullCanopyTrees, palms, aboveTreeline, rocks,
    obstacles: [...treeObstacles, ...rockObstacles], seasonalForest, palmVisuals, mountainStipple,
    grass, grassCount
  };
}

function updateFoliage(foliage, elapsed, day = 1) {
  if (!foliage) return;
  updatePalmVisuals(foliage.palmVisuals, elapsed);
  const grassShader = foliage.grass.material.userData.windShader;
  setGrassWindTime(grassShader, elapsed);
  updateForestVisuals(foliage.seasonalForest, elapsed, day);
}

function setFoliageQuality(foliage, quality) {
  if (!foliage) return;
  setPalmVisualQuality(foliage.palmVisuals, quality);
  setForestVisualQuality(foliage.seasonalForest, quality);
  setMountainStippleQuality(foliage.mountainStipple, quality);
}


function addClouds(scene) {
  const random = seededRandom(SEED + 77);
  const clouds = [];
  let count = 0;
  for (let i = 0; i < 15; i += 1) {
    const puffs = [];
    for (let puff = 0; puff < 4 + Math.floor(random() * 4); puff += 1) {
      puffs.push({ x: (random() - 0.5) * 23, y: random() * 3.5, z: (random() - 0.5) * 11, size: 5 + random() * 6, color: 0.9 + random() * 0.1 });
    }
    const angle = random() * TAU;
    const radius = 350 + random() * 340;
    clouds.push({ angle, radius, y: 96 + random() * 80, speed: (0.0017 + random() * 0.0025) * (random() > 0.5 ? 1 : -1), puffs, start: count });
    count += puffs.length;
  }
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: '#f2e4d2', roughness: 1, transparent: true, opacity: 0.42, depthWrite: false }), count);
  mesh.name = 'instanced tropical cumulus';
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  const dummy = new THREE.Object3D();
  clouds.forEach((cloud) => cloud.puffs.forEach((puff, localIndex) => {
    const index = cloud.start + localIndex;
    dummy.position.set(Math.cos(cloud.angle) * cloud.radius + puff.x, cloud.y + puff.y, Math.sin(cloud.angle) * cloud.radius + puff.z);
    dummy.scale.set(puff.size, puff.size * 0.42, puff.size * 0.62);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
    mesh.setColorAt(index, new THREE.Color(puff.color, puff.color * 0.99, puff.color * 0.96));
  }));
  mesh.count = count;
  mesh.computeBoundingSphere();
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  scene.add(mesh);
  return { mesh, clouds, dummy };
}

function updateClouds(cloudState, delta) {
  const { mesh, clouds, dummy } = cloudState;
  clouds.forEach((cloud) => {
    cloud.angle += cloud.speed * delta;
    const centerX = Math.cos(cloud.angle) * cloud.radius;
    const centerZ = Math.sin(cloud.angle) * cloud.radius;
    cloud.puffs.forEach((puff, localIndex) => {
      dummy.position.set(centerX + puff.x, cloud.y + puff.y, centerZ + puff.z);
      dummy.scale.set(puff.size, puff.size * 0.42, puff.size * 0.62);
      dummy.updateMatrix();
      mesh.setMatrixAt(cloud.start + localIndex, dummy.matrix);
    });
  });
  mesh.instanceMatrix.needsUpdate = true;
}


function addGulls(scene) {
  const material = new THREE.MeshStandardMaterial({ color: '#f2eee2', roughness: 0.85 });
  const birds = [];
  for (let index = 0; index < 5; index += 1) {
    const group = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), material);
    body.scale.set(1.3, 0.65, 0.7);
    group.add(body);
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 1.2, 3, 5), material);
      wing.position.x = side * 0.6;
      wing.rotation.z = side * 1.32;
      group.add(wing);
    }
    group.userData = { angle: index / 5 * TAU, radius: 34 + index * 5, speed: 0.075 + index * 0.009, phase: index * 1.7 };
    scene.add(group);
    birds.push(group);
  }
  return birds;
}

function createActor(scene) {
  const actor = new THREE.Group();
  actor.name = 'survivor';
  const skin = new THREE.MeshStandardMaterial({ color: '#c99066', roughness: 0.82 });
  const shirt = new THREE.MeshStandardMaterial({ color: '#df784c', roughness: 0.85 });
  const shorts = new THREE.MeshStandardMaterial({ color: '#304b48', roughness: 0.92 });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.65, 5, 9), shirt);
  torso.position.y = 1.12;
  actor.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 12), skin);
  head.position.y = 1.95;
  actor.add(head);
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.48, 4, 7), skin);
    arm.position.set(side * 0.51, 1.2, 0);
    arm.rotation.z = -side * 0.15;
    actor.add(arm);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.5, 4, 7), shorts);
    leg.position.set(side * 0.19, 0.18, 0);
    actor.add(leg);
  }
  actor.traverse((object) => { if (object.isMesh) { object.castShadow = true; object.receiveShadow = true; } });
  scene.add(actor);
  return actor;
}

function createWreck(scene) {
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: '#674a35', roughness: 0.96 });
  const sail = new THREE.MeshStandardMaterial({ color: '#cbb995', roughness: 1, side: THREE.DoubleSide });
  const hull = new THREE.Mesh(new THREE.CapsuleGeometry(1.2, 8, 4, 8), wood);
  hull.rotation.z = Math.PI / 2;
  hull.position.y = 0.8;
  group.add(hull);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 8.6, 7), wood);
  mast.position.set(0.3, 4.5, 0.2);
  mast.rotation.z = 0.25;
  group.add(mast);
  const tornSail = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 4.2), sail);
  tornSail.position.set(1.1, 4.7, 0.25);
  tornSail.rotation.y = 0.6;
  group.add(tornSail);
  group.position.set(-5, 0.1, 242);
  group.rotation.y = 0.4;
  group.traverse((object) => { if (object.isMesh) { object.castShadow = true; object.receiveShadow = true; } });
  scene.add(group);
  return group;
}

function makeWaterfallClearings(waterfall) {
  if (!waterfall?.flowRoute?.length) return [];
  const clearings = [
    { x: waterfall.profile.x, z: waterfall.profile.crestZ, radius: 7.5 },
    { x: waterfall.profile.x, z: waterfall.profile.plungeZ, radius: waterfall.profile.poolRadius + 2.5 }
  ];
  for (let index = 0; index < waterfall.flowRoute.length - 1; index += 1) {
    const start = waterfall.flowRoute[index];
    const end = waterfall.flowRoute[index + 1];
    const distance = Math.hypot(end.x - start.x, end.z - start.z);
    const steps = Math.max(1, Math.ceil(distance / 3));
    for (let step = 0; step <= steps; step += 1) {
      const t = step / steps;
      clearings.push({ x: start.x + (end.x - start.x) * t, z: start.z + (end.z - start.z) * t, radius: 3.2 });
    }
  }
  return clearings;
}

function createResources(scene, seed, heightAt = (x, z) => islandHeightAt(x, z, seed), clearings = []) {
  const random = seededRandom(seed + 991);
  const nodes = [];
  const materials = {
    stick: new THREE.MeshStandardMaterial({ color: '#8a6042', roughness: 1 }), stone: new THREE.MeshStandardMaterial({ color: '#89958f', roughness: 1 }),
    coconut: new THREE.MeshStandardMaterial({ color: PALETTE.coconut, roughness: 0.95 }), fiber: new THREE.MeshStandardMaterial({ color: '#a2a773', roughness: 1 }),
    palmLeaf: new THREE.MeshStandardMaterial({ color: PALETTE.foliage[3], roughness: 0.95, side: THREE.DoubleSide }), clay: new THREE.MeshStandardMaterial({ color: '#a87551', roughness: 1 }),
    flint: new THREE.MeshStandardMaterial({ color: '#313c3d', roughness: 0.55, metalness: 0.12 }), bamboo: new THREE.MeshStandardMaterial({ color: '#9ba766', roughness: 0.85 }),
    shell: new THREE.MeshStandardMaterial({ color: '#d4ad91', roughness: 0.55 }), driftwood: new THREE.MeshStandardMaterial({ color: '#654d3c', roughness: 1 }),
    resin: new THREE.MeshStandardMaterial({ color: '#d18a43', roughness: 0.3, emissive: '#4d2609', emissiveIntensity: 0.25 })
  };
  const geometries = {
    stick: new THREE.CylinderGeometry(0.08, 0.12, 1.4, 5), stone: new THREE.IcosahedronGeometry(0.42, 1), coconut: new THREE.SphereGeometry(0.34, 10, 8),
    fiber: new THREE.CapsuleGeometry(0.07, 0.55, 3, 5), palmLeaf: new THREE.ConeGeometry(0.3, 1.1, 5), clay: new THREE.DodecahedronGeometry(0.38, 0),
    flint: new THREE.OctahedronGeometry(0.38, 0), bamboo: new THREE.CylinderGeometry(0.09, 0.12, 1.7, 6), shell: new THREE.ConeGeometry(0.28, 0.4, 7),
    driftwood: new THREE.CylinderGeometry(0.13, 0.19, 1.5, 6), resin: new THREE.SphereGeometry(0.2, 9, 8)
  };
  const addNode = (type, x, z, scale = 1, yaw = 0) => {
    const y = heightAt(x, z);
    if (y < 0.1 || y > 50 || isInsideFreshwaterPond(x, z, 0.8) || clearings.some((zone) => Math.hypot(x - zone.x, z - zone.z) < zone.radius + 0.8)) return;
    const low = ['stick', 'driftwood', 'bamboo', 'palmLeaf', 'fiber'].includes(type);
    nodes.push({
      position: new THREE.Vector3(x, y + (low ? 0.2 : 0.42), z),
      rotation: new THREE.Euler(0.05, yaw, ['stick', 'driftwood', 'bamboo'].includes(type) ? Math.PI / 2 : 0.03),
      scale: new THREE.Vector3(scale, scale, scale),
      visible: true,
      userData: { resource: type, resourceId: `${type}:${x.toFixed(2)}:${z.toFixed(2)}`, available: true }
    });
  };
  const types = Object.keys(geometries);
  for (let i = 0; i < 126; i += 1) {
    const angle = random() * TAU;
    const radius = 10 + Math.sqrt(random()) * 220;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const height = heightAt(x, z);
    if (height < 0.7 || height > 52 || isInsideFreshwaterPond(x, z, 0.8)) continue;
    addNode(types[Math.floor(random() * types.length)], x, z, 0.72 + random() * 0.62, random() * TAU);
  }
  addNode('stick', 1.6, 235.2, 0.82, 0.3);
  addNode('stone', -2.7, 234.6, 0.9, 1.2);
  addNode('coconut', 0.2, 231, 0.92, 0.6);
  addNode('fiber', 2.5, 233.2, 1, 2.1);
  addNode('palmLeaf', -1.3, 233.1, 0.9, 0.4);
  addNode('flint', 4, 235.1, 0.82, 1.5);
  addNode('clay', -4.4, 235.2, 0.9, 2.7);
  // A second leaf and fiber make the first tinder + flint-and-steel route attainable from the spawn cluster.
  addNode('palmLeaf', 4.2, 232.2, 0.84, 1.1);
  addNode('fiber', -3.4, 232.4, 0.88, 2.2);
  createInstancedResourceBatches(scene, nodes, { geometries, materials });
  return nodes;
}

function addBeam(group, from, to, radius, material) {
  const start = new THREE.Vector3(...from);
  const end = new THREE.Vector3(...to);
  const direction = end.clone().sub(start);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.8, radius, direction.length(), 6), material);
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  mesh.castShadow = true;
  group.add(mesh);
  return mesh;
}

function createStructureVisual(type) {
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: '#826042', roughness: 0.92 });
  const dark = new THREE.MeshStandardMaterial({ color: '#5d4432', roughness: 0.96 });
  const leaves = new THREE.MeshStandardMaterial({ color: '#597c4c', roughness: 0.94, side: THREE.DoubleSide });
  const box = (w, h, d, x, y, z, material = wood, rotation = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotation;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  if (type === 'raftFrame' || type === 'raft') {
    for (let i = 0; i < 5; i += 1) box(4, 0.16, 0.42, 0, 0.5, (i - 2) * 0.68, i % 2 ? wood : dark);
    for (const x of [-1.75, 1.75]) addBeam(group, [x, 0.35, -3.5], [x, 0.35, 3.5], 0.13, dark);
    for (const z of [-3.5, 3.5]) addBeam(group, [-2, 0.36, z], [2, 0.36, z], 0.1, wood);
  } else if (type === 'platform') {
    for (let i = 0; i < 5; i += 1) box(3.3, 0.14, 0.48, 0, 0.45, (i - 2) * 0.55, i % 2 ? wood : dark);
  } else if (type === 'leanTo' || type === 'lean-to' || type === 'aframe') {
    const tall = type === 'aframe';
    const front = tall ? 2.65 : 1.1;
    const back = tall ? 2.65 : 2.25;
    for (const x of [-1.7, 1.7]) {
      addBeam(group, [x, 0, -1.25], [x, back, -1.25], 0.09, dark);
      addBeam(group, [x, 0, 1.25], [x, front, 1.25], 0.09, dark);
      addBeam(group, [x, back, -1.25], [x, front, 1.25], 0.075, wood);
    }
    for (let i = 0; i < 5; i += 1) {
      const t = i / 4;
      box(3.5, 0.08, 0.43, 0, lerp(back, front, t), lerp(-1.25, 1.25, t), i % 2 ? leaves : wood, -0.35);
    }
  } else if (type === 'wall' || type === 'door') {
    box(3, 2.1, 0.18, 0, 1.1, 0, leaves);
    addBeam(group, [-1.6, 0, 0], [-1.6, 2.3, 0], 0.08, dark);
    addBeam(group, [1.6, 0, 0], [1.6, 2.3, 0], 0.08, dark);
    if (type === 'door') box(1, 1.95, 0.14, 0, 1, -0.1, wood);
  } else if (type === 'dryingRack') {
    for (const x of [-0.9, 0.9]) addBeam(group, [x, 0, 0], [x, 1.7, 0], 0.07, dark);
    addBeam(group, [-1, 1.65, 0], [1, 1.65, 0], 0.06, wood);
  } else if (type === 'rainCollector') {
    for (const x of [-1, 1]) addBeam(group, [x, 0, 0], [x, 1.5, 0], 0.07, dark);
    box(2.5, 0.08, 1.7, 0, 1.45, 0, leaves);
  } else if (type === 'storageCrate') {
    box(1.2, 0.8, 1.1, 0, 0.45, 0, dark);
    box(1.26, 0.08, 1.16, 0, 0.9, 0, wood);
  } else {
    addBeam(group, [-1, 0, -1], [1, 1.4, 1], 0.08, wood);
    addBeam(group, [1, 0, -1], [-1, 1.4, 1], 0.08, wood);
  }
  return group;
}

function addRaftRigVisual(group) {
  if (!group || group.userData.rigged) return;
  const mastMaterial = new THREE.MeshStandardMaterial({ color: '#684d37', roughness: 0.92 });
  const sailMaterial = new THREE.MeshStandardMaterial({ color: '#c7b592', roughness: 0.95, side: THREE.DoubleSide });
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 4.1, 7), mastMaterial);
  mast.position.set(0, 2.55, 0);
  group.add(mast);
  const sail = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 3.1), sailMaterial);
  sail.position.set(0.8, 3, 0);
  sail.rotation.y = Math.PI / 2;
  group.add(sail);
  const keel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 4.5), mastMaterial);
  keel.position.y = -0.18;
  group.add(keel);
  group.userData.rigged = true;
}

function createFireVisual() {
  const group = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: '#73756c', roughness: 1 });
  const wood = new THREE.MeshStandardMaterial({ color: '#553926', roughness: 1 });
  const flameMaterial = new THREE.MeshStandardMaterial({ color: '#ff8b38', emissive: '#fa4e11', emissiveIntensity: 1.7, roughness: 0.25, transparent: true, opacity: 0.9 });
  for (let i = 0; i < 8; i += 1) {
    const angle = i / 8 * TAU;
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 0), stone);
    rock.position.set(Math.cos(angle) * 0.68, 0.15, Math.sin(angle) * 0.68);
    rock.scale.set(1.2, 0.7, 0.9);
    group.add(rock);
  }
  for (let i = 0; i < 3; i += 1) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 1.1, 6), wood);
    log.position.y = 0.25;
    log.rotation.z = Math.PI / 2;
    log.rotation.y = i * Math.PI / 3;
    group.add(log);
  }
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.2, 9), flameMaterial);
  flame.layers.enable(BLOOM_LAYER);
  flame.position.y = 0.8;
  group.add(flame);
  const light = new THREE.PointLight('#ff8c4d', 2.4, 20, 1.5);
  light.position.y = 1.4;
  group.add(light);
  group.userData = { flame, light };
  group.traverse((object) => { if (object.isMesh) object.castShadow = true; });
  return group;
}

function findWater(x, z, time, seaLevel, weather, heightAt = (px, pz) => islandHeightAt(px, pz, SEED)) {
  for (let radius = 0.75; radius <= 28; radius += 0.65) {
    for (let index = 0; index < 24; index += 1) {
      const angle = index / 24 * TAU;
      const px = x + Math.cos(angle) * radius;
      const pz = z + Math.sin(angle) * radius;
      const ground = heightAt(px, pz);
      const surface = sampleOceanSurface(px, pz, time, { weather, seaLevel });
      if (ground < surface.height + 0.2) return { x: px, y: surface.height + 0.12, z: pz };
    }
  }
  return null;
}

function disposeSceneResources(root) {
  const geometries = new Set();
  const materials = new Set();
  const skeletons = new Set();
  const textures = new Set();
  root?.traverse?.((object) => {
    if (object.geometry) geometries.add(object.geometry);
    if (object.isSkinnedMesh && object.skeleton) skeletons.add(object.skeleton);
    for (const material of (Array.isArray(object.material) ? object.material : [object.material])) {
      if (!material) continue;
      materials.add(material);
      for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
    }
  });
  const bitmaps = new Set();
  for (const texture of textures) {
    const images = Array.isArray(texture.image) ? texture.image : [texture.image];
    for (const image of images) if (typeof image?.close === 'function') bitmaps.add(image);
  }
  for (const bitmap of bitmaps) bitmap.close();
  for (const texture of textures) texture.dispose();
  for (const material of materials) material.dispose();
  for (const geometry of geometries) geometry.dispose();
  for (const skeleton of skeletons) skeleton.dispose();
}

function smoothAngle(current, target, amount) {
  const difference = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + difference * amount;
}

export function createWorldRenderer(canvas, { onAction = () => {}, onStats = () => {}, onFeedback = () => {} } = {}) {
  const savedState = get(gameState);
  const savedPlayer = savedState.player || {};
  const savedCompanion = companionOrDefault(savedState.companion);
  const initialQuality = get(settings).quality || 'balanced';
  let quality = initialQuality;
  let foliage = null;
  let basePixelRatio = Math.min(window.devicePixelRatio || 1, 1.65);
  const scene = new THREE.Scene();
  const renderer = createWebGLRenderer(canvas, { pixelRatio: basePixelRatio * renderScaleForQuality(quality) });
  renderer.setSize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight, false);
  const postFx = createPostProcessor(renderer, { bloomLayer: BLOOM_LAYER, quality });
  const environmentProbe = createDynamicEnvironmentProbe(renderer, scene, {
    onError: (error) => console.warn('PMREM environment unavailable; retaining hemisphere and sun lighting.', error)
  });
  const qualityGovernor = createQualityGovernor({ quality, onChange: (change) => {
    quality = change.quality;
    postFx.setQuality(quality);
    shadowCascades.setQuality(quality);
    setFoliageQuality(foliage, quality);
    shadowFrustumFov = camera.fov;
    renderer.setPixelRatio(basePixelRatio * renderScaleForQuality(quality));
    resize();
    settings.update((current) => ({ ...current, quality }));
    gameState.notify(`Performance governor: ${quality} render scale · ${change.reason}.`, 'info');
  } });
  let selectedTheme = 'obsidian';
  const unsubscribeTheme = activeTheme.subscribe((value) => { selectedTheme = value; });
  const camera = new THREE.PerspectiveCamera(59, 1, 0.1, 1800);
  const feedback = createFeedbackSystem();
  const lightningController = createLightningController({ seed: SEED + 771 });
  let feedbackFrameScale = 1;
  let lightningStrength = 0;
  const world = createTerrain(SEED);
  const freshwaterPonds = carveFreshwaterBasins(world.geometry, { seed: SEED });
  const initialTerrainHeight = (x, z) => terrainSurfaceHeightAt(world.geometry, x, z);
  carveWaterfallChannel(world.geometry, initialTerrainHeight);
  scene.add(world);
  const terrainHeight = (x, z) => terrainSurfaceHeightAt(world.geometry, x, z);
  let settlerSimulation;
  const clanCamps = createClanCamps(scene, terrainHeight, { terrainGeometry: world.geometry });
  const clanActivity = createClanActivityVisuals(scene, terrainHeight);
  const sky = makeSky(scene);
  const shadowCascades = createShadowCascades({ camera, scene, sun: sky.sun, quality });
  let shadowFrustumFov = camera.fov;
  function updateShadowFrustums() {
    shadowCascades.updateFrustums();
    shadowFrustumFov = camera.fov;
  }
  function installWorldShading(root) {
    const installedShadowMaterials = installShadowCascadesOnObject(shadowCascades.csm, root);
    installStylizedShadingOnObject(root);
    if (installedShadowMaterials > 0) updateShadowFrustums();
  }
  const signalGlint = new THREE.Mesh(
    new THREE.SphereGeometry(0.48, 14, 10),
    new THREE.MeshBasicMaterial({ color: '#fff3a8', transparent: true, opacity: 0.95, fog: false, toneMapped: false })
  );
  signalGlint.name = 'signal mirror glint';
  signalGlint.visible = false;
  signalGlint.layers.enable(BLOOM_LAYER);
  const signalGlintDirection = new THREE.Vector3(0, 0.2, -1);
  let signalGlintAimed = Boolean(savedState.signal?.mirrorAligned);
  scene.add(signalGlint);
  const water = createOcean(scene);
  const waterfall = createWaterfallVisuals(scene, terrainHeight, { spring: freshwaterPonds.find((pond) => pond.id === 'veilwater-spring') });
  const waterfallClearings = makeWaterfallClearings(waterfall);
  foliage = addFoliage(scene, SEED, terrainHeight, savedState.day || 1, waterfallClearings, quality);
  const wildlife = createWildlifeVisuals(scene, { seed: SEED, heightAt: terrainHeight, trees: foliage.fullCanopyTrees, ponds: freshwaterPonds });
  const clouds = addClouds(scene);
  const gulls = addGulls(scene);
  const wreck = createWreck(scene);
  const actor = createActor(scene);
  const animatedActor = new THREE.Group();
  animatedActor.name = 'animated castaway survivor';
  animatedActor.visible = false;
  scene.add(animatedActor);
  let characterAnimator = null;
  let characterReady = false;
  let settlerActors = [];
  let ferryActors = [];
  let harborService;
  let harborVisuals;
  const gltfAssets = createGltfAssetLoader(renderer);
  let activeGesture = null;
  let hostPaused = false;
  let destroyed = false;
  const initialYaw = (savedPlayer.heading || 0) * Math.PI / 180;
  let visualYaw = Math.PI - initialYaw;
  gltfAssets.loader.load('/models/castaway-human.glb', (gltf) => {
    if (destroyed) { disposeSceneResources(gltf.scene); return; }
    const rig = gltf.scene;
    preparePlayerHumanRig(rig);
    installWorldShading(rig);
    const bounds = new THREE.Box3();
    rig.updateMatrixWorld(true);
    rig.traverse((object) => { if (object.isMesh && object.visible) bounds.expandByObject(object); });
    const height = bounds.getSize(new THREE.Vector3()).y;
    if (!Number.isFinite(height) || height < 0.5) { disposeSceneResources(rig); return; }
    const scale = 1.72 / height;
    rig.scale.setScalar(scale);
    rig.updateMatrixWorld(true);
    const scaledBounds = new THREE.Box3().setFromObject(rig);
    rig.position.y -= scaledBounds.min.y;
    const clips = gltf.animations || [];
    const requiredClips = ['Idle', 'Walking_A', 'Running_A', 'Jump_Full_Short'];
    if (!requiredClips.every((name) => clips.some((clip) => clip.name === name))) { disposeSceneResources(rig); return; }
    animatedActor.add(rig);
    characterAnimator = createHumanAnimator(rig, clips);
    characterAnimator.transition({ clip: 'Idle', timeScale: 1, loop: true });
    characterReady = true;
    animatedActor.visible = !player.firstPerson;
    actor.visible = false;
    settlerActors = createSettlerActors(scene, rig, clips, settlerSimulation.settlers);
    ferryActors = createSettlerActors(scene, rig, clips, [...harborService.crew, ...harborService.passengers]);
    for (const settlerActor of [...settlerActors, ...ferryActors]) installWorldShading(settlerActor.group);
    console.info('Castaway survivor glTF ready ·', clips.length, 'animation clips ·', settlerActors.length, 'island settlers ·', ferryActors.length, 'harbor visitors');
  }, undefined, (error) => {
    if (!destroyed) console.warn('Castaway survivor glTF unavailable; using procedural fallback.', error);
  });
  const resources = createResources(scene, SEED, terrainHeight, [...waterfallClearings, ...CLAN_HOUSING_CLEARINGS]);
  const depleted = new Set(savedState.depletedResources || []);
  for (const node of resources) if (depleted.has(node.userData.resourceId)) setInstancedResourceVisible(node, false);
  const resourceObstacles = resources
    .filter((node) => node.userData.resource === 'stone')
    .map((node) => ({ type: 'circle', kind: 'stone', x: node.position.x, z: node.position.z, y: node.position.y, radius: 0.42, height: 0.5, source: node }));
  const waterfallObstacles = (waterfall?.stones || []).map((rock) => ({
    type: 'circle', kind: 'boulder', x: rock.position.x, z: rock.position.z,
    y: terrainHeight(rock.position.x, rock.position.z), radius: Math.max(rock.scale.x, rock.scale.z) * 0.78, height: rock.scale.y * 1.1
  }));
  const worldObstacles = [...foliage.obstacles, ...resourceObstacles, ...waterfallObstacles, ...clanActivity.obstacles, ...clanCamps.obstacles];
  settlerSimulation = createSettlerSimulation({
    seed: SEED, heightAt: terrainHeight, homes: clanCamps.homes, obstacles: worldObstacles
  });
  const builtVisuals = new Map();
  let raftVisual = null;
  for (const piece of savedState.built || []) {
    const visual = createStructureVisual(piece.type);
    visual.position.set(piece.x, piece.y || 0, piece.z);
    visual.rotation.y = piece.rotation || 0;
    scene.add(visual);
    builtVisuals.set(piece.id, visual);
    if (piece.type === 'raftFrame' || piece.type === 'raft') raftVisual = visual;
  }
  if (raftVisual && savedState.raft?.seaworthy) addRaftRigVisual(raftVisual);
  const savedClock = Number.isFinite(savedState.clock) ? savedState.clock : 6.1;
  let islandDay = Math.max(1, savedState.day || 1);
  let lastTrackedDay = islandDay;
  const savedPlayerX = Number.isFinite(savedPlayer.x) ? savedPlayer.x : HARBOR_PLAYER_START.x;
  const savedPlayerZ = Number.isFinite(savedPlayer.z) ? savedPlayer.z : HARBOR_PLAYER_START.z;
  const savedHeading = ((Number(savedPlayer.heading) || 0) % 360 + 360) % 360;
  const legacyHarborSpawn = Math.hypot(savedPlayerX, savedPlayerZ - 235) < 0.75
    && (savedHeading < 1 || savedHeading > 359)
    && !savedPlayer.swimming && !savedPlayer.diving
    && !savedState.raft?.aboard && !savedState.rowboat?.aboard && !savedState.ferry?.playerAboard;
  const startX = legacyHarborSpawn ? HARBOR_PLAYER_START.x : savedPlayerX;
  const startZ = legacyHarborSpawn ? HARBOR_PLAYER_START.z : savedPlayerZ;
  const spawnGround = terrainHeight(startX, startZ);
  const savedPlayerY = !legacyHarborSpawn && Number.isFinite(savedPlayer.y) && (savedPlayer.y !== 0 || islandDay > 1)
    ? savedPlayer.y
    : spawnGround;
  const startPlayerY = savedPlayer.swimming ? savedPlayerY : Math.max(savedPlayerY, spawnGround);
  const initialFirstPerson = Boolean(get(settings).firstPerson);
  let player = {
    x: startX,
    y: startPlayerY,
    z: startZ,
    vx: 0, vy: 0, vz: 0, yaw: (savedPlayer.heading || 0) * Math.PI / 180,
    pitch: initialFirstPerson ? clampFirstPersonEntryPitch(-0.13) : -0.13,
    grounded: savedPlayer.grounded !== false, coyoteTime: 0, swimming: Boolean(savedPlayer.swimming), diving: Boolean(savedPlayer.diving),
    firstPerson: initialFirstPerson, stepPhase: 0, oxygen: savedPlayer.oxygen ?? 45,
    bodyTemp: savedPlayer.bodyTemp ?? 36.8, elapsed: Number.isFinite(savedState.sceneTime) ? savedState.sceneTime : 0,
    simClock: savedClock, vitalsElapsed: 0, fireElapsed: 0, publishElapsed: 0
  };
  actor.visible = !player.firstPerson;
  animatedActor.visible = !player.firstPerson;
  function setCameraMode(mode) {
    const firstPerson = mode === 'first' || mode === true;
    if (firstPerson && !player.firstPerson) player.pitch = clampFirstPersonEntryPitch(player.pitch);
    player.firstPerson = firstPerson;
    actor.visible = !firstPerson && !characterReady;
    animatedActor.visible = !firstPerson;
    return player.firstPerson;
  }
  let cameraDistance = 7.7;
  let weatherType = ['clear', 'trade', 'squall', 'storm'].includes(savedState.weather) ? savedState.weather : 'clear';
  let weatherTransitionFrom = weatherType;
  let weatherTransitionElapsed = WEATHER_TRANSITION_SECONDS;
  function transitionWeather(nextWeather) {
    if (nextWeather === weatherType) return;
    weatherTransitionFrom = weatherType;
    weatherType = nextWeather;
    weatherTransitionElapsed = 0;
  }
  if (signalGlintAimed) {
    signalGlintDirection.set(Math.sin(player.yaw), 0.08, -Math.cos(player.yaw)).normalize();
  }
  let currentTide = tideHeight(player.simClock) * 0.42;
  let lastWeatherDay = islandDay;
  let lastEcologyDay = Math.max(1, savedState.ecology?.day || islandDay);
  let lastRescueWindow = Math.floor(player.simClock * 2);
  let raftRuntime = null;
  let companionRuntime = savedCompanion ? createCompanionRuntime(player, terrainHeight, currentTide) : null;
  let petVisual = null;
  let petSpecies = null;
  let companionChoiceKey;
  let unsubscribeCompanion = () => {};
  let selectedCompanionSpecies = savedCompanion?.species || null;
  let selectedCompanionMode = savedCompanion?.mode || 'follow';
  let raftTravelDistance = savedState.raft?.distance || 0;
  if (savedState.raft?.launched) {
    const surface = sampleOceanSurface(savedState.raft.x || 0, savedState.raft.z || 0, player.elapsed, { weather: weatherType, seaLevel: currentTide });
    raftRuntime = {
      ...createRaftState({ x: savedState.raft.x || 0, y: Number.isFinite(savedState.raft.y) ? savedState.raft.y : surface.height + 0.12, z: savedState.raft.z || 0, yaw: (savedState.raft.heading || 0) * Math.PI / 180 + Math.PI }),
      ...savedState.raft, seaworthy: Boolean(savedState.raft.seaworthy), sailTrim: savedState.raft.sailTrim ?? 0.5, rudder: 0
    };
    if (savedState.raft.aboard) {
      player.x = raftRuntime.x; player.y = raftRuntime.y + 0.55; player.z = raftRuntime.z;
      player.yaw = raftRuntime.yaw - Math.PI; player.grounded = false; player.swimming = false;
    }
  }
  const savedRowboat = savedState.rowboat || {};
  const rowboatX = Number.isFinite(savedRowboat.x) ? savedRowboat.x : 4.2;
  const rowboatZ = Number.isFinite(savedRowboat.z) ? savedRowboat.z : 241;
  const rowboatSurface = sampleOceanSurface(rowboatX, rowboatZ, player.elapsed, { weather: weatherType, seaLevel: currentTide });
  let rowboatRuntime = createRowboatState({
    x: rowboatX,
    y: Number.isFinite(savedRowboat.y) && savedRowboat.y !== 0 ? savedRowboat.y : rowboatSurface.height + 0.12,
    z: rowboatZ,
    yaw: Number.isFinite(savedRowboat.heading) ? savedRowboat.heading * Math.PI / 180 : 0,
    vx: 0,
    vz: 0,
    moored: savedRowboat.moored ?? !savedRowboat.aboard,
    aboard: Boolean(savedRowboat.aboard && !savedState.raft?.aboard)
  });
  let rowboatAboard = Boolean(rowboatRuntime.aboard);
  let playerOnFerry = false;
  let playerFerryDestinationId = null;
  let playerFerryArrivalTarget = 0;
  if (rowboatAboard) {
    player.x = rowboatRuntime.x; player.y = rowboatRuntime.y + 0.52; player.z = rowboatRuntime.z;
    player.yaw = rowboatRuntime.yaw; player.grounded = false; player.swimming = false;
  }
  harborService = createHarborFerryService({
    heightAt: terrainHeight,
    startDockId: savedState.ferry?.currentDockId,
    surfaceAt: (x, z) => sampleOceanSurface(x, z, player.elapsed, { weather: weatherType, seaLevel: currentTide }).height
  });
  if (savedState.ferry?.playerAboard) {
    rowboatAboard = false;
    rowboatRuntime = { ...rowboatRuntime, aboard: false };
    const safeDock = getHarborDock(harborService.currentDockId);
    player.x = safeDock.land.x;
    player.y = terrainHeight(safeDock.land.x, safeDock.land.z) + 0.035;
    player.z = safeDock.land.z;
    player.vx = 0;
    player.vz = 0;
    player.grounded = true;
    player.swimming = false;
  }
  harborVisuals = createHarborVisuals(scene, terrainHeight, {
    playerBoat: rowboatRuntime,
    ferryBoat: harborService.boat
  });
  const cameraColliders = harborVisuals.cameraColliders || [];
  let fireGroup = null;
  if (savedState.fire?.lit && Number.isFinite(savedState.fire.x) && Number.isFinite(savedState.fire.z)) {
    fireGroup = createFireVisual();
    fireGroup.position.set(savedState.fire.x, savedState.fire.y || 0, savedState.fire.z);
    scene.add(fireGroup);
  }
  installWorldShading(scene);
  const target = new THREE.Vector3();
  const cameraPosition = new THREE.Vector3();
  const cameraLook = new THREE.Vector3();
  const cameraShakeTarget = new THREE.Vector3();
  const cameraBasePosition = new THREE.Vector3();
  const cameraBaseQuaternion = new THREE.Quaternion();
  const cameraShakeOffset = new THREE.Vector3();
  const cameraShakeRotation = new THREE.Quaternion();
  const previousCameraPosition = new THREE.Vector3();
  const previousCameraQuaternion = new THREE.Quaternion();
  const cameraCurrentForward = new THREE.Vector3();
  const cameraPreviousForward = new THREE.Vector3();
  const cameraRight = new THREE.Vector3();
  const cameraUp = new THREE.Vector3();
  const cameraPositionDelta = new THREE.Vector3();
  const cameraDirectionDelta = new THREE.Vector3();
  const cameraMotionVector = new THREE.Vector2();
  let hasCameraHistory = false;
  const cameraRollAxis = new THREE.Vector3(0, 0, 1);
  const cameraCollisionRaycaster = new THREE.Raycaster();
  const input = createInputRouter(canvas, (action, value) => {
    if (action === 'camera') setCameraMode(Boolean(value));
    if (action === 'interact') interact();
    if (action === 'use') useItem();
    if (action === 'journal') onAction('journal');
    if (action === 'escape') onAction('escape');
  });
  function dispatchFeedback(type, options = {}) {
    const accessibility = get(settings);
    const cue = feedback.dispatch(type, {
      ...options,
      hitStop: options.hitStop ?? !accessibility.reducedMotion,
      shake: options.shake ?? !accessibility.reducedMotion,
      particles: options.particles ?? !accessibility.reducedMotion
    });
    onFeedback(cue);
    return cue;
  }
  let ghostTimer = null;
  let ghostActive = false;
  let morseTimer = null;
  let resizeObserver;
  let lastDiscovery = '';
  let highlightedResource = null;
  let resourceHighlightAmount = -1;
  const defaultResourceColor = new THREE.Color(1, 1, 1);
  const highlightResourceColor = new THREE.Color('#fff1c4');

  function setHighlightedResource(node) {
    if (highlightedResource === node) return;
    if (highlightedResource) setInstancedResourceColor(highlightedResource, defaultResourceColor);
    highlightedResource = node;
    resourceHighlightAmount = -1;
  }

  function updateResourceHighlight(time) {
    if (!highlightedResource?.userData.available || !highlightedResource.visible) {
      setHighlightedResource(null);
      return;
    }
    const accessibility = get(settings);
    const staticCue = accessibility.reducedMotion || accessibility.reduceFlashes;
    const pulse = getInteractableHighlightIntensity(time, { staticCue });
    const amount = 0.25 + pulse * 0.65;
    if (Math.abs(amount - resourceHighlightAmount) >= 0.04) {
      resourceHighlightAmount = amount;
      setInstancedResourceColor(highlightedResource, defaultResourceColor.clone().lerp(highlightResourceColor, amount));
    }
  }

  function nearestResource() {
    let nearest = null;
    let distance = Infinity;
    for (const node of resources) {
      if (!node.userData.available) continue;
      const next = Math.hypot(node.position.x - player.x, node.position.z - player.z);
      if (next < distance) { nearest = node; distance = next; }
    }
    return { node: nearest, distance };
  }

  function nearestSettler(within = Infinity) {
    if (!characterReady || settlerActors.length === 0) return null;
    return settlerSimulation.nearest(player.x, player.z, within);
  }

  function nearestGate(within = Infinity) {
    let selected = null;
    let distance = within;
    for (const gate of clanActivity.gates) {
      const next = Math.hypot(gate.x - player.x, gate.z - player.z);
      if (next < distance) { selected = gate; distance = next; }
    }
    return selected ? { gate: selected, distance } : null;
  }

  function findRowboatLanding() {
    const radii = [1.5, 2.5, 3.5, 4.5, 5.7, 7.2, 9.2, 12];
    for (const radius of radii) {
      let selected = null;
      let selectedScore = Infinity;
      for (let index = 0; index < 20; index += 1) {
        const angle = index / 20 * TAU;
        const x = rowboatRuntime.x + Math.cos(angle) * radius;
        const z = rowboatRuntime.z + Math.sin(angle) * radius;
        const y = terrainHeight(x, z);
        if (!Number.isFinite(y) || y <= currentTide + 0.55 || y > currentTide + 10 || isInsideFreshwaterPond(x, z, 0.8)) continue;
        const slope = Math.max(
          Math.abs(terrainHeight(x + 1, z) - y), Math.abs(terrainHeight(x - 1, z) - y),
          Math.abs(terrainHeight(x, z + 1) - y), Math.abs(terrainHeight(x, z - 1) - y)
        );
        if (!Number.isFinite(slope) || slope > 2.4) continue;
        const score = radius + slope * 0.28;
        if (score < selectedScore) {
          selected = { x, y, z };
          selectedScore = score;
        }
      }
      if (selected) return selected;
    }
    return null;
  }

  function boardRowboat() {
    const state = get(gameState);
    if (rowboatAboard) return { ok: true };
    if (state.raft?.aboard || playerOnFerry) {
      gameState.notify('Leave your current vessel before boarding the rowboat.', 'warning');
      return { ok: false };
    }
    const distance = Math.hypot(rowboatRuntime.x - player.x, rowboatRuntime.z - player.z);
    if (distance > 10.2) {
      gameState.notify('Move to the loaner skiff at South Shoal or the satellite-islet landing.', 'warning');
      return { ok: false };
    }
    rowboatAboard = true;
    rowboatRuntime = { ...rowboatRuntime, aboard: true, moored: false };
    player.x = rowboatRuntime.x;
    player.y = rowboatRuntime.y + 0.52;
    player.z = rowboatRuntime.z;
    player.yaw = rowboatRuntime.yaw;
    player.vx = rowboatRuntime.vx;
    player.vz = rowboatRuntime.vz;
    player.swimming = false;
    player.diving = false;
    player.grounded = false;
    player.coyoteTime = 0;
    gameState.patch({ rowboat: { ...get(gameState).rowboat, x: rowboatRuntime.x, y: rowboatRuntime.y, z: rowboatRuntime.z, heading: rowboatRuntime.yaw * 180 / Math.PI, speed: rowboatRuntime.speed, aboard: true, moored: false } });
    dispatchFeedback('raft-board', { hitStop: false, shake: false });
    gameState.notify('Aboard the loaner skiff. Hold W/S to row, steer with A/D, and press E near dry shore to step out.', 'success');
    return { ok: true };
  }

  function disembarkRowboat() {
    if (!rowboatAboard) return { ok: false };
    const landing = findRowboatLanding();
    if (!landing) {
      gameState.notify('Keep rowing toward dry shoreline before stepping out.', 'info');
      return { ok: false };
    }
    rowboatAboard = false;
    const nearbyDock = nearestHarborDock(rowboatRuntime.x, rowboatRuntime.z, 4.2, 'water');
    rowboatRuntime = {
      ...rowboatRuntime,
      aboard: false,
      moored: Boolean(nearbyDock),
      ...(nearbyDock ? { vx: 0, vz: 0, speed: 0 } : {})
    };
    player.x = landing.x;
    player.y = landing.y + 0.035;
    player.z = landing.z;
    player.vx = 0;
    player.vz = 0;
    player.vy = 0;
    player.swimming = false;
    player.diving = false;
    player.grounded = true;
    player.coyoteTime = COYOTE_TIME_SECONDS;
    gameState.patch({ rowboat: { ...get(gameState).rowboat, x: rowboatRuntime.x, y: rowboatRuntime.y, z: rowboatRuntime.z, speed: rowboatRuntime.speed, heading: rowboatRuntime.yaw * 180 / Math.PI, aboard: false, moored: rowboatRuntime.moored } });
    dispatchFeedback('landing', { intensity: 0.7 });
    gameState.notify('You stepped onto dry ground. The loaner skiff stays at the shoreline.', 'success');
    return { ok: true, landing };
  }

  function boardFerry() {
    const state = get(gameState);
    if (playerOnFerry) return { ok: true };
    if (state.raft?.aboard || rowboatAboard) {
      gameState.notify('Leave your current vessel before boarding the ferry.', 'warning');
      return { ok: false };
    }
    const harbor = nearestHarborDock(player.x, player.z, 5.2, 'land');
    if (!harbor) {
      gameState.notify('Walk to either marked harbor landing to catch the scheduled ferry.', 'warning');
      return { ok: false };
    }
    if (harborService.status !== 'docked' || harborService.currentDockId !== harbor.dock.id) {
      const eta = Math.ceil(harborSecondsUntilDock(harborService, harbor.dock.id));
      gameState.notify(`The ferry is away from ${harbor.dock.name}. Its next arrival is about ${Math.floor(eta / 60)}m ${String(eta % 60).padStart(2, '0')}s.`, 'info');
      return { ok: false };
    }
    playerOnFerry = true;
    playerFerryDestinationId = harborService.toDockId;
    playerFerryArrivalTarget = harborService.arrivals + 1;
    player.x = harborService.boat.x;
    player.y = harborService.boat.y + 0.52;
    player.z = harborService.boat.z;
    player.yaw = harborService.boat.yaw;
    player.vx = 0;
    player.vz = 0;
    player.swimming = false;
    player.diving = false;
    player.grounded = false;
    player.coyoteTime = 0;
    dispatchFeedback('raft-board', { hitStop: false, shake: false });
    const destination = getHarborDock(playerFerryDestinationId)?.name || 'the other landing';
    gameState.notify(`Aboard the scheduled ferry to ${destination}. It will depart when boarding is complete.`, 'success');
    return { ok: true, destination: playerFerryDestinationId };
  }

  function disembarkFerry({ automatic = false } = {}) {
    if (!playerOnFerry || harborService.status !== 'docked') {
      if (!automatic) gameState.notify('Stay seated until the ferry ties up at the landing.', 'info');
      return { ok: false };
    }
    const dock = getHarborDock(harborService.currentDockId);
    if (!dock) return { ok: false };
    playerOnFerry = false;
    playerFerryDestinationId = null;
    playerFerryArrivalTarget = 0;
    player.x = dock.land.x;
    player.y = terrainHeight(dock.land.x, dock.land.z) + 0.035;
    player.z = dock.land.z;
    player.vx = 0;
    player.vz = 0;
    player.vy = 0;
    player.swimming = false;
    player.diving = false;
    player.grounded = true;
    player.coyoteTime = COYOTE_TIME_SECONDS;
    if (!automatic) dispatchFeedback('landing', { intensity: 0.7 });
    gameState.notify(`The ferry reached ${dock.name}. You step onto the landing.`, 'success');
    return { ok: true, dockId: dock.id };
  }

  function stepLoanerRowboat(dt, { stroke = 0, steer = 0, occupied = rowboatAboard } = {}) {
    const previous = rowboatRuntime;
    const water = sampleOceanSurface(previous.x, previous.z, player.elapsed, { weather: weatherType, seaLevel: currentTide });
    const next = stepRowboat(previous, dt, {
      stroke: occupied ? stroke : 0,
      steer: occupied ? steer : 0,
      current: currentAt(previous.x, previous.z, player.simClock),
      surfaceY: water.height,
      moored: !occupied && previous.moored
    });
    next.x = clamp(next.x, -WORLD_HALF, WORLD_HALF);
    next.z = clamp(next.z, -WORLD_HALF, WORLD_HALF);
    const nextWater = sampleOceanSurface(next.x, next.z, player.elapsed, { weather: weatherType, seaLevel: currentTide });
    const ground = terrainHeight(next.x, next.z);
    const traveled = Math.hypot(next.x - previous.x, next.z - previous.z);
    if (traveled > 1e-8 && ground >= nextWater.height - 0.48) {
      next.x = previous.x;
      next.z = previous.z;
      next.vx *= 0.18;
      next.vz *= 0.18;
      next.speed = Math.hypot(next.vx, next.vz);
    }
    next.aboard = Boolean(occupied);
    rowboatRuntime = next;
    return rowboatRuntime;
  }

  function releaseCompanionVisual() {
    if (petVisual) {
      scene.remove(petVisual);
      disposeSceneResources(petVisual);
    }
    petVisual = null;
    petSpecies = null;
  }

  function attachProceduralCompanion(species) {
    if (petVisual && petSpecies === species) return petVisual;
    if (petVisual) {
      scene.remove(petVisual);
      disposeSceneResources(petVisual);
    }
    petVisual = createProceduralCompanion(species);
    petSpecies = species;
    scene.add(petVisual);
    return petVisual;
  }

  function syncCompanionState(value) {
    const choice = companionOrDefault(value);
    const key = `${choice.species}:${choice.mode}`;
    if (key === companionChoiceKey) return;
    const speciesChanged = choice.species !== selectedCompanionSpecies;
    companionChoiceKey = key;
    selectedCompanionSpecies = choice.species;
    selectedCompanionMode = choice.mode;
    if (!companionRuntime || speciesChanged) companionRuntime = createCompanionRuntime(player, terrainHeight, currentTide);
    if (speciesChanged) releaseCompanionVisual();
    if (!petVisual || speciesChanged) attachProceduralCompanion(choice.species);
  }

  function chooseCompanion(species) {
    const current = normalizeCompanion(get(gameState).companion);
    const choice = createCompanionChoice(species, current);
    if (!choice) return false;
    gameState.patch({ companion: choice });
    gameState.notify(`${species === 'dog' ? 'Dog' : 'Cat'} companion selected · ${choice.mode} mode.`, 'success');
    return true;
  }

  function changeCompanionMode(mode) {
    const current = normalizeCompanion(get(gameState).companion);
    const choice = setCompanionMode(current, mode);
    if (!choice) {
      gameState.notify('Choose a dog or cat companion first.', 'info');
      return false;
    }
    if (choice.mode !== current.mode) {
      gameState.patch({ companion: choice });
      gameState.notify(`Companion will ${mode === 'stay' ? 'stay here' : 'follow you'}.`, 'success');
    }
    return true;
  }

  function updateCompanion(dt) {
    if (!companionRuntime || !selectedCompanionSpecies) return;
    const aboardRaft = Boolean(raftRuntime && get(gameState).raft?.aboard);
    const aboard = aboardRaft || rowboatAboard || playerOnFerry;
    companionRuntime = stepCompanion(companionRuntime, player, {
      dt,
      species: selectedCompanionSpecies,
      mode: selectedCompanionMode,
      heightAt: terrainHeight,
      seaLevel: currentTide,
      supported: aboard,
      supportY: aboardRaft ? raftRuntime.y + 0.13 : rowboatAboard ? rowboatRuntime.y + 0.34 : playerOnFerry ? harborService.boat.y + 0.34 : 0,
      obstacles: worldObstacles,
      radius: selectedCompanionSpecies === 'cat' ? 0.26 : 0.32,
      worldHalf: WORLD_HALF
    });
    if (!petVisual) return;
    const speed = Math.hypot(companionRuntime.vx, companionRuntime.vz);
    petVisual.position.set(companionRuntime.x, companionRuntime.y, companionRuntime.z);
    petVisual.rotation.y = smoothAngle(petVisual.rotation.y, companionRuntime.yaw, 1 - Math.exp(-dt * 9));
    updateProceduralCompanion(petVisual, { speed, elapsed: player.elapsed, dt });
  }

  function playHumanGesture(clip) {
    const duration = characterAnimator?.duration(clip) || 0.8;
    activeGesture = { clip, until: player.elapsed + duration };
    characterAnimator?.transition({ clip, timeScale: 1, loop: false, restart: true }, 0.12);
  }

  function updateSettlers(dt) {
    settlerSimulation.update(dt, currentTide);
    for (const actor of settlerActors) {
      const settler = actor.state;
      const distance = Math.hypot(settler.x - player.x, settler.z - player.z);
      actor.group.position.set(settler.x, settler.y, settler.z);
      actor.group.visible = isDistanceLodActive(actor.group.visible, distance, 118, 132);
      const castsShadow = actor.group.visible && isDistanceLodActive(actor.shadowEnabled, distance, 52, 66);
      setSettlerShadow(actor, castsShadow);
      if (actor.activityMarker) actor.activityMarker.visible = actor.group.visible && Boolean(settler.activity) && !settler.moving && distance < 34;
      if (!actor.group.visible) continue;
      actor.visualYaw = smoothAngle(actor.visualYaw ?? actor.group.rotation.y, Math.PI - settler.heading, 1 - Math.exp(-dt * 8));
      actor.group.rotation.y = actor.visualYaw;
      if (actor.badge) actor.badge.visible = distance < 20;
      actor.animator.transition({
        clip: settler.moving ? 'Walking_A' : 'Idle',
        timeScale: settler.moving ? Math.max(0.72, Math.min(1.12, settler.travelSpeed / 1.25)) : 1,
        loop: true
      }, 0.28);
      actor.animator.update(dt);
    }
  }

  function updateFerryActors(dt) {
    for (const actor of ferryActors) {
      const person = actor.state;
      const distance = Math.hypot(person.x - player.x, person.z - player.z);
      actor.group.position.set(person.x, person.y, person.z);
      actor.group.visible = isDistanceLodActive(actor.group.visible, distance, 148, 164);
      const castsShadow = actor.group.visible && isDistanceLodActive(actor.shadowEnabled, distance, 54, 68);
      setSettlerShadow(actor, castsShadow);
      if (actor.activityMarker) actor.activityMarker.visible = actor.group.visible && Boolean(person.activity) && !person.moving && distance < 34;
      if (!actor.group.visible) continue;
      actor.visualYaw = smoothAngle(actor.visualYaw ?? actor.group.rotation.y, Math.PI - person.heading, 1 - Math.exp(-dt * 7));
      actor.group.rotation.y = actor.visualYaw;
      if (actor.badge) actor.badge.visible = distance < 24;
      const walking = person.moving && !person.onboard && !['rowing', 'ferrying'].includes(person.activity);
      actor.animator.transition({ clip: walking ? 'Walking_A' : 'Idle', timeScale: 0.84, loop: true }, 0.3);
      actor.animator.update(dt);
    }
  }

  function toggleClanGate(gate) {
    const opened = setClanGateOpen(gate, !gate.opened);
    gameState.notify(`${gate.clan.name} gate ${opened ? 'opened' : 'closed'}.`, 'success');
    return opened;
  }

  function updateActionHint() {
    const near = nearestResource();
    const nearbySettler = nearestSettler(4.6);
    const nearbyGate = nearestGate(4.2);
    const shouldTalk = Boolean(nearbySettler && nearbySettler.distance < 4.6 && (!near.node || nearbySettler.distance < near.distance));
    let action = { label: 'Gather', icon: '✦', kind: 'gather', enabled: near.distance < 4.6 };
    if (player.swimming) action = { label: 'Swim', icon: '↗', kind: 'swim', enabled: true };
    if (near.node && near.distance < 4.6 && !player.swimming) {
      const labels = { stick: 'Pick up stick', stone: 'Gather stone', coconut: 'Take coconut', fiber: 'Gather fiber', palmLeaf: 'Gather palm leaf', clay: 'Collect clay', flint: 'Pick up flint', bamboo: 'Gather bamboo', shell: 'Collect shell', driftwood: 'Collect driftwood', resin: 'Gather resin' };
      const icons = { stick: '⌁', stone: '◈', coconut: '◉', fiber: '❋', palmLeaf: '❋', clay: '◌', flint: '◆', bamboo: '↟', shell: '◍', driftwood: '⌁', resin: '◉' };
      action = { label: labels[near.node.userData.resource], icon: icons[near.node.userData.resource], kind: 'gather', enabled: true };
    }
    if (shouldTalk) {
      const speaker = nearbySettler.settler;
      action = { label: `Talk to ${speaker.name.split(' ').at(-1)}`, icon: speaker.clan.badge, kind: 'talk', enabled: true };
    }
    if (nearbyGate && !player.swimming) {
      action = { label: nearbyGate.gate.opened ? 'Close gate' : 'Open gate', icon: '⌑', kind: 'gate', enabled: true };
    }
    const rowboatDistance = Math.hypot(rowboatRuntime.x - player.x, rowboatRuntime.z - player.z);
    const rowboatLanding = rowboatAboard ? findRowboatLanding() : null;
    const harbor = nearestHarborDock(player.x, player.z, 5.2, 'land');
    const showTravelPrompt = travelPromptUnlocked(get(gameState));
    let harborAction = false;
    if (playerOnFerry) {
      const destination = getHarborDock(playerFerryDestinationId)?.name || 'the next landing';
      const docked = harborService.status === 'docked';
      action = { label: docked ? 'Step off the ferry' : `Ferry to ${destination}`, icon: '↔', kind: 'ferry', enabled: docked };
      harborAction = true;
    } else if (rowboatAboard) {
      action = { label: rowboatLanding ? 'Step ashore' : 'Row toward shore', icon: '⌁', kind: 'rowboat', enabled: Boolean(rowboatLanding) };
    } else if (showTravelPrompt && harbor && harborService.status === 'docked' && harborService.currentDockId === harbor.dock.id) {
      const destination = getHarborDock(harborService.toDockId)?.name || 'the other landing';
      action = { label: `Board ferry to ${destination}`, icon: '↔', kind: 'ferry', enabled: true };
      harborAction = true;
    } else if (showTravelPrompt && rowboatDistance < 10.2 && (!player.swimming || rowboatDistance < 5.5)) {
      action = { label: 'Board the rowboat', icon: '⌁', kind: 'rowboat', enabled: true };
    } else if (showTravelPrompt && harbor) {
      const eta = Math.ceil(harborSecondsUntilDock(harborService, harbor.dock.id));
      action = { label: `Wait for ferry · ${Math.floor(eta / 60)}:${String(eta % 60).padStart(2, '0')}`, icon: '↔', kind: 'ferry', enabled: true };
      harborAction = true;
    }
    setHighlightedResource(!player.swimming && !shouldTalk && !nearbyGate && !harborAction && !rowboatAboard && (!showTravelPrompt || rowboatDistance >= 10.2) && near.node && near.distance < INTERACTABLE_HIGHLIGHT_RANGE ? near.node : null);
    gameState.update((state) => ({ ...state, activeAction: action }));
  }

  function talkToSettler(settler) {
    const known = get(gameState).metSettlers || [];
    const firstMeeting = !known.includes(settler.id);
    let mysteryClueAdded = false;
    let newClueIds = [];
    gameState.update((state) => {
      const metSettlers = state.metSettlers || [];
      const meeting = firstMeeting
        ? [{ day: islandDay, type: 'meeting', settler: settler.id, text: `Met ${settler.name}, ${settler.title.toLowerCase()} of the ${settler.clan.name} at ${settler.clan.homeName}. ${settler.clan.lore}`, at: Date.now() }]
        : [];
      let journal = normalizeMysteryJournal(state.journal);
      const previousClueIds = new Set(journal.clueIds);
      if (firstMeeting) journal = revealMysteryClues(journal, { type: 'settler', id: settler.id });
      newClueIds = journal.clueIds.filter((id) => !previousClueIds.has(id));
      mysteryClueAdded = newClueIds.length > 0;
      return {
        ...state,
        metSettlers: firstMeeting ? [...new Set([...metSettlers, settler.id])] : metSettlers,
        journal: { ...journal, entries: [...journal.entries, ...meeting] }
      };
    });
    if (firstMeeting) recordRetentionEvent('settler', { settlerId: settler.id });
    for (const clueId of newClueIds) recordRetentionEvent('clue', { clueId });
    playHumanGesture('Interact');
    dispatchFeedback('meeting', { intensity: firstMeeting ? 1 : 0.55 });
    publishCaption({ text: settler.greeting, speaker: settler.name, kind: 'dialogue', duration: 8000 });
    gameState.notify(`${settler.name} · ${settler.clan.name}: “${settler.greeting}”${mysteryClueAdded ? ' · New clue added to the journal.' : ''}`, 'info');
  }

  function interact() {
    const voyage = get(gameState).raft;
    if (voyage?.aboard) return disembarkRaft();
    if (playerOnFerry) return disembarkFerry();
    if (rowboatAboard) return disembarkRowboat();
    if (voyage?.launched && Math.hypot(voyage.x - player.x, voyage.z - player.z) < 7.5) return boardRaft();
    const showTravelPrompt = travelPromptUnlocked(get(gameState));
    const harbor = nearestHarborDock(player.x, player.z, 5.2, 'land');
    if (showTravelPrompt && harbor && harborService.status === 'docked' && harborService.currentDockId === harbor.dock.id) return boardFerry();
    const rowboatDistance = Math.hypot(rowboatRuntime.x - player.x, rowboatRuntime.z - player.z);
    if (showTravelPrompt && rowboatDistance < 10.2 && (!player.swimming || rowboatDistance < 5.5)) return boardRowboat();
    if (showTravelPrompt && harbor) return boardFerry();
    const nearbyGate = nearestGate(4.2);
    if (nearbyGate && !player.swimming) { toggleClanGate(nearbyGate.gate); return; }
    const near = nearestResource();
    const nearbySettler = nearestSettler(4.6);
    if (nearbySettler && (!near.node || nearbySettler.distance < near.distance)) {
      talkToSettler(nearbySettler.settler);
      return;
    }
    if (near.node && near.distance < 4.6) {
      const type = near.node.userData.resource;
      setInstancedResourceVisible(near.node, false);
      if (near.node === highlightedResource) setHighlightedResource(null);
      gameState.update((state) => ({
        ...state,
        inventory: { ...state.inventory, [type]: (state.inventory[type] || 0) + 1 },
        depletedResources: [...new Set([...(state.depletedResources || []), near.node.userData.resourceId])],
        goals: { ...state.goals, water: state.goals.water || type === 'coconut' }
      }));
      recordRetentionEvent('gather', { resourceType: type });
      playHumanGesture('PickUp');
      dispatchFeedback('pickup');
      gameState.notify(`${type === 'palmLeaf' ? 'Palm leaf' : type[0].toUpperCase() + type.slice(1)} gathered`, 'success');
      return;
    }
    gameState.notify('Nothing within reach. Move closer to a resource, settler, or raft.', 'info');
  }

  function discoverNearby() {
    const state = get(gameState);
    const found = LANDMARKS.filter((landmark) => !state.discovered.includes(landmark.id) && Math.hypot(landmark.x - player.x, landmark.z - player.z) <= landmark.radius);
    if (!found.length) return;
    const ids = [...state.discovered, ...found.map((item) => item.id)];
    const bonuses = { ...state.bonuses };
    const inventory = { ...state.inventory };
    const vitals = { ...state.vitals };
    const goals = { ...state.goals, landmarks: ids.length };
    for (const landmark of found) {
      if (landmark.id === 'volcano') { bonuses.stamina += 10; vitals.energy = Math.min(100, vitals.energy + 10); }
      if (landmark.id === 'radio') bonuses.signal += 0.18;
      if (['lighthouse', 'lagoon', 'satellite'].includes(landmark.id)) bonuses.mapReveal += 1;
      if (landmark.id === 'reef') { inventory.driftwood = (inventory.driftwood || 0) + 1; inventory.shell = (inventory.shell || 0) + 1; }
      if (['waterfall', 'lagoon'].includes(landmark.id)) goals.water = true;
    }
    const discoveryEntries = found.map((item) => ({ day: islandDay, text: `Discovered ${item.name}. ${item.note}`, type: 'discovery', landmark: item.id, at: Date.now() }));
    let mysteryCluesAdded = 0;
    let newClueIds = [];
    gameState.update((current) => {
      let journal = normalizeMysteryJournal(current.journal);
      const previousClueIds = new Set(journal.clueIds);
      for (const landmark of found) journal = revealMysteryClues(journal, { type: 'landmark', id: landmark.id });
      newClueIds = journal.clueIds.filter((id) => !previousClueIds.has(id));
      mysteryCluesAdded = newClueIds.length;
      journal = { ...journal, entries: [...journal.entries, ...discoveryEntries] };
      return { ...current, discovered: ids, bonuses, inventory, vitals, goals, journal };
    });
    for (const landmark of found) recordRetentionEvent('landmark', { landmarkId: landmark.id });
    for (const clueId of newClueIds) recordRetentionEvent('clue', { clueId });
    dispatchFeedback('discovery', { intensity: clamp(0.9 + found.length * 0.12, 0.9, 1.35) });
    gameState.notify(`Discovered: ${found[0].name}${mysteryCluesAdded ? ` · ${mysteryCluesAdded} new clue${mysteryCluesAdded === 1 ? '' : 's'} in the journal` : ''}`, 'success');
    if (canvas.toBlob) canvas.toBlob((blob) => {
      if (!blob || destroyed) return;
      const createdAt = Date.now();
      gameState.update((current) => {
        const journal = normalizeMysteryJournal(current.journal);
        return { ...current, journal: { ...journal, screenshots: [...journal.screenshots, { id: `shot-${found[0].id}-${createdAt}`, landmark: found[0].id, day: current.day, blob, createdAt }] } };
      });
    }, 'image/jpeg', 0.78);
  }

  function useItem() {
    let message = '';
    gameState.update((state) => {
      const inventory = { ...state.inventory };
      const vitals = { ...state.vitals };
      if (inventory.coconut > 0 && (vitals.water < 99 || vitals.food < 95)) {
        inventory.coconut -= 1;
        vitals.water = Math.min(100, vitals.water + 22);
        vitals.food = Math.min(100, vitals.food + 7);
        message = 'Coconut water is safe to drink. +22 hydration.';
      } else if ((inventory.cookedFish || 0) > 0 && vitals.food < 100) {
        inventory.cookedFish -= 1;
        vitals.food = Math.min(100, vitals.food + 26);
        message = 'Cooked fish eaten. +26 food.';
      } else if ((inventory.fish || 0) > 0 && vitals.food < 100) {
        inventory.fish -= 1;
        vitals.food = Math.min(100, vitals.food + 10);
        message = 'Raw fish eaten. Cook it first for safer food.';
      }
      return { ...state, inventory, vitals };
    });
    if (message) {
      playHumanGesture('Interact');
      dispatchFeedback('use');
      gameState.notify(message, 'success');
    } else gameState.notify('No usable food or water in the pack.', 'warning');
  }

  function craft(recipeId, options) {
    const result = craftRecipe(recipeId, options);
    if (result.ok) {
      recordRetentionEvent('craft', { recipeId });
      playHumanGesture('Interact');
      dispatchFeedback('craft');
    }
    return result;
  }

  function lightFire(method = 'bow-drill') {
    const state = get(gameState);
    const inventory = { ...state.inventory };
    const tool = { 'bow-drill': 'bowDrill', 'flint-and-steel': 'fireKit', lens: 'lens' }[method];
    if (tool && !inventory[tool]) { gameState.notify(`Craft ${tool === 'bowDrill' ? 'a bow drill' : tool === 'fireKit' ? 'flint and steel' : 'a lens'} first.`, 'warning'); return { ok: false }; }
    if (!inventory.tinder || !inventory.stick) { gameState.notify('You need dry tinder and a stick for kindling.', 'warning'); return { ok: false }; }
    const x = player.x + Math.sin(player.yaw) * 2.3;
    const z = player.z - Math.cos(player.yaw) * 2.3;
    const y = terrainHeight(x, z);
    if (y < currentTide + 0.8) { gameState.notify('Find a dry patch of ground before lighting a fire.', 'warning'); return { ok: false }; }
    const sunlight = Math.max(0, Math.sin(((player.simClock - 6) / 24) * TAU));
    const result = igniteFire(state.fire, method, { hasTinder: true, hasKindling: true, hasFuel: true, sunlight });
    if (!result.ok) { gameState.notify(result.reason, 'warning'); return result; }
    inventory.tinder -= 1;
    inventory.stick -= 1;
    fireGroup = createFireVisual();
    installWorldShading(fireGroup);
    fireGroup.position.set(x, y, z);
    scene.add(fireGroup);
    gameState.update((current) => ({
      ...current,
      inventory,
      fire: { ...result.fire, x, y, z },
      goals: { ...current.goals, fire: true },
      journal: { ...current.journal, entries: [...current.journal.entries, { day: current.day, text: 'A fire was lit on the shore.', type: 'fire' }] }
    }));
    recordRetentionEvent('fire', { fireMethod: method });
    dispatchFeedback('fire', { intensity: 1.05 });
    gameState.notify('A small fire is burning. Keep it fed and shelter it from rain.', 'success');
    return { ok: true };
  }

  function feedFire(green = false) {
    const state = get(gameState);
    const resource = green ? 'palmLeaf' : state.inventory.driftwood > 0 ? 'driftwood' : 'stick';
    if (!state.inventory[resource]) { gameState.notify(`You need ${green ? 'a palm leaf' : 'fuel'} to feed the fire.`, 'warning'); return false; }
    const inventory = { ...state.inventory, [resource]: state.inventory[resource] - 1 };
    gameState.patch({ inventory, fire: addFireFuel(state.fire, { kilograms: green ? 0.25 : 0.6, green }) });
    dispatchFeedback('fire', { intensity: 0.55 });
    gameState.notify(green ? 'Green fuel added. The smoke column is thicker.' : 'Dry fuel added to the fire.', 'success');
    return true;
  }

  function buildStructure(kind) {
    const state = get(gameState);
    if (state.raft?.aboard) { gameState.notify('Disembark before building.', 'warning'); return { ok: false }; }
    const aliases = { 'lean-to': 'leanTo', aframe: 'aframe', 'rain-collector': 'rainCollector', 'drying-rack': 'dryingRack', 'storage-crate': 'storageCrate', 'raft-frame': 'raftFrame' };
    const type = aliases[kind] || kind;
    if ((type === 'raftFrame' || type === 'raft') && state.raft?.built) { gameState.notify('A raft frame is already in this island save.', 'warning'); return { ok: false }; }
    const x = player.x + Math.sin(player.yaw) * 3.6;
    const z = player.z - Math.cos(player.yaw) * 3.6;
    const y = terrainHeight(x, z);
    const slope = Math.max(Math.abs(terrainHeight(x + 1, z) - y), Math.abs(terrainHeight(x - 1, z) - y), Math.abs(terrainHeight(x, z + 1) - y), Math.abs(terrainHeight(x, z - 1) - y));
    const site = validateBuildSite({ x, z, height: y, waterLevel: state.tide, slope: slope / 1.4, existing: state.built });
    if (!site.valid) { gameState.notify(site.reason, 'warning'); return { ok: false, reason: site.reason }; }
    const placed = placeBuild(type, { x, y, z, rotation: player.yaw });
    if (!placed.ok) { gameState.notify(placed.reason, 'warning'); return placed; }
    const visual = createStructureVisual(type);
    installWorldShading(visual);
    visual.position.set(placed.piece.x, placed.piece.y, placed.piece.z);
    visual.rotation.y = placed.piece.rotation;
    scene.add(visual);
    builtVisuals.set(placed.piece.id, visual);
    if (type === 'leanTo' || type === 'aframe') {
      gameState.update((current) => ({ ...current, goals: { ...current.goals, shelter: true }, fire: { ...current.fire, sheltered: true } }));
      recordRetentionEvent('shelter');
    }
    if (type === 'raftFrame' || type === 'raft') {
      raftVisual = visual;
      gameState.update((current) => ({ ...current, raft: { ...current.raft, built: true, x: placed.piece.x, y: placed.piece.y, z: placed.piece.z } }));
    }
    dispatchFeedback('build', { intensity: type === 'raftFrame' || type === 'raft' ? 1.1 : 0.9 });
    return placed;
  }

  function blowEmbers() {
    const state = get(gameState);
    if (!state.fire?.lit) { gameState.notify('There are no live embers to fan. Light a fire first.', 'warning'); return false; }
    gameState.patch({ fire: { ...state.fire, embers: Math.min(1, state.fire.embers + 0.22), temperature: Math.min(850, state.fire.temperature + 38), smoke: Math.max(0.05, state.fire.smoke - 0.04) } });
    dispatchFeedback('fire', { intensity: 0.55 });
    gameState.notify('Blow simulator: the embers flare up.', 'success');
    return true;
  }

  function launchRaft() {
    const state = get(gameState);
    if (!state.raft?.built || !raftVisual) { gameState.notify('Craft and place a raft frame before launching.', 'warning'); return { ok: false }; }
    if (state.raft.launched) { gameState.notify('The raft is already in the water.', 'info'); return { ok: false }; }
    const waterPoint = findWater(state.raft.x, state.raft.z, player.elapsed, currentTide, weatherType, terrainHeight);
    if (!waterPoint) { gameState.notify('Move the raft frame closer to a shoreline, then try again.', 'warning'); return { ok: false }; }
    const yaw = player.yaw + Math.PI;
    raftRuntime = { ...createRaftState({ ...waterPoint, yaw }), seaworthy: false, sailTrim: state.raft.sailTrim ?? 0.5, rudder: 0, hull: state.raft.hull ?? 100, aboard: false };
    raftTravelDistance = state.raft.distance || 0;
    raftVisual.position.set(waterPoint.x, waterPoint.y, waterPoint.z);
    raftVisual.rotation.y = yaw;
    gameState.patch({ raft: { ...state.raft, launched: true, x: waterPoint.x, y: waterPoint.y, z: waterPoint.z, speed: 0, heading: 0, aboard: false } });
    dispatchFeedback('raft-launch');
    gameState.notify('Raft launched. Board it, rig a sail and keel, then steer for harbor lights.', 'success');
    return { ok: true, position: waterPoint };
  }

  function rigRaft() {
    const state = get(gameState);
    if (!state.raft?.launched || !raftRuntime || !raftVisual) { gameState.notify('Launch the raft before rigging it.', 'warning'); return { ok: false }; }
    if (state.raft.seaworthy) { gameState.notify('The sail and keel are already rigged.', 'info'); return { ok: false }; }
    if ((state.inventory.sailKit || 0) < 1 || (state.inventory.keelKit || 0) < 1) { gameState.notify('Craft a palm-cloth sail and simple keel first.', 'warning'); return { ok: false }; }
    const inventory = { ...state.inventory, sailKit: state.inventory.sailKit - 1, keelKit: state.inventory.keelKit - 1 };
    addRaftRigVisual(raftVisual);
    installWorldShading(raftVisual);
    raftRuntime.seaworthy = true;
    gameState.patch({ inventory, raft: { ...state.raft, seaworthy: true } });
    gameState.notify('Sail and keel rigged. Trim the sail to the trade wind.', 'success');
    return { ok: true };
  }

  function boardRaft() {
    const state = get(gameState);
    if (!state.raft?.launched || !raftRuntime) { gameState.notify('Launch a raft before boarding.', 'warning'); return { ok: false }; }
    if (Math.hypot(state.raft.x - player.x, state.raft.z - player.z) > 8) { gameState.notify('Move closer to the raft to board it.', 'warning'); return { ok: false }; }
    raftRuntime.aboard = true;
    player.x = raftRuntime.x; player.y = raftRuntime.y + 0.55; player.z = raftRuntime.z;
    player.swimming = false;
    player.coyoteTime = 0;
    gameState.patch({ raft: { ...state.raft, aboard: true } });
    dispatchFeedback('raft-board', { hitStop: false, shake: false });
    gameState.notify(state.raft.seaworthy ? 'Aboard. Use the rudder buttons or A/D to steer.' : 'Aboard an unrigged raft. Rig a sail and keel before the voyage.', 'success');
    return { ok: true };
  }

  function disembarkRaft() {
    const state = get(gameState);
    if (!raftRuntime || !state.raft?.aboard) return { ok: false };
    raftRuntime.aboard = false;
    let landing = null;
    for (let radius = 2; radius <= 12 && !landing; radius += 1) {
      for (let index = 0; index < 16; index += 1) {
        const angle = index / 16 * TAU;
        const x = raftRuntime.x + Math.cos(angle) * radius;
        const z = raftRuntime.z + Math.sin(angle) * radius;
        const y = terrainHeight(x, z);
        if (y > currentTide + 0.8) { landing = { x, y, z }; break; }
      }
    }
    if (landing) { player.x = landing.x; player.y = landing.y; player.z = landing.z; player.swimming = false; player.grounded = true; player.coyoteTime = COYOTE_TIME_SECONDS; }
    else { player.x = raftRuntime.x; player.z = raftRuntime.z; player.y = sampleOceanSurface(player.x, player.z, player.elapsed, { weather: weatherType, seaLevel: currentTide }).height - 0.4; player.swimming = true; player.grounded = false; player.coyoteTime = 0; }
    gameState.patch({ raft: { ...state.raft, aboard: false } });
    if (landing) dispatchFeedback('landing', { intensity: 0.75 });
    gameState.notify(landing ? 'You stepped ashore.' : 'You left the raft in open water. Swim toward land.', landing ? 'success' : 'warning');
    return { ok: true, landing };
  }

  function setSailTrim(value) {
    const trim = clamp(Number(value) || 0, 0, 1);
    if (raftRuntime) raftRuntime.sailTrim = trim;
    gameState.patch({ raft: { ...get(gameState).raft, sailTrim: trim } });
    return trim;
  }
  function setRudder(value) { const rudder = clamp(Number(value) || 0, -1, 1); if (raftRuntime) raftRuntime.rudder = rudder; return rudder; }

  function starFix() {
    const state = get(gameState);
    const latitude = poleStarLatitude(-12);
    const starFix = { latitude, hour: player.simClock, accuracy: 0.5, reference: 'southern-cross' };
    gameState.patch({ navigation: { ...state.navigation, starFix }, journal: { ...state.journal, entries: [...state.journal.entries, { day: islandDay, type: 'navigation', text: `Southern star altitude fixed latitude near ${latitude.toFixed(1)}°S.`, at: Date.now() }] } });
    gameState.notify(`Star fix recorded · approximately ${Math.abs(latitude).toFixed(1)}° S.`, 'success');
    return starFix;
  }

  function plotCourse() {
    const state = get(gameState);
    const remaining = Math.max(0, 5500 - (state.raft.distance || 0));
    const speed = Math.max(1, state.raft.speed || (state.raft.seaworthy ? 3.4 : 1.2));
    const hours = remaining / (speed * 3600);
    const track = deadReckon(state.navigation?.track || { x: 0, z: 0, distance: 0, error: 0 }, speed * 3600, 180, hours);
    const course = { bearing: 180, distance: remaining, estimatedHours: hours, speed, track };
    gameState.patch({ navigation: { ...state.navigation, track, course }, journal: { ...state.journal, entries: [...state.journal.entries, { day: islandDay, type: 'navigation', text: `Plotted a ${remaining.toFixed(0)} m southbound course. Estimated ${hours.toFixed(2)} h at ${speed.toFixed(1)} m/s.`, at: Date.now() }] } });
    gameState.notify(`Course plotted · ${remaining.toFixed(0)} m to harbor lights.`, 'success');
    return course;
  }

  function attemptSignal(source = 'manual') {
    const state = get(gameState);
    const signal = state.signal || { active: false, mirrorAligned: false, attempts: 0 };
    const bundle = (state.inventory.signalBundle || 0) > 0;
    const mirror = Boolean(signal.mirrorAligned && daylightAt(player.simClock, islandDay + 40, -12) > 0.08);
    const cues = {
      fires: (state.fire?.lit ? 1 : 0) + (bundle ? 2 : 0), greenFuelKg: state.fire?.greenFuelKg || 0,
      sosVisible: Boolean(signal.active || bundle), mirrorAligned: mirror,
      visibility: clamp(1 - (weatherForcing(weatherType).cloud || 0) * 0.68, 0.12, 1), weather: weatherType
    };
    if (cues.fires <= 0 && !mirror && cues.greenFuelKg <= 0) { gameState.notify('Prepare a lit signal fire, green smoke, signal bundle, or polished mirror first.', 'warning'); return { ok: false, reason: 'no-signal' }; }
    const result = attemptRescueDetection({ seed: SEED, day: islandDay, hour: player.simClock, cues, signalBonus: state.bonuses.signal || 0 });
    const nextSignal = { ...signal, active: signal.active || Boolean(bundle || state.fire?.lit), attempts: (signal.attempts || 0) + 1, lastWindow: Math.floor(player.simClock * 2), lastDetection: { ...result, source, at: Date.now() } };
    if (result.detected) {
      const inventory = bundle ? { ...state.inventory, signalBundle: Math.max(0, state.inventory.signalBundle - 1) } : state.inventory;
      const journal = normalizeMysteryJournal(state.journal);
      gameState.patch({ ending: 'signal', inventory, signal: nextSignal, goals: { ...state.goals, signal: true }, journal: { ...journal, lastEnding: 'signal', entries: [...journal.entries, { day: islandDay, type: 'rescue', text: `A ${result.visitor} spotted the distress signal.`, at: Date.now() }] } });
      if (state.ending !== 'signal') recordRetentionEvent('ending', { ending: 'signal' });
      dispatchFeedback('rescue');
      gameState.notify(`Rescue! A ${result.visitor} saw your signal.`, 'success');
      return { ...result, ok: true };
    }
    gameState.patch({ signal: nextSignal, goals: { ...state.goals, signal: true } });
    if (!result.scheduled) gameState.notify('No search vessel crossed this time window. Keep the signal ready for the next pass.', 'info');
    else gameState.notify(`${result.visitor} passed, but the signal was not visible enough. Improve smoke or mirror alignment.`, 'warning');
    return { ...result, ok: false };
  }

  function raiseSignal() {
    const state = get(gameState);
    const bundle = (state.inventory.signalBundle || 0) > 0;
    const smoke = state.fire?.lit && ((state.fire.greenFuelKg || 0) > 0.2 || (state.fire.smoke || 0) > 0.2);
    if (!bundle && !smoke && !state.fire?.lit) { gameState.notify('Light a fire and feed it green fuel, or craft a signal-fire bundle, before raising the distress signal.', 'warning'); return { ok: false }; }
    if (!canSeeSOSLetters({ heightMeters: Math.max(3, player.y + 2), distanceMeters: 5500 }).visible && !smoke && !bundle) { gameState.notify('Raise SOS above the beach line or add green smoke.', 'warning'); return { ok: false }; }
    gameState.patch({ signal: { ...state.signal, active: true }, goals: { ...state.goals, signal: true } });
    return attemptSignal('signal-fire');
  }

  function aimSignalMirror() {
    const state = get(gameState);
    signalGlintAimed = false;
    signalGlint.visible = false;
    if (!(state.inventory.signalMirror > 0)) { gameState.notify('Craft a shell-polished signal mirror first.', 'warning'); return { ok: false }; }
    const sun = solarPosition(player.simClock, islandDay + 40, -12);
    const sunDirection = { x: Math.sin(sun.azimuth) * Math.cos(sun.elevation), y: Math.sin(sun.elevation), z: Math.cos(sun.azimuth) * Math.cos(sun.elevation) };
    const sight = { x: Math.sin(player.yaw) * Math.cos(player.pitch), y: Math.sin(player.pitch), z: -Math.cos(player.yaw) * Math.cos(player.pitch) };
    const incoming = { x: -sunDirection.x, y: -sunDirection.y, z: -sunDirection.z };
    const raw = { x: incoming.x - sight.x, y: incoming.y - sight.y, z: incoming.z - sight.z };
    const length = Math.hypot(raw.x, raw.y, raw.z) || 1;
    const normal = { x: raw.x / length, y: raw.y / length, z: raw.z / length };
    const dot = incoming.x * normal.x + incoming.y * normal.y + incoming.z * normal.z;
    const reflected = { x: incoming.x - 2 * dot * normal.x, y: incoming.y - 2 * dot * normal.y, z: incoming.z - 2 * dot * normal.z };
    const aligned = mirrorAlignment(reflected, sight, 3);
    const sunlight = daylightAt(player.simClock, islandDay + 40, -12) > 0.12;
    const clear = weatherType !== 'storm' && weatherType !== 'squall';
    if (!aligned || !sunlight || !clear) { gameState.notify('Mirror glint needs a sunlit, clear sky. Try again at dawn or midday.', 'warning'); return { ok: false }; }
    signalGlintDirection.set(reflected.x, reflected.y, reflected.z).normalize();
    signalGlintAimed = true;
    signalGlint.visible = true;
    gameState.patch({ signal: { ...state.signal, active: true, mirrorAligned: true }, goals: { ...state.goals, signal: true } });
    gameState.notify('Mirror glint aimed toward the horizon.', 'success');
    return attemptSignal('mirror');
  }

  async function sendMorse() {
    try {
      const { Capacitor, registerPlugin } = await import('@capacitor/core');
      if (Capacitor.isNativePlatform()) {
        const SignalBeacon = registerPlugin('SignalBeacon');
        await SignalBeacon.flashSOS({ repeat: 1 });
        gameState.notify('Native flashlight SOS sequence sent.', 'success');
        return { ok: true, native: true };
      }
    } catch { /* Use the labelled browser simulation if the native plugin is unavailable. */ }
    const sequence = morseSequence('SOS');
    if (typeof navigator !== 'undefined') navigator.vibrate?.(sequence.map((step) => step.units * 180));
    let index = 0;
    const pulse = () => {
      if (destroyed || index >= sequence.length) {
        gameState.patch({ signal: { ...get(gameState).signal, flash: false } });
        return;
      }
      const step = sequence[index++];
      gameState.patch({ signal: { ...get(gameState).signal, flash: step.on } });
      morseTimer = setTimeout(pulse, step.units * 180);
    };
    clearTimeout(morseTimer);
    pulse();
    gameState.notify(`Web SOS simulator · screen flash and vibration · ${Math.ceil(morseDuration('SOS', 180) / 1000)} s`, 'info');
    return { ok: true, native: false };
  }

  function autoExplore() {
    if (ghostActive) {
      clearTimeout(ghostTimer);
      ghostActive = false;
      input.setTouchStick(0, 0);
      gameState.notify('Auto-Explore Ghost stopped.', 'info');
      return;
    }
    ghostActive = true;
    gameState.notify('SIMULATOR ACTIVE — replaying a short movement route. Inventory is untouched.', 'info');
    const route = [{ x: 0, y: 1, look: 0, duration: 1300 }, { x: 0.25, y: 1, look: 50, duration: 1100 }, { x: 0.6, y: 0.65, look: -30, duration: 1000 }, { x: 0, y: 0, look: 0, duration: 200 }];
    let index = 0;
    const play = () => {
      if (!ghostActive || index >= route.length) { ghostActive = false; input.setTouchStick(0, 0); gameState.notify('Auto-Explore Ghost route complete.', 'success'); return; }
      const step = route[index++];
      if (step.look) input.setLookDelta(step.look, 0);
      input.setTouchStick(step.x, step.y);
      ghostTimer = setTimeout(play, step.duration);
    };
    play();
  }

  function setPreset(preset) {
    if (!['calm', 'castaway', 'hardcore'].includes(preset)) return false;
    settings.update((value) => ({ ...value, preset }));
    const state = get(gameState);
    const recovered = preset !== 'hardcore' && state.ending === 'death';
    gameState.patch({ preset, ending: recovered ? null : state.ending, vitals: recovered ? { ...state.vitals, health: 100 } : state.vitals });
    gameState.notify(`${preset === 'calm' ? 'Calm Shores' : preset === 'hardcore' ? 'Hardcore Pro Sim' : 'Castaway'} preset applied.`, 'success');
    return true;
  }

  const controller = {
    interact, use: useItem, craft, build: buildStructure,
    lightFire, feedFire, blow: blowEmbers, autoExplore, setPreset, launchRaft, rigRaft, boardRaft, disembarkRaft,
    boardRowboat, disembarkRowboat, boardFerry, disembarkFerry,
    setSailTrim, setRudder, starFix, plotCourse, signal: raiseSignal, signalMirror: aimSignalMirror, sendMorse,
    setCompanion: chooseCompanion, setCompanionMode: changeCompanionMode,
    setTouchStick: input.setTouchStick, setLookDelta: input.setLookDelta, setAction: input.setAction,
    zoom: (amount) => { cameraDistance = clamp(cameraDistance + Number(amount || 0), 4.4, 15); },
    setCameraMode,
    setPaused: (paused) => {
      hostPaused = Boolean(paused);
      gameState.patch({ paused: hostPaused });
      if (hostPaused) input.setTouchStick(0, 0);
    },
    getPlayer: () => ({ x: player.x, y: player.y, z: player.z, yaw: player.yaw, swimming: player.swimming }),
    setWeather: (weather) => { if (['clear', 'trade', 'squall', 'storm'].includes(weather)) { transitionWeather(weather); gameState.patch({ weather }); } },
    destroy: () => stop()
  };
  unsubscribeCompanion = gameState.subscribe((state) => syncCompanionState(state.companion));
  setGameController(controller);

  let qaHook = null;
  let qaStyle = null;
  if (import.meta.env.DEV && typeof window !== 'undefined') {
    const qaNumber = (value) => value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value);
    const parseQaHour = (value) => {
      let numeric = qaNumber(value);
      if (typeof value === 'string' && /^\d{1,2}:\d{2}$/.test(value.trim())) {
        const [hours, minutes] = value.trim().split(':').map(Number);
        numeric = hours + minutes / 60;
      }
      return numeric == null ? null : ((numeric % 24) + 24) % 24;
    };
    const qaSnapCamera = () => {
      if (player.firstPerson) {
        const pose = terrainSafeFirstPersonCameraPose(player, player.yaw, player.pitch, terrainHeight);
        let safe = keepCameraAboveGround(pose.position, terrainHeight, 0.48);
        safe = pushCameraOutOfGeometry(safe, cameraCollisionRaycaster, cameraColliders, { radius: 0.16 });
        safe = keepCameraAboveGround(safe, terrainHeight, 0.48);
        camera.position.set(safe.x, safe.y, safe.z);
        camera.lookAt(pose.lookAt.x, pose.lookAt.y, pose.lookAt.z);
        target.set(pose.target.x, pose.target.y, pose.target.z);
      } else {
        target.set(player.x, player.y + 1.28, player.z);
        const desired = {
          x: player.x - Math.sin(player.yaw) * Math.cos(player.pitch) * cameraDistance,
          y: player.y + 2.1 + Math.sin(player.pitch) * cameraDistance,
          z: player.z + Math.cos(player.yaw) * Math.cos(player.pitch) * cameraDistance
        };
        let safe = terrainSafeCameraPosition(target, desired, terrainHeight, { clearance: 0.52 });
        safe = geometrySafeCameraPosition(target, safe, cameraCollisionRaycaster, cameraColliders);
        safe = keepCameraAboveGround(safe, terrainHeight, 0.52);
        safe = pushCameraOutOfGeometry(safe, cameraCollisionRaycaster, cameraColliders, { radius: 0.16 });
        safe = keepCameraAboveGround(safe, terrainHeight, 0.52);
        camera.position.set(safe.x, safe.y, safe.z);
        camera.lookAt(target);
      }
      actor.position.set(player.x, player.y, player.z);
      actor.rotation.y = visualYaw;
      animatedActor.position.set(player.x, player.y, player.z);
      animatedActor.rotation.y = visualYaw;
      cameraLook.copy(target);
      cameraPosition.copy(camera.position);
      cameraShakeTarget.copy(target);
      camera.updateMatrixWorld();
      hasCameraHistory = false;
    };
    const qaState = () => {
      const direction = camera.getWorldDirection(new THREE.Vector3());
      return {
        clock: player.simClock,
        player: {
          x: player.x, y: player.y, z: player.z,
          yaw: player.yaw, pitch: player.pitch,
          firstPerson: player.firstPerson,
          swimming: player.swimming, grounded: player.grounded
        },
        camera: {
          position: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
          direction: { x: direction.x, y: direction.y, z: direction.z }
        }
      };
    };
    const qaSetTime = (value) => {
      const hour = parseQaHour(value);
      if (hour == null) return false;
      player.simClock = hour;
      currentTide = tideHeight(player.simClock) * 0.42;
      gameState.patch({ clock: player.simClock, tide: currentTide });
      return player.simClock;
    };
    const qaSetPose = (pose = {}) => {
      const x = qaNumber(pose.x);
      const z = qaNumber(pose.z);
      const y = qaNumber(pose.y);
      if (x != null) player.x = x;
      if (z != null) player.z = z;
      const ground = terrainHeight(player.x, player.z);
      player.y = y ?? (Number.isFinite(ground) ? ground : player.y);
      player.vx = 0; player.vy = 0; player.vz = 0;
      player.swimming = Boolean(pose.swimming ?? false);
      player.diving = Boolean(pose.diving ?? false);
      player.grounded = pose.grounded ?? !player.swimming;
      player.stepPhase = 0;
      const yaw = qaNumber(pose.yaw);
      const heading = qaNumber(pose.heading);
      const pitch = qaNumber(pose.pitch);
      if (yaw != null) player.yaw = yaw;
      else if (heading != null) player.yaw = heading * Math.PI / 180;
      if (pitch != null) player.pitch = clamp(pitch, -0.58, 0.34);
      visualYaw = Math.PI - player.yaw;
      if (pose.firstPerson != null || pose.mode != null) {
        const firstPerson = pose.firstPerson == null ? pose.mode === 'first' : Boolean(pose.firstPerson);
        setCameraMode(firstPerson);
        settings.update((value) => ({ ...value, firstPerson }));
      }
      const requestedTime = pose.time ?? pose.hour ?? pose.clock;
      if (requestedTime != null) qaSetTime(requestedTime);
      qaSnapCamera();
      const state = get(gameState);
      gameState.patch({
        clock: player.simClock,
        tide: currentTide,
        player: {
          ...state.player,
          x: player.x, y: player.y, z: player.z,
          heading: ((player.yaw * 180 / Math.PI) % 360 + 360) % 360,
          swimming: player.swimming, diving: player.diving, grounded: player.grounded
        }
      });
      render(0, 1 / 60);
      return qaState();
    };
    qaStyle = document.createElement('style');
    qaStyle.dataset.castawayQa = 'true';
    qaStyle.textContent = `
      html[data-castaway-qa-hide-hud="true"] .game-header,
      html[data-castaway-qa-hide-hud="true"] .hud-layer,
      html[data-castaway-qa-hide-hud="true"] .shipwreck-intro,
      html[data-castaway-qa-hide-hud="true"] .cinematic-tint,
      html[data-castaway-qa-hide-hud="true"] .sos-flash,
      html[data-castaway-qa-hide-hud="true"] .game-toast,
      html[data-castaway-qa-hide-hud="true"] .action-impact,
      html[data-castaway-qa-hide-hud="true"] .ending-scrim { visibility: hidden !important; opacity: 0 !important; pointer-events: none !important; }
    `;
    document.head.appendChild(qaStyle);
    qaHook = {
      set: qaSetPose,
      setPose: qaSetPose,
      setPlayerPose: qaSetPose,
      setTime: qaSetTime,
      setClock: qaSetTime,
      setCameraMode,
      pause: controller.setPaused,
      pauseRender: () => { loop.stop(); return true; },
      resumeRender: () => { loop.start(); return true; },
      hideHud: (hidden = true) => {
        if (hidden) document.documentElement.setAttribute('data-castaway-qa-hide-hud', 'true');
        else document.documentElement.removeAttribute('data-castaway-qa-hide-hud');
        return Boolean(hidden);
      },
      advance: (value = 1) => {
        let remaining = clamp(qaNumber(value) ?? 1, 0, 5);
        while (remaining > 1e-6) {
          const dt = Math.min(1 / 60, remaining);
          tick(dt);
          remaining -= dt;
        }
        qaSnapCamera();
        render(0, 1 / 60);
        return qaState();
      },
      get: qaState,
      inspect: qaState
    };
    window.__qa = qaHook;
  }

  function tick(dt) {
    player.elapsed += dt;
    player.simClock += dt / 60;
    let crossedMidnight = false;
    if (player.simClock >= 24) { player.simClock -= 24; islandDay += 1; crossedMidnight = true; }
    if (islandDay > lastTrackedDay) {
      lastTrackedDay = islandDay;
      recordRetentionEvent('day_reached', { day: islandDay });
    }
    currentTide = tideHeight(player.simClock) * 0.42;
    if (crossedMidnight && islandDay !== lastWeatherDay) {
      transitionWeather(updateWeather(0, islandDay, SEED));
      lastWeatherDay = islandDay;
      const state = get(gameState);
      const elapsedDays = Math.max(1, islandDay - lastEcologyDay);
      lastEcologyDay = islandDay;
      gameState.patch({ weather: weatherType, ecology: simulateEcology(state.ecology, elapsedDays) });
    }
    weatherTransitionElapsed = Math.min(WEATHER_TRANSITION_SECONDS, weatherTransitionElapsed + dt);
    const lightningSample = lightningController.advance(dt, weatherType);
    const accessibility = get(settings);
    lightningStrength = accessibility.reduceFlashes || accessibility.reducedMotion ? 0 : lightningSample;
    const rescueWindow = Math.floor(player.simClock * 2);
    if (rescueWindow !== lastRescueWindow) {
      lastRescueWindow = rescueWindow;
      const state = get(gameState);
      if (state.signal?.active || state.fire?.lit || (state.inventory.signalBundle || 0) > 0) attemptSignal('scheduled-pass');
    }
    advanceHarborFerryService(harborService, dt, {
      heightAt: terrainHeight,
      surfaceAt: (x, z) => sampleOceanSurface(x, z, player.elapsed, { weather: weatherType, seaLevel: currentTide }).height
    });
    if (playerOnFerry) {
      if (harborService.arrivals >= playerFerryArrivalTarget && harborService.currentDockId === playerFerryDestinationId) {
        disembarkFerry({ automatic: true });
      } else {
        const forwardX = Math.sin(harborService.boat.yaw);
        const forwardZ = -Math.cos(harborService.boat.yaw);
        player.x = harborService.boat.x - forwardX * 0.86;
        player.y = harborService.boat.y + 0.54;
        player.z = harborService.boat.z - forwardZ * 0.86;
        player.yaw = harborService.boat.yaw;
        player.swimming = false;
        player.diving = false;
        player.grounded = false;
      }
    }
    const controls = input.snapshot();
    const look = input.consumeLook();
    player.yaw -= look.x;
    player.pitch = clamp(player.pitch - look.y, -0.58, 0.34);
    const moving = Math.hypot(controls.moveX, controls.moveY) > 0.05;
    const aboardRaft = Boolean(raftRuntime && get(gameState).raft?.aboard);
    const aboardRowboat = rowboatAboard;
    const aboardFerry = playerOnFerry;
    const aboard = aboardRaft || aboardRowboat || aboardFerry;
    let facingDirectionX = player.vx;
    let facingDirectionZ = player.vz;
    if (aboardRaft) {
      if (Math.abs(controls.moveX) > 0.12) raftRuntime.rudder = controls.moveX;
      const beforeX = raftRuntime.x;
      const beforeZ = raftRuntime.z;
      const forcing = weatherForcing(weatherType);
      raftRuntime = stepRaft(raftRuntime, dt, {
        time: player.elapsed, wind: { x: forcing.wind * 0.86, z: forcing.wind * 0.34 },
        weather: weatherType, current: currentAt(raftRuntime.x, raftRuntime.z, player.simClock), seaLevel: currentTide,
        sailArea: raftRuntime.seaworthy ? 10.5 : 0, trim: raftRuntime.sailTrim, rudder: raftRuntime.rudder
      });
      raftTravelDistance += Math.hypot(raftRuntime.x - beforeX, raftRuntime.z - beforeZ);
      player.x = raftRuntime.x; player.y = raftRuntime.y + 0.55; player.z = raftRuntime.z;
      player.yaw = raftRuntime.yaw - Math.PI; player.vx = raftRuntime.vx; player.vz = raftRuntime.vz;
      facingDirectionX = player.vx;
      facingDirectionZ = player.vz;
      player.swimming = false; player.diving = false; player.grounded = false; player.coyoteTime = 0;
      player.oxygen = Math.min(45, player.oxygen + dt * 2.4);
      if (raftVisual) { raftVisual.position.set(raftRuntime.x, raftRuntime.y, raftRuntime.z); raftVisual.rotation.set(raftRuntime.roll, raftRuntime.yaw, raftRuntime.pitch, 'YXZ'); }
      if (raftTravelDistance >= 5500 && get(gameState).ending !== 'voyage') {
        const state = get(gameState);
        const journal = normalizeMysteryJournal(state.journal);
        gameState.patch({ ending: 'voyage', goals: { ...state.goals, voyage: true }, journal: { ...journal, lastEnding: 'voyage', entries: [...journal.entries, { day: islandDay, type: 'voyage', text: 'The raft reached harbor lights after a 5.5 km open-water crossing.', at: Date.now() }] } });
        recordRetentionEvent('ending', { ending: 'voyage' });
        gameState.notify('Harbor lights. You made the open-water crossing.', 'success');
      }
    } else if (aboardRowboat) {
      stepLoanerRowboat(dt, { stroke: controls.moveY, steer: controls.moveX, occupied: true });
      player.x = rowboatRuntime.x;
      player.y = rowboatRuntime.y + 0.52;
      player.z = rowboatRuntime.z;
      player.yaw = rowboatRuntime.yaw;
      player.vx = rowboatRuntime.vx;
      player.vz = rowboatRuntime.vz;
      player.swimming = false;
      player.diving = false;
      player.grounded = false;
      player.coyoteTime = 0;
      player.oxygen = Math.min(45, player.oxygen + dt * 2.4);
      facingDirectionX = Math.sin(rowboatRuntime.yaw);
      facingDirectionZ = -Math.cos(rowboatRuntime.yaw);
    } else if (aboardFerry) {
      const forwardX = Math.sin(harborService.boat.yaw);
      const forwardZ = -Math.cos(harborService.boat.yaw);
      player.x = harborService.boat.x - forwardX * 0.86;
      player.y = harborService.boat.y + 0.54;
      player.z = harborService.boat.z - forwardZ * 0.86;
      player.yaw = harborService.boat.yaw;
      player.vx = harborService.boat.vx;
      player.vz = harborService.boat.vz;
      player.swimming = false;
      player.diving = false;
      player.grounded = false;
      player.coyoteTime = 0;
      player.oxygen = Math.min(45, player.oxygen + dt * 2.4);
      facingDirectionX = Math.sin(harborService.boat.yaw);
      facingDirectionZ = -Math.cos(harborService.boat.yaw);
    } else {
      if (raftRuntime) {
        raftRuntime = stepRaft(raftRuntime, dt, { time: player.elapsed, wind: { x: 0, z: 0 }, weather: weatherType, current: { x: 0, z: 0 }, seaLevel: currentTide, sailArea: 0, trim: raftRuntime.sailTrim, rudder: 0 });
        if (raftVisual) { raftVisual.position.set(raftRuntime.x, raftRuntime.y, raftRuntime.z); raftVisual.rotation.set(raftRuntime.roll, raftRuntime.yaw, raftRuntime.pitch, 'YXZ'); }
      }
      stepLoanerRowboat(dt, { occupied: false });
      const forwardX = Math.sin(player.yaw);
      const forwardZ = -Math.cos(player.yaw);
      const rightX = Math.cos(player.yaw);
      const rightZ = Math.sin(player.yaw);
      let moveX = forwardX * controls.moveY + rightX * controls.moveX;
      let moveZ = forwardZ * controls.moveY + rightZ * controls.moveX;
      const length = Math.hypot(moveX, moveZ);
      if (length > 1) { moveX /= length; moveZ /= length; }
      if (moving) {
        facingDirectionX = moveX;
        facingDirectionZ = moveZ;
      }
      const ground = terrainHeight(player.x, player.z);
      const surface = sampleOceanSurface(player.x, player.z, player.elapsed, { weather: weatherType, seaLevel: currentTide });
      const swimming = player.swimming ? ground < surface.height + 0.26 : ground < surface.height - 0.08;
      player.swimming = swimming;
      if (!swimming && openClanGatesNear(clanActivity.gates, player.x, player.z, 3.4) > 0) {
        gameState.notify('The clan gate swings open as you approach.', 'info');
      }
      const speed = playerMoveSpeed({ swimming, diving: swimming && controls.crouch, sprinting: controls.sprint, crouching: controls.crouch });
      const response = swimming ? 2.2 : moving ? 10 : 7;
      const motionBlend = motionEaseFactor(dt, response);
      player.vx = lerp(player.vx, moveX * speed, motionBlend);
      player.vz = lerp(player.vz, moveZ * speed, motionBlend);
      if (!moving) {
        facingDirectionX = player.vx;
        facingDirectionZ = player.vz;
      }
      if (player.swimming) {
        player.x = clamp(player.x + player.vx * dt, -WORLD_HALF, WORLD_HALF);
        player.z = clamp(player.z + player.vz * dt, -WORLD_HALF, WORLD_HALF);
      } else {
        const movement = moveCircleWithObstacles(
          { x: player.x, z: player.z }, player.vx * dt, player.vz * dt, worldObstacles,
          { radius: 0.42, footY: player.y, worldHalf: WORLD_HALF }
        );
        player.x = movement.x;
        player.z = movement.z;
        if (movement.blockedX) player.vx = 0;
        if (movement.blockedZ) player.vz = 0;
      }
      const height = terrainHeight(player.x, player.z);
      const oceanAtPlayer = sampleOceanSurface(player.x, player.z, player.elapsed, { weather: weatherType, seaLevel: currentTide });
      const landed = height > oceanAtPlayer.height + 0.15 ? height : oceanAtPlayer.height - 0.56;
      if (player.swimming) {
        player.diving = controls.crouch;
        player.vy = lerp(player.vy, 0, motionEaseFactor(dt, 2.2));
        if (controls.jump) {
          player.vy = Math.min(player.vy + 8.5 * dt, 3.8);
          input.consumeJumpBuffer();
        }
        player.y += player.vy * dt;
        const buoyancyBlend = motionEaseFactor(dt, 1.3);
        player.y = lerp(player.y, player.diving ? oceanAtPlayer.height - 3.6 : oceanAtPlayer.height - 0.42, buoyancyBlend);
        player.y = clamp(player.y, -6.5, oceanAtPlayer.height + 0.2);
        player.oxygen = player.diving ? Math.max(0, player.oxygen - dt) : Math.min(45, player.oxygen + dt * 1.8);
        player.grounded = false;
        player.coyoteTime = 0;
      } else {
        player.diving = false;
        player.oxygen = Math.min(45, player.oxygen + dt * 2.4);
        const previouslyGrounded = player.grounded;
        const impactVelocity = Math.max(0, -player.vy);
        const groundMotion = stepGroundMotion(player, landed, { dt, jump: controls.jump, bufferedJump: controls.jumpBuffered });
        if (groundMotion.jumped) input.consumeJumpBuffer();
        player.y = groundMotion.y;
        player.vy = groundMotion.vy;
        player.grounded = groundMotion.grounded;
        player.coyoteTime = groundMotion.coyoteTime;
        if (!previouslyGrounded && groundMotion.landed) {
          dispatchFeedback('landing', { intensity: clamp(0.45 + impactVelocity / 10, 0.45, 1.25) });
        }
      }
    }
    updateSettlers(dt);
    updateFerryActors(dt);
    harborVisuals.update({ playerState: rowboatRuntime, ferryState: harborService.boat, elapsed: player.elapsed });
    updateCompanion(dt);
    wildlife.update(dt, player.elapsed, player, Boolean(get(settings).peacefulWildlife));
    const facingYaw = getHumanFacingYaw(facingDirectionX, facingDirectionZ, moving && !aboard ? 0.05 : 0.12);
    if (facingYaw !== null) visualYaw = turnHumanYaw(visualYaw, facingYaw, dt, HUMAN_TURN_RATE);
    player.stepPhase += moving ? dt * (controls.sprint ? 12 : 7) : dt * 1.4;
    actor.position.set(player.x, player.y + (moving && player.grounded ? Math.sin(player.stepPhase) * 0.05 : 0), player.z);
    actor.rotation.y = visualYaw;
    actor.visible = !player.firstPerson && !characterReady;
    if (characterReady && characterAnimator) {
      animatedActor.position.set(player.x, player.y, player.z);
      animatedActor.visible = !player.firstPerson;
      animatedActor.rotation.y = visualYaw;
      if (activeGesture && player.elapsed >= activeGesture.until) activeGesture = null;
      const motionSpeed = aboard ? 0 : Math.hypot(player.vx, player.vz);
      const motion = activeGesture
        ? { clip: activeGesture.clip, timeScale: 1, loop: false }
        : selectHumanMotion({ speed: motionSpeed, sprinting: !player.swimming && controls.sprint && moving, grounded: player.grounded || aboard, swimming: player.swimming });
      characterAnimator.transition(motion, activeGesture ? 0.12 : 0.2);
      characterAnimator.update(dt);
    }
    water.position.set(player.x, currentTide, player.z);
    water.material.uniforms.uSeaLevel.value = currentTide;
    player.fireElapsed += dt;
    player.vitalsElapsed += dt;
    player.publishElapsed += dt;
    if (player.fireElapsed >= 1) {
      const elapsed = player.fireElapsed;
      player.fireElapsed = 0;
      const state = get(gameState);
      if (state.fire?.lit) {
        const force = weatherForcing(weatherType);
        const fire = updateFire(state.fire, elapsed, { wind: force.wind, rain: force.rain, sheltered: state.fire.sheltered });
        gameState.patch({ fire });
        if (!fire.lit) gameState.notify('The fire went out. Find dry fuel and relight it.', 'warning');
      }
    }
    if (player.vitalsElapsed >= 4) {
      const elapsed = player.vitalsElapsed;
      player.vitalsElapsed = 0;
      let survivedNight = false;
      let died = false;
      gameState.update((state) => {
        const preset = state.preset || 'castaway';
        const activity = aboard ? 'rest' : controls.sprint && moving ? 'sprint' : player.swimming ? 'swim' : moving ? 'walk' : 'rest';
        const vitals = advanceVitals(state.vitals, elapsed, { activity, preset, sprintFraction: aboard ? 0 : controls.sprint ? 1 : 0, temperature: weatherType === 'storm' || weatherType === 'squall' ? 24 : 29 });
        const fire = state.fire || { lit: false };
        const bodyTemp = preset === 'hardcore' ? updateBodyTemperature(player.bodyTemp, { airTemp: weatherType === 'storm' ? 18 : 26, wind: weatherForcing(weatherType).wind, wet: player.swimming, metabolicWatts: activity === 'sprint' ? 260 : activity === 'rest' ? 90 : 160, fireHeat: fire.lit ? 42 : 0, shelterHeat: fire.sheltered && fire.lit ? 17 : 0, dt: elapsed }) : 36.8;
        player.bodyTemp = bodyTemp;
        const firstNight = islandDay > 1 && vitals.health > 0;
        survivedNight = firstNight && !state.goals.firstNight;
        died = preset === 'hardcore' && vitals.health <= 0 && state.ending !== 'death';
        return { ...state, day: islandDay, clock: player.simClock, vitals, goals: { ...state.goals, firstNight: state.goals.firstNight || firstNight }, ending: died ? 'death' : state.ending, player: { ...state.player, x: player.x, y: player.y, z: player.z, heading: ((player.yaw * 180 / Math.PI) % 360 + 360) % 360, swimming: player.swimming, diving: player.diving, grounded: player.grounded, oxygen: player.oxygen, bodyTemp } };
      });
      if (survivedNight) {
        recordRetentionEvent('first_night');
        gameState.notify('First night survived. The island is yours to explore.', 'success');
      }
      if (died) {
        recordRetentionEvent('ending', { ending: 'death' });
        gameState.notify('Hardcore run ended. Export the journal before starting a new island.', 'warning');
      }
    }
    const halfHour = Math.floor(player.simClock * 2);
    if (halfHour !== lastRescueWindow) {
      lastRescueWindow = halfHour;
      const state = get(gameState);
      if (state.signal?.active || state.fire?.lit || state.inventory.signalBundle > 0) attemptSignal('scheduled-pass');
    }
    if (player.publishElapsed >= 0.5) {
      player.publishElapsed = 0;
      const heading = ((player.yaw * 180 / Math.PI) % 360 + 360) % 360;
      gameState.patchPlayer({ x: player.x, y: player.y, z: player.z, heading, swimming: player.swimming, diving: player.diving, grounded: player.grounded, oxygen: player.oxygen, bodyTemp: player.bodyTemp });
      gameState.patch({ day: islandDay, clock: player.simClock, sceneTime: player.elapsed, tide: currentTide, weather: weatherType });
      if (raftRuntime) {
        gameState.patch({ raft: { ...get(gameState).raft, x: raftRuntime.x, y: raftRuntime.y, z: raftRuntime.z, speed: raftRuntime.speed, distance: raftTravelDistance, heading: ((raftRuntime.yaw - Math.PI) * 180 / Math.PI % 360 + 360) % 360, hull: raftRuntime.hull, aboard: Boolean(raftRuntime.aboard), sailTrim: raftRuntime.sailTrim } });
      }
      const currentGameState = get(gameState);
      const nearbyHarbor = nearestHarborDock(player.x, player.z, Infinity, 'land');
      gameState.patch({
        rowboat: {
          ...currentGameState.rowboat,
          x: rowboatRuntime.x,
          y: rowboatRuntime.y,
          z: rowboatRuntime.z,
          speed: rowboatRuntime.speed,
          heading: ((rowboatRuntime.yaw * 180 / Math.PI) % 360 + 360) % 360,
          aboard: rowboatAboard,
          moored: rowboatRuntime.moored
        },
        ferry: {
          ...harborServiceStatus(harborService),
          secondsToLocalDock: nearbyHarbor ? harborSecondsUntilDock(harborService, nearbyHarbor.dock.id) : null,
          playerAboard: playerOnFerry,
          playerDestinationId: playerFerryDestinationId
        }
      });
      discoverNearby();
      updateActionHint();
    }
    input.advance(dt);
  }

  function moveCameraSafely(smoothing, delta, clearance) {
    const terrainSafeDesired = terrainSafeCameraPosition(target, cameraPosition, terrainHeight, { clearance });
    const geometrySafeDesired = geometrySafeCameraPosition(target, terrainSafeDesired, cameraCollisionRaycaster, cameraColliders);
    cameraPosition.set(geometrySafeDesired.x, geometrySafeDesired.y, geometrySafeDesired.z);
    camera.position.lerp(cameraPosition, 1 - Math.exp(-delta * smoothing));
    const terrainSafePath = terrainSafeCameraPosition(target, camera.position, terrainHeight, { clearance });
    const geometrySafePath = geometrySafeCameraPosition(target, terrainSafePath, cameraCollisionRaycaster, cameraColliders);
    camera.position.set(geometrySafePath.x, geometrySafePath.y, geometrySafePath.z);
    const safeFloor = keepCameraAboveGround(camera.position, terrainHeight, clearance);
    const safeGeometry = pushCameraOutOfGeometry(safeFloor, cameraCollisionRaycaster, cameraColliders, { radius: 0.16 });
    const safeFinal = keepCameraAboveGround(safeGeometry, terrainHeight, clearance);
    camera.position.set(safeFinal.x, safeFinal.y, safeFinal.z);
  }

  function updateCameraMotionVector(delta) {
    cameraCurrentForward.set(0, 0, -1).applyQuaternion(camera.quaternion);
    if (!hasCameraHistory) {
      previousCameraPosition.copy(camera.position);
      previousCameraQuaternion.copy(camera.quaternion);
      cameraMotionVector.set(0, 0);
      hasCameraHistory = true;
      return cameraMotionVector;
    }
    cameraPreviousForward.set(0, 0, -1).applyQuaternion(previousCameraQuaternion);
    cameraRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
    cameraUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    cameraPositionDelta.copy(camera.position).sub(previousCameraPosition);
    cameraDirectionDelta.copy(cameraCurrentForward).sub(cameraPreviousForward);
    const frameScale = clamp(Math.max(0, Number(delta) || 0) * 60, 0.25, 2);
    cameraMotionVector.set(
      clamp((cameraDirectionDelta.dot(cameraRight) * 0.28 - cameraPositionDelta.dot(cameraRight) * 0.0015) * frameScale, -0.035, 0.035),
      clamp((cameraDirectionDelta.dot(cameraUp) * 0.28 - cameraPositionDelta.dot(cameraUp) * 0.0015) * frameScale, -0.035, 0.035)
    );
    previousCameraPosition.copy(camera.position);
    previousCameraQuaternion.copy(camera.quaternion);
    return cameraMotionVector;
  }

  function render(_alpha, delta) {
    const targetLighting = skyLighting(player.simClock, islandDay + 40, -12, weatherType, lightningStrength);
    const lighting = weatherTransitionElapsed >= WEATHER_TRANSITION_SECONDS
      ? targetLighting
      : blendSkyLighting(
        skyLighting(player.simClock, islandDay + 40, -12, weatherTransitionFrom, lightningStrength),
        targetLighting,
        weatherTransitionElapsed / WEATHER_TRANSITION_SECONDS
      );
    const horizontal = Math.cos(lighting.sun.elevation);
    sky.sun.position.set(Math.sin(lighting.sun.azimuth) * horizontal * 420, Math.sin(lighting.sun.elevation) * 420, Math.cos(lighting.sun.azimuth) * horizontal * 420);
    sky.sun.intensity = lighting.sunIntensity;
    sky.sun.color.set(lighting.sunColor);
    sky.hemisphere.intensity = lighting.ambient;
    sky.disc.visible = lighting.sun.elevation > -0.02;
    scene.fog.color.set(lighting.fogColor);
    scene.fog.density = lighting.fogDensity;
    scene.background.set(lighting.skyHorizon);
    updateSkyPalette(sky, lighting);
    updateResourceHighlight(player.elapsed);
    const signalDaylight = daylightAt(player.simClock, islandDay + 40, -12);
    signalGlint.visible = signalGlintAimed && weatherType !== 'storm' && weatherType !== 'squall' && signalDaylight > 0.08;
    if (signalGlint.visible) {
      const x = player.x + signalGlintDirection.x * 80;
      const z = player.z + signalGlintDirection.z * 80;
      signalGlint.position.set(x, Math.max(player.y + signalGlintDirection.y * 80, terrainHeight(x, z) + 3), z);
      const accessibility = get(settings);
      if (!accessibility.reducedMotion && !accessibility.reduceFlashes) signalGlint.scale.setScalar(0.96 + 0.08 * Math.sin(player.elapsed * TAU / 0.8));
      else signalGlint.scale.setScalar(1);
    }
    water.material.uniforms.uTime.value = player.elapsed;
    water.material.uniforms.uWaveScale.value = weatherForcing(weatherType).waveScale;
    water.material.uniforms.uSunDirection.value.copy(sky.sun.position).normalize();
    water.material.uniforms.uDaylight.value = lighting.daylight;
    water.material.uniforms.uFogColor.value.set(lighting.fogColor);
    water.material.uniforms.uFogDensity.value = lighting.fogDensity;
    updateClouds(clouds, delta);
    const wind = weatherForcing(weatherType).wind;
    updateFoliage(foliage, player.elapsed, islandDay);
    updateClanCamps(clanCamps, player.elapsed, wind, lighting.daylight);
    const motionPreferences = get(settings);
    updateWaterfallVisuals(waterfall, player.elapsed, {
      reducedMotion: motionPreferences.reducedMotion,
      reduceFlashes: motionPreferences.reduceFlashes
    });
    for (const bird of gulls) {
      const data = bird.userData;
      data.angle += delta * data.speed;
      bird.position.set(Math.cos(data.angle) * data.radius, 34 + Math.sin(player.elapsed * 1.4 + data.phase) * 2.2, Math.sin(data.angle) * data.radius);
      bird.rotation.y = -data.angle + Math.PI / 2;
      bird.rotation.z = Math.sin(player.elapsed * 3 + data.phase) * 0.14;
    }
    wreck.rotation.z = Math.sin(player.elapsed * 0.8) * 0.018;
    if (fireGroup) {
      const fire = get(gameState).fire;
      const accessibility = get(settings);
      const flicker = accessibility.reducedMotion || accessibility.reduceFlashes ? 0 : Math.sin(player.elapsed * 14.5) * 0.12 + Math.sin(player.elapsed * 8.1) * 0.08;
      fireGroup.visible = Boolean(fire?.lit || (fire?.embers || 0) > 0.03);
      fireGroup.userData.flame.scale.set(0.9 + flicker, 0.78 + Math.abs(flicker) * 1.6, 0.9 + flicker);
      fireGroup.userData.flame.material.opacity = fire?.lit ? 0.68 + Math.abs(flicker) : 0.16;
      fireGroup.userData.light.intensity = fire?.lit ? 1.4 + Math.abs(flicker) * 5 : 0.25;
    }
    const yaw = player.yaw;
    const pitch = player.pitch;
    if (player.firstPerson) {
      const pose = terrainSafeFirstPersonCameraPose(player, yaw, pitch, terrainHeight);
      const swaySettings = get(settings);
      const swayStrength = swaySettings.reducedMotion ? 0 : clamp((Number(swaySettings.cameraSway) || 0) / 100, 0, 1);
      const locomotion = clamp(Math.hypot(player.vx, player.vz) / 2.4, 0, 1);
      pose.position.x += Math.sin(player.stepPhase) * 0.025 * swayStrength * locomotion;
      pose.position.y += Math.abs(Math.sin(player.stepPhase * 0.5)) * 0.014 * swayStrength * locomotion;
      pose.lookAt.y += Math.sin(player.stepPhase) * 0.01 * swayStrength * locomotion;
      target.set(pose.target.x, pose.target.y, pose.target.z);
      cameraPosition.set(pose.position.x, pose.position.y, pose.position.z);
      moveCameraSafely(18, delta, 0.48);
      cameraShakeTarget.set(pose.lookAt.x, pose.lookAt.y, pose.lookAt.z);
      camera.lookAt(pose.lookAt.x, pose.lookAt.y, pose.lookAt.z);
    } else {
      target.set(player.x, player.y + 1.28, player.z);
      cameraPosition.set(player.x - Math.sin(yaw) * Math.cos(pitch) * cameraDistance, player.y + 2.1 + Math.sin(pitch) * cameraDistance, player.z + Math.cos(yaw) * Math.cos(pitch) * cameraDistance);
      moveCameraSafely(6.5, delta, 0.52);
      cameraLook.lerp(target, 1 - Math.exp(-delta * 8));
      cameraShakeTarget.copy(cameraLook);
      camera.lookAt(cameraLook);
    }
    const accessibility = get(settings);
    const requestedFov = clamp((Number(accessibility.fieldOfView) || 60) + (player.swimming ? 4 : 0), 50, 100);
    camera.fov = lerp(camera.fov, requestedFov, 1 - Math.exp(-delta * 2));
    camera.updateProjectionMatrix();
    if (Math.abs(camera.fov - shadowFrustumFov) >= 0.25) updateShadowFrustums();
    const baseCameraPosition = cameraBasePosition.copy(camera.position);
    const baseCameraQuaternion = cameraBaseQuaternion.copy(camera.quaternion);
    const feedbackSample = feedback.sample();
    const shakeStrength = accessibility.reducedMotion ? 0 : clamp((Number(accessibility.shakeStrength) || 0) / 100, 0, 1);
    if (shakeStrength > 0 && feedbackSample.trauma > 0) {
      const viewDistance = camera.position.distanceTo(cameraShakeTarget);
      const viewHeight = 2 * viewDistance * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
      const viewWidth = viewHeight * camera.aspect;
      cameraShakeOffset.set(
        feedbackSample.shakeX * viewWidth * feedbackSample.screenFraction * shakeStrength,
        feedbackSample.shakeY * viewHeight * feedbackSample.screenFraction * shakeStrength,
        0
      ).applyQuaternion(camera.quaternion);
      camera.position.add(cameraShakeOffset);
      const safeShakenPosition = keepCameraAboveGround(camera.position, terrainHeight, player.firstPerson ? 0.48 : 0.52);
      camera.position.set(safeShakenPosition.x, safeShakenPosition.y, safeShakenPosition.z);
      const roll = feedbackSample.shakeRoll * feedbackSample.screenFraction * 1.2 * shakeStrength;
      cameraShakeRotation.setFromAxisAngle(cameraRollAxis, roll);
      camera.quaternion.multiply(cameraShakeRotation);
      camera.updateMatrixWorld();
    }
    sky.sky.position.copy(camera.position);
    sky.disc.position.copy(sky.sun.position).normalize().multiplyScalar(500).add(camera.position);
    water.position.set(player.x, currentTide, player.z);
    water.material.uniforms.uCameraPosition.value.copy(camera.position);
    const motionVector = updateCameraMotionVector(delta);
    const motionBlur = accessibility.reducedMotion || !accessibility.motionBlur ? 0 : 0.62;
    shadowCascades.update(sky.sun);
    renderer.info.reset();
    environmentProbe.update({ ...lighting, sunDirection: sky.sun.position }, { quality: qualityGovernor.quality, elapsed: player.elapsed });
    try {
      postFx.render(scene, camera, lighting, selectedTheme, qualityGovernor.quality, { strength: motionBlur, vector: motionVector });
    } finally {
      camera.position.copy(baseCameraPosition);
      camera.quaternion.copy(baseCameraQuaternion);
      camera.updateMatrixWorld();
    }
  }

  function resize() {
    const width = Math.max(1, canvas.clientWidth || window.innerWidth);
    const height = Math.max(1, canvas.clientHeight || window.innerHeight);
    const nextPixelRatio = Math.min(window.devicePixelRatio || 1, 1.65);
    if (Math.abs(nextPixelRatio - basePixelRatio) > 0.001) {
      basePixelRatio = nextPixelRatio;
      renderer.setPixelRatio(basePixelRatio * renderScaleForQuality(qualityGovernor.quality));
    }
    renderer.setSize(width, height, false);
    postFx.setSize(width, height, basePixelRatio * renderScaleForQuality(qualityGovernor.quality));
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    updateShadowFrustums();
  }
  if ('ResizeObserver' in window) {
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
  } else window.addEventListener('resize', resize);
  resize();
  const loop = createFixedLoop({
    update: tick,
    render,
    beforeFrame: (realDelta) => {
      const feedbackFrame = feedback.advance(realDelta);
      feedbackFrameScale = feedbackFrame.frameScale;
      input.poll();
    },
    getTimeScale: () => hostPaused ? 0 : get(settings).reducedMotion ? 1 : feedback.sample().timeScale,
    getFrameTimeScale: () => get(settings).reducedMotion ? 1 : feedbackFrameScale,
    onStats: (stats) => {
      const currentQuality = qualityGovernor.sample(stats.frameTime, stats.sampleSeconds);
      let instancedMeshes = 0;
      let batchedInstances = 0;
      scene.traverse((object) => {
        if (!object.isInstancedMesh || !object.visible) return;
        instancedMeshes += 1;
        batchedInstances += object.count;
      });
      onStats({
        ...stats,
        quality: currentQuality,
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        instancedMeshes,
        batchedInstances,
        availableResources: resources.reduce((total, node) => total + Number(node.userData.available), 0),
        visibleSettlers: [...settlerActors, ...ferryActors].reduce((total, actor) => total + Number(actor.group.visible), 0),
        gpuGeometries: renderer.info.memory.geometries,
        gpuTextures: renderer.info.memory.textures,
        gpuPrograms: renderer.info.programs?.length ?? 0,
        shadowCascades: shadowCascades.budget.cascades,
        shadowMapSize: shadowCascades.budget.mapSize,
        postMsaaSamples: postFx.quality.samples,
        bloomLevels: postFx.quality.bloomLevels,
        heap: performance.memory?.usedJSHeapSize ?? null
      });
    }
  });
  loop.start();
  const readyState = get(gameState);
  gameState.patch({ gameReady: true, day: islandDay, clock: player.simClock, weather: weatherType, player: { ...readyState.player, x: player.x, y: player.y, z: player.z, heading: ((player.yaw * 180 / Math.PI) % 360 + 360) % 360, swimming: player.swimming, diving: player.diving, grounded: player.grounded, oxygen: player.oxygen, bodyTemp: player.bodyTemp } });

  function stop() {
    if (destroyed) return;
    destroyed = true;
    if (qaHook && window.__qa === qaHook) delete window.__qa;
    qaStyle?.remove();
    document.documentElement.removeAttribute('data-castaway-qa-hide-hud');
    loop.stop();
    clearTimeout(ghostTimer);
    clearTimeout(morseTimer);
    input.destroy();
    unsubscribeTheme();
    unsubscribeCompanion();
    resizeObserver?.disconnect();
    window.removeEventListener('resize', resize);
    setGameController(null);
    gameState.patch({ gameReady: false });
    characterAnimator?.dispose();
    for (const actor of [...settlerActors, ...ferryActors]) actor.animator?.dispose();
    gltfAssets.dispose();
    harborVisuals.dispose?.();
    environmentProbe.dispose();
    shadowCascades.dispose();
    postFx.dispose();
    disposeSceneResources(scene);
    renderer.dispose();
  }

  return { renderer, scene, camera, controller, destroy: stop };
}
