import * as THREE from 'three';

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

function addMesh(parent, name, geometry, material, position, scale = [1, 1, 1], rotation = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  mesh.rotation.set(...rotation);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addRod(parent, name, start, end, radius, material) {
  const from = new THREE.Vector3(...start);
  const to = new THREE.Vector3(...end);
  const direction = to.clone().sub(from);
  const length = direction.length();
  const mesh = addMesh(parent, name,
    new THREE.CylinderGeometry(radius * 0.78, radius, length, 7), material,
    from.clone().add(to).multiplyScalar(0.5).toArray());
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return mesh;
}

function makeMaterials(cat) {
  const shades = cat
    ? { coat: '#66717d', shade: '#3d4653', light: '#bdc4bc', muzzle: '#ddd7c4', nose: '#c78691', eye: '#c1a84d', innerEar: '#c9828a', collar: '#b68144', tag: '#ead49a' }
    : { coat: '#b87948', shade: '#74472f', light: '#e6c99b', muzzle: '#f0dec0', nose: '#342b27', eye: '#ad7740', innerEar: '#9d6458', collar: '#398a80', tag: '#f0d28c' };
  return Object.fromEntries(Object.entries(shades).map(([key, color]) => [key,
    new THREE.MeshStandardMaterial({ color, roughness: key === 'eye' || key === 'nose' ? 0.48 : 0.82, metalness: key === 'tag' ? 0.08 : 0 })
  ]));
}

function addEye(head, materials, x, cat) {
  addMesh(head, 'soft eye socket', new THREE.SphereGeometry(0.066, 12, 9), materials.shade,
    [x, 0.04, 0.239], [0.78, 1, 0.65]);
  addMesh(head, 'warm iris', new THREE.SphereGeometry(0.043, 12, 9), materials.eye,
    [x, 0.04, 0.267], [0.86, 1, 0.72]);
  addMesh(head, 'round pupil', new THREE.SphereGeometry(0.024, 10, 8), materials.shade,
    [x, 0.04, 0.289], [0.85, 1, 0.7]);
  addMesh(head, 'eye catchlight', new THREE.SphereGeometry(0.011, 8, 6), materials.light,
    [x - 0.009, 0.055, 0.303], [1, 1, 0.75]);
  if (cat) {
    addMesh(head, 'cat cheek', new THREE.SphereGeometry(0.1, 11, 8), materials.muzzle,
      [x * 0.72, -0.105, 0.235], [1.1, 0.7, 0.78]);
  }
}

function addLeg(body, name, x, z, materials, cat) {
  const pivot = new THREE.Group();
  pivot.name = name;
  pivot.position.set(x, 0.39, z);
  body.add(pivot);
  addMesh(pivot, `${name} lower leg`, new THREE.CapsuleGeometry(cat ? 0.065 : 0.076, 0.25, 4, 8), materials.coat,
    [0, -0.17, 0], [1, 1, 0.92]);
  addMesh(pivot, `${name} paw`, new THREE.SphereGeometry(cat ? 0.092 : 0.105, 12, 8), materials.light,
    [0, -0.30, 0.045], [1.08, 0.72, 1.3]);
  for (const toe of [-1, 0, 1]) {
    if (Math.abs(toe) === 1) {
      addMesh(pivot, `${name} toe`, new THREE.SphereGeometry(0.025, 8, 6), materials.muzzle,
        [toe * 0.035, -0.307, 0.11], [1, 0.75, 0.82]);
    }
  }
  return pivot;
}

function addTail(body, materials, cat) {
  const tail = new THREE.Group();
  tail.name = 'animated companion tail';
  tail.position.set(0, 0.5, -0.43);
  body.add(tail);
  if (cat) {
    addRod(tail, 'tail base', [0, 0, 0], [0, 0.19, -0.12], 0.066, materials.coat);
    addRod(tail, 'tail curl', [0, 0.19, -0.12], [0, 0.36, -0.27], 0.058, materials.coat);
    addRod(tail, 'tail tip', [0, 0.36, -0.27], [0, 0.34, -0.42], 0.052, materials.light);
    addMesh(tail, 'tail tip pom', new THREE.SphereGeometry(0.055, 9, 7), materials.light,
      [0, 0.34, -0.43]);
  } else {
    addMesh(tail, 'plumed tail', new THREE.CapsuleGeometry(0.075, 0.32, 5, 9), materials.coat,
      [0, 0.1, -0.17], [1, 1, 0.9], [-0.78, 0, 0]);
    addMesh(tail, 'cream tail tip', new THREE.SphereGeometry(0.08, 10, 8), materials.light,
      [0, 0.23, -0.31], [0.9, 0.9, 1.1]);
  }
  return tail;
}

/** Create the game's own polished, articulated companion meshes (no external pet rig required). */
export function createProceduralCompanion(species = 'dog') {
  const cat = species === 'cat';
  const group = new THREE.Group();
  group.name = `${cat ? 'cat' : 'dog'} companion · articulated island companion`;
  group.userData.proceduralCompanion = true;
  group.userData.species = cat ? 'cat' : 'dog';
  const materials = makeMaterials(cat);
  const body = new THREE.Group();
  body.name = 'animated body and gait rig';
  group.add(body);

  addMesh(body, 'rounded torso', new THREE.SphereGeometry(0.5, 18, 14), materials.coat,
    [0, 0.53, -0.015], cat ? [0.29, 0.28, 0.48] : [0.34, 0.32, 0.52]);
  addMesh(body, 'shoulder and chest blaze', new THREE.SphereGeometry(0.31, 16, 12), materials.light,
    [0, 0.45, 0.28], cat ? [0.22, 0.22, 0.25] : [0.25, 0.25, 0.28]);
  addMesh(body, 'soft belly', new THREE.SphereGeometry(0.29, 14, 10), materials.muzzle,
    [0, 0.35, -0.02], [0.22, 0.11, 0.35]);

  const head = new THREE.Group();
  head.name = 'animated head and ears';
  head.position.set(0, 0.73, 0.34);
  body.add(head);
  addMesh(head, 'rounded head', new THREE.SphereGeometry(cat ? 0.28 : 0.3, 18, 14), materials.coat,
    [0, 0.035, 0.055], cat ? [0.94, 0.88, 0.9] : [1, 0.91, 0.96]);
  addMesh(head, 'soft muzzle', new THREE.SphereGeometry(cat ? 0.14 : 0.17, 14, 10), materials.muzzle,
    [0, -0.095, 0.27], cat ? [0.98, 0.68, 0.82] : [1.12, 0.73, 1.02]);
  addMesh(head, 'nose', new THREE.SphereGeometry(cat ? 0.045 : 0.052, 11, 8), materials.nose,
    [0, -0.045, cat ? 0.39 : 0.435], [1, 0.82, 0.82]);
  addMesh(head, 'chin', new THREE.SphereGeometry(0.095, 11, 8), materials.light,
    [0, -0.19, 0.22], [1, 0.5, 0.75]);
  for (const side of [-1, 1]) addEye(head, materials, side * (cat ? 0.15 : 0.16), cat);

  const ears = [];
  for (const side of [-1, 1]) {
    const ear = new THREE.Group();
    ear.name = cat ? 'upright cat ear' : 'soft folded dog ear';
    ear.position.set(side * (cat ? 0.19 : 0.225), 0.18, -0.015);
    ear.rotation.z = side * (cat ? -0.12 : -0.3);
    head.add(ear);
    if (cat) {
      addMesh(ear, 'pointed outer ear', new THREE.ConeGeometry(0.14, 0.34, 5), materials.coat,
        [0, 0.13, 0], [1, 1, 0.62]);
      addMesh(ear, 'pink inner ear', new THREE.ConeGeometry(0.082, 0.23, 5), materials.innerEar,
        [0, 0.15, 0.058], [1, 1, 0.42]);
    } else {
      addMesh(ear, 'velvety hanging ear', new THREE.SphereGeometry(0.14, 13, 10), materials.shade,
        [side * 0.025, -0.06, -0.025], [0.78, 1.3, 0.74], [0, 0, side * 0.16]);
      addMesh(ear, 'ear inner', new THREE.SphereGeometry(0.065, 10, 8), materials.innerEar,
        [side * 0.027, -0.065, 0.032], [0.78, 1.1, 0.35]);
    }
    ears.push(ear);
  }

  if (cat) {
    const whiskerMaterial = materials.light;
    for (const side of [-1, 1]) for (let line = 0; line < 2; line += 1) {
      const y = -0.12 - line * 0.045;
      addRod(head, 'fine whisker', [side * 0.075, y, 0.315], [side * 0.32, y + (line ? -0.035 : 0.04), 0.285], 0.007, whiskerMaterial);
    }
    for (const side of [-1, 1]) {
      for (let stripe = 0; stripe < 2; stripe += 1) {
        addMesh(body, 'subtle tabby flank mark', new THREE.SphereGeometry(0.065, 9, 7), materials.shade,
          [side * 0.26, 0.63, -0.13 - stripe * 0.16], [0.34, 1.15, 0.72], [0, 0, side * 0.48]);
      }
    }
  } else {
    addMesh(head, 'forehead blaze', new THREE.SphereGeometry(0.09, 10, 8), materials.light,
      [0, 0.105, 0.247], [0.56, 0.7, 0.38]);
    addMesh(body, 'back saddle marking', new THREE.SphereGeometry(0.3, 12, 9), materials.shade,
      [0, 0.66, -0.12], [0.82, 0.18, 0.82]);
  }

  addMesh(body, 'companion collar', new THREE.TorusGeometry(0.2, 0.026, 7, 24), materials.collar,
    [0, 0.57, 0.24]);
  addMesh(body, 'small collar tag', new THREE.SphereGeometry(0.055, 10, 8), materials.tag,
    [0, 0.43, 0.43], [0.82, 1.15, 0.5]);

  const legs = [];
  for (const [name, x, z] of [
    ['front-left', -0.21, 0.27], ['front-right', 0.21, 0.27],
    ['rear-left', -0.22, -0.3], ['rear-right', 0.22, -0.3]
  ]) legs.push(addLeg(body, `${name} leg rig`, x, z, materials, cat));

  const tail = addTail(body, materials, cat);
  group.userData.animationParts = { body, head, tail, legs, ears, cat };
  return group;
}

/** Smooth four-beat gait, breathing, ear sway, and a species-specific tail motion. */
export function updateProceduralCompanion(visual, { speed = 0, elapsed = 0, dt = 1 / 60 } = {}) {
  const parts = visual?.userData?.animationParts;
  if (!parts) return;
  const movement = Math.max(0, Number(speed) || 0);
  const time = Number(elapsed) || 0;
  const step = clamp(Number(dt) || 0, 0, 0.1);
  const stride = clamp(movement / (parts.cat ? 3.9 : 4.4), 0, 1);
  const gaitRate = parts.cat ? 7.2 : 8.4;
  const phase = time * (gaitRate + movement * 0.8);
  const breath = Math.sin(time * 2.25) * 0.009;
  parts.body.position.y = breath + Math.abs(Math.sin(phase * 2)) * stride * 0.025;
  parts.body.rotation.x = clamp(-movement * 0.012, -0.055, 0);
  parts.head.rotation.x = Math.sin(time * 1.7) * 0.018 - stride * 0.025;
  parts.head.rotation.y = Math.sin(time * 0.8) * (parts.cat ? 0.055 : 0.035);
  const legSwing = stride * (parts.cat ? 0.38 : 0.43);
  for (let index = 0; index < parts.legs.length; index += 1) {
    const diagonal = index === 0 || index === 3 ? 0 : Math.PI;
    parts.legs[index].rotation.x = Math.sin(phase + diagonal) * legSwing;
  }
  const tailWag = Math.sin(time * (parts.cat ? 2.4 : 9.2)) * (parts.cat ? 0.18 : 0.38);
  parts.tail.rotation.y = tailWag;
  parts.tail.rotation.x = parts.cat
    ? -0.05 + Math.sin(time * 1.9) * 0.07
    : -0.06 + Math.sin(phase) * stride * 0.08;
  parts.ears.forEach((ear, index) => {
    const side = index === 0 ? -1 : 1;
    ear.rotation.z += (side * (parts.cat ? -0.12 : -0.3) - ear.rotation.z) * (1 - Math.exp(-step * 7));
    if (!parts.cat) ear.rotation.x = Math.sin(phase + index * Math.PI) * stride * 0.055;
  });
}
