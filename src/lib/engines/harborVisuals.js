import * as THREE from 'three';
import { HARBOR_DOCKS } from './harborFerry.js';

function addMesh(group, geometry, material, position, rotation = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function createDockVisual(scene, dock, heightAt, cameraColliderMaterial) {
  const group = new THREE.Group();
  group.name = `${dock.name} timber landing`;
  const wood = new THREE.MeshStandardMaterial({ color: '#76563d', roughness: 0.94 });
  const sunlitWood = new THREE.MeshStandardMaterial({ color: '#a6845f', roughness: 0.92 });
  const rope = new THREE.MeshStandardMaterial({ color: '#b49d73', roughness: 1 });
  const marker = new THREE.MeshStandardMaterial({ color: '#50b99f', emissive: '#194d43', emissiveIntensity: 0.5, roughness: 0.44 });
  const dx = dock.water.x - dock.land.x;
  const dz = dock.water.z - dock.land.z;
  const length = Math.hypot(dx, dz);
  const yaw = Math.atan2(dx, dz);
  const landHeight = heightAt(dock.land.x, dock.land.z);
  const segments = Math.max(4, Math.ceil(length / 1.15));
  const pointAt = (t) => ({ x: dock.land.x + dx * t, z: dock.land.z + dz * t });
  const deckHeightAt = (point) => Math.max(0.82, heightAt(point.x, point.z) + 0.28);
  const addDockMesh = (parent, geometry, material, position, rotation = [0, 0, 0]) =>
    addMesh(parent, geometry, material, position, rotation);

  for (let index = 0; index < segments; index += 1) {
    const t = (index + 0.5) / segments;
    const point = pointAt(t);
    const deckY = deckHeightAt(point);
    addDockMesh(group, new THREE.BoxGeometry(2.55, 0.14, length / segments + 0.035),
      index % 3 ? sunlitWood : wood, [point.x, deckY, point.z], [0, yaw, 0]);
  }

  const postCount = Math.max(2, Math.ceil(length / 3.1));
  for (let index = 0; index <= postCount; index += 1) {
    const t = index / postCount;
    const point = pointAt(t);
    const deckY = deckHeightAt(point);
    for (const side of [-1, 1]) {
      const sideX = Math.cos(yaw) * side * 1.04;
      const sideZ = -Math.sin(yaw) * side * 1.04;
      const x = point.x + sideX;
      const z = point.z + sideZ;
      const ground = heightAt(x, z);
      const bottom = Number.isFinite(ground) ? Math.min(ground, deckY - 0.55) : deckY - 1.3;
      const postLength = Math.max(0.7, deckY - bottom + 0.45);
      addDockMesh(group, new THREE.CylinderGeometry(0.075, 0.11, postLength, 6), wood,
        [x, deckY - postLength / 2 + 0.05, z]);
    }
  }

  const railY = Math.max(landHeight + 2.25, 4.2);
  const sign = new THREE.Group();
  sign.name = `${dock.name} route sign`;
  const signX = dock.land.x - Math.sin(yaw) * 1.65;
  const signZ = dock.land.z + Math.cos(yaw) * 1.65;
  sign.position.set(signX, railY, signZ);
  sign.rotation.y = yaw;
  addDockMesh(sign, new THREE.BoxGeometry(1.5, 0.12, 0.13), wood, [0, -0.62, 0]);
  addDockMesh(sign, new THREE.BoxGeometry(0.12, 1.35, 0.12), wood, [0, 0, 0]);
  const board = addDockMesh(sign, new THREE.BoxGeometry(1.45, 0.58, 0.1), sunlitWood, [0, 0.34, 0]);
  board.name = `${dock.sign} carved harbor placard`;
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = 144;
    const context = canvas.getContext('2d');
    if (context) {
      context.fillStyle = '#73553a';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.strokeStyle = '#d5b98a';
      context.lineWidth = 7;
      context.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillStyle = '#f2ddb2';
      context.font = 'bold 32px system-ui, sans-serif';
      context.fillText(dock.sign, canvas.width / 2, 52, canvas.width - 32);
      context.fillStyle = '#d6c59d';
      context.font = '20px system-ui, sans-serif';
      context.fillText(dock.routeLabel.toUpperCase(), canvas.width / 2, 94, canvas.width - 32);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      const placard = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 0.48), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.83 }));
      placard.name = `${dock.sign} legible route text`;
      placard.position.set(0, 0.34, 0.055);
      placard.castShadow = false;
      sign.add(placard);
    }
  }
  addMesh(sign, new THREE.OctahedronGeometry(0.13, 0), marker, [0, 0.72, 0.07]);
  addMesh(sign, new THREE.TorusGeometry(0.24, 0.035, 5, 16), rope, [0, -0.64, 0.04], [Math.PI / 2, 0, 0]);
  group.add(sign);

  const buoy = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), marker);
  buoy.name = `${dock.name} floating channel marker`;
  buoy.position.set(dock.water.x + Math.cos(yaw) * 2.2, 0.35, dock.water.z - Math.sin(yaw) * 2.2);
  buoy.scale.set(0.78, 1.25, 0.78);
  group.add(buoy);
  scene.add(group);

  // Keep the camera broad phase cheap: a few deck slabs and one route-sign proxy
  // cover the whole landing without ray-testing every visual plank and piling.
  const cameraColliders = [];
  const colliderGeometries = [];
  const deckColliderGeometry = new THREE.BoxGeometry(2.55, 0.2, length / 3 + 0.06);
  colliderGeometries.push(deckColliderGeometry);
  for (let index = 0; index < 3; index += 1) {
    const point = pointAt((index + 0.5) / 3);
    const collider = new THREE.Mesh(deckColliderGeometry, cameraColliderMaterial);
    collider.name = `${dock.name} deck camera collision proxy ${index + 1}`;
    collider.position.set(point.x, deckHeightAt(point), point.z);
    collider.rotation.y = yaw;
    collider.updateMatrixWorld(true);
    cameraColliders.push(collider);
  }
  const signColliderGeometry = new THREE.BoxGeometry(1.6, 1.8, 0.22);
  colliderGeometries.push(signColliderGeometry);
  const signCollider = new THREE.Mesh(signColliderGeometry, cameraColliderMaterial);
  signCollider.name = `${dock.name} route sign camera collision proxy`;
  signCollider.position.set(signX, railY + 0.05, signZ);
  signCollider.rotation.y = yaw;
  signCollider.updateMatrixWorld(true);
  cameraColliders.push(signCollider);
  return { group, dock, buoy, sign, cameraColliders, colliderGeometries };
}

export function createRowboatVisual(scene, boat, { name = 'island rowboat', pennantColor = '#f2a33a' } = {}) {
  const group = new THREE.Group();
  group.name = name;
  const hullMaterial = new THREE.MeshStandardMaterial({ color: '#6f4c34', roughness: 0.93, side: THREE.DoubleSide });
  const innerMaterial = new THREE.MeshStandardMaterial({ color: '#b38a5c', roughness: 0.94 });
  const darkWood = new THREE.MeshStandardMaterial({ color: '#503a2b', roughness: 0.96 });
  const paddleMaterial = new THREE.MeshStandardMaterial({ color: '#a47b50', roughness: 0.9 });
  const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.72, 3.7, 4, 9), hullMaterial);
  hull.name = 'shallow timber skiff hull';
  hull.rotation.x = Math.PI / 2;
  hull.scale.set(0.92, 0.92, 0.25);
  hull.position.y = 0.18;
  hull.castShadow = true;
  hull.receiveShadow = true;
  group.add(hull);

  for (let index = 0; index < 5; index += 1) {
    const z = (index - 2) * 0.68;
    addMesh(group, new THREE.BoxGeometry(1.14, 0.075, 0.57), index % 2 ? innerMaterial : darkWood, [0, 0.39, z]);
  }
  for (const z of [-0.82, 0.78]) {
    addMesh(group, new THREE.BoxGeometry(1.48, 0.115, 0.18), innerMaterial, [0, 0.62, z]);
  }
  for (const side of [-1, 1]) {
    addMesh(group, new THREE.BoxGeometry(0.1, 0.15, 3.45), darkWood, [side * 0.58, 0.48, 0]);
  }

  const oars = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.name = side < 0 ? 'port rowing oar' : 'starboard rowing oar';
    pivot.position.set(side * 0.58, 0.62, 0.05);
    const shaft = addMesh(pivot, new THREE.CylinderGeometry(0.026, 0.035, 1.55, 6), paddleMaterial, [side * 0.55, 0, 0], [0, 0, Math.PI / 2]);
    shaft.name = 'wooden oar shaft';
    const blade = addMesh(pivot, new THREE.BoxGeometry(0.16, 0.07, 0.48), innerMaterial, [side * 1.28, -0.08, -0.05], [0, 0, side * 0.12]);
    blade.name = 'broad river-oar blade';
    group.add(pivot);
    oars.push(pivot);
  }

  const bowKnot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), innerMaterial);
  bowKnot.name = 'bow rope cleat';
  bowKnot.position.set(0, 0.54, -2.18);
  group.add(bowKnot);

  const mast = addMesh(group, new THREE.CylinderGeometry(0.035, 0.055, 1.65, 6), darkWood, [0, 1.25, 0.72]);
  mast.name = 'high-visibility harbor pennant mast';
  const pennantShape = new THREE.Shape();
  pennantShape.moveTo(0, 0.24);
  pennantShape.lineTo(0.74, 0);
  pennantShape.lineTo(0, -0.24);
  pennantShape.closePath();
  const pennant = new THREE.Mesh(new THREE.ShapeGeometry(pennantShape), new THREE.MeshBasicMaterial({
    color: pennantColor, side: THREE.DoubleSide, toneMapped: false
  }));
  pennant.name = 'high-visibility harbor pennant';
  pennant.position.set(0.035, 1.95, 0.72);
  pennant.castShadow = false;
  group.add(pennant);
  scene.add(group);
  const visual = { group, oars, boat };
  updateRowboatVisual(visual, boat, 0);
  return visual;
}

export function updateRowboatVisual(visual, state, elapsed = 0) {
  if (!visual?.group || !state) return;
  const { group, oars } = visual;
  group.position.set(state.x, state.y, state.z);
  group.rotation.order = 'YXZ';
  group.rotation.set(
    Math.sin(elapsed * 1.63 + state.oarPhase) * 0.013,
    -state.yaw,
    Math.sin(elapsed * 1.17 + state.oarPhase * 0.7) * 0.018,
    'YXZ'
  );
  const stroke = Number.isFinite(state.oarPhase) ? state.oarPhase : 0;
  oars.forEach((oar, index) => {
    const phase = stroke + elapsed * (state.moored ? 0.22 : 0.75) + index * Math.PI;
    oar.rotation.y = Math.sin(phase) * (state.moored ? 0.08 : 0.36);
    oar.rotation.z = Math.cos(phase) * (state.moored ? 0.02 : 0.11);
  });
}

export function createHarborVisuals(scene, heightAt, {
  docks = HARBOR_DOCKS,
  playerBoat = null,
  ferryBoat = null
} = {}) {
  const cameraColliderMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false, depthWrite: false });
  const dockVisuals = docks.map((dock) => createDockVisual(scene, dock, heightAt, cameraColliderMaterial));
  const cameraColliders = dockVisuals.flatMap((dock) => dock.cameraColliders);
  const colliderGeometries = new Set(dockVisuals.flatMap((dock) => dock.colliderGeometries));
  const playerSkiff = playerBoat
    ? createRowboatVisual(scene, playerBoat, { name: 'loaner shoreline rowboat', pennantColor: '#f2a33a' })
    : null;
  const ferrySkiff = ferryBoat
    ? createRowboatVisual(scene, ferryBoat, { name: 'permanent harbor ferry · two-oarsman skiff', pennantColor: '#43dfc1' })
    : null;

  function update({ playerState = playerBoat, ferryState = ferryBoat, elapsed = 0 } = {}) {
    if (playerSkiff) updateRowboatVisual(playerSkiff, playerState, elapsed);
    if (ferrySkiff) updateRowboatVisual(ferrySkiff, ferryState, elapsed);
    for (const dock of dockVisuals) {
      dock.buoy.position.y = 0.34 + Math.sin(elapsed * 1.4 + dock.buoy.position.x) * 0.08;
      dock.sign.rotation.z = Math.sin(elapsed * 1.15 + dock.dock.water.z) * 0.012;
    }
  }

  update();
  return {
    docks: dockVisuals,
    playerBoat: playerSkiff,
    ferryBoat: ferrySkiff,
    cameraColliders,
    update,
    dispose() {
      cameraColliderMaterial.dispose();
      for (const geometry of colliderGeometries) geometry.dispose();
    }
  };
}
