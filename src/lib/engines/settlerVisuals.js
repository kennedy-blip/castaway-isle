import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { createHumanAnimator } from './humanAnimation.js';
import { getClan, ISLAND_CLANS } from './settlers.js';

const HIDDEN_GEAR = new Set(['1H_Axe_Offhand', 'Barbarian_Round_Shield', '1H_Axe', '2H_Axe', 'Mug']);

function tintMaterial(source, tint, cache) {
  if (!tint || !source?.color) return source;
  const key = `${source.uuid}:${tint}`;
  if (!cache.has(key)) {
    const material = source.clone();
    // Three copies userData but not shader hooks when cloning materials. Clear the
    // installer guards so the caller can attach fresh CSM and stylized hooks.
    material.userData ||= {};
    delete material.userData.castawayCsmShadows;
    delete material.userData.castawayStylizedShading;
    delete material.userData.castawayHighlightUniform;
    material.color.multiply(new THREE.Color(tint));
    cache.set(key, material);
  }
  return cache.get(key);
}

function tintMesh(object, tint, cache) {
  if (Array.isArray(object.material)) object.material = object.material.map((material) => tintMaterial(material, tint, cache));
  else object.material = tintMaterial(object.material, tint, cache);
}

function createElderDetails(rig, clan) {
  const head = rig.getObjectByName('head');
  if (head) {
    const beardMaterial = new THREE.MeshStandardMaterial({ color: '#bdb9a8', roughness: 0.92 });
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.36, 7), beardMaterial);
    beard.name = 'silver elder beard';
    beard.rotation.z = Math.PI;
    beard.position.set(0, -0.17, 0.105);
    beard.castShadow = true;
    beard.receiveShadow = true;
    head.add(beard);

    const moustache = new THREE.Mesh(new THREE.SphereGeometry(0.064, 8, 6), beardMaterial);
    moustache.name = 'silver elder moustache';
    moustache.scale.set(1.5, 0.5, 0.75);
    moustache.position.set(0, -0.055, 0.145);
    head.add(moustache);
  }

  const handSlot = rig.getObjectByName('handslot.r');
  if (handSlot) {
    const staff = new THREE.Group();
    staff.name = `${clan.id} elder walking staff`;
    staff.position.set(0, -0.04, 0.02);
    staff.rotation.z = -0.08;
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.055, 1.85, 7),
      new THREE.MeshStandardMaterial({ color: '#684a36', roughness: 0.88 })
    );
    shaft.name = 'carved walking staff';
    shaft.position.y = -0.45;
    shaft.castShadow = true;
    staff.add(shaft);

    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 8, 6),
      new THREE.MeshStandardMaterial({ color: clan.accent, metalness: 0.32, roughness: 0.48 })
    );
    cap.name = 'clan staff finial';
    cap.position.y = 0.47;
    staff.add(cap);
    handSlot.add(staff);
  }
}

function createActivityBadgeTexture(clan, activity) {
  if (typeof document === 'undefined' || !activity) return null;
  const canvas = document.createElement('canvas');
  canvas.width = 280;
  canvas.height = 72;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.fillStyle = 'rgba(7, 23, 25, 0.84)';
  context.fillRect(2, 2, 276, 68);
  context.strokeStyle = clan.color;
  context.lineWidth = 4;
  context.strokeRect(3, 3, 274, 66);
  context.fillStyle = clan.accent;
  context.font = '600 24px system-ui, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(activity.toUpperCase(), 140, 36, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createClanBadgeTexture(clan) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.clearRect(0, 0, 128, 128);
  context.beginPath();
  context.arc(64, 64, 57, 0, Math.PI * 2);
  context.fillStyle = '#071719';
  context.fill();
  context.lineWidth = 8;
  context.strokeStyle = clan.color;
  context.stroke();
  context.beginPath();
  context.arc(64, 64, 44, 0, Math.PI * 2);
  context.lineWidth = 2;
  context.strokeStyle = `${clan.accent}aa`;
  context.stroke();
  context.fillStyle = clan.accent;
  context.font = 'bold 62px Georgia, serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(clan.badge, 64, 67);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function configureSettlerRig(rig, settler, clan) {
  const materials = new Map();
  rig.traverse((object) => {
    if (!object.isMesh) return;
    if (HIDDEN_GEAR.has(object.name)) object.visible = false;
    if (object.name === 'Barbarian_Hat') object.visible = settler.wearsHat;
    if (object.name === 'Barbarian_Cape') object.visible = settler.wearsCape;
    object.castShadow = true;
    object.receiveShadow = true;
    if (object.isSkinnedMesh) object.frustumCulled = false;

    if (object.name === 'Barbarian_Body') tintMesh(object, settler.bodyTint, materials);
    else if (object.name === 'Barbarian_LegLeft' || object.name === 'Barbarian_LegRight') tintMesh(object, settler.legTint, materials);
    else if (object.name === 'Barbarian_Cape') tintMesh(object, settler.capeTint || clan.color, materials);
    else if (object.name === 'Barbarian_Hat') tintMesh(object, settler.hatTint || clan.accent, materials);
  });
  if (settler.elder) createElderDetails(rig, clan);
}

export function preparePlayerHumanRig(rig) {
  rig.traverse((object) => {
    if (!object.isMesh) return;
    if (HIDDEN_GEAR.has(object.name) || object.name === 'Barbarian_Hat' || object.name === 'Barbarian_Cape') object.visible = false;
    object.castShadow = true;
    object.receiveShadow = true;
    if (object.isSkinnedMesh) object.frustumCulled = false;
  });
}

export function createSettlerActors(scene, prototypeRig, clips, settlers) {
  const badgeTextures = new Map(ISLAND_CLANS.map((clan) => [clan.id, createClanBadgeTexture(clan)]));
  return settlers.map((settler) => {
    const clan = getClan(settler.clanId);
    const actor = new THREE.Group();
    actor.name = `settler ${settler.name} · ${clan.name}`;
    actor.position.set(settler.x, settler.y, settler.z);
    actor.rotation.y = Math.PI - settler.heading;
    actor.visible = false;

    const rig = cloneSkeleton(prototypeRig);
    configureSettlerRig(rig, settler, clan);
    actor.add(rig);
    const animator = createHumanAnimator(rig, clips);
    animator.transition({ clip: 'Idle', timeScale: 1, loop: true });

    const texture = badgeTextures.get(clan.id);
    let badge = null;
    if (texture) {
      badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
      badge.name = `${clan.name} floating mark`;
      badge.scale.set(0.34, 0.34, 1);
      badge.position.set(0, 2.12, 0);
      badge.visible = false;
      actor.add(badge);
    }
    const activityTexture = createActivityBadgeTexture(clan, settler.worksite?.activity);
    let activityMarker = null;
    if (activityTexture) {
      activityMarker = new THREE.Sprite(new THREE.SpriteMaterial({ map: activityTexture, transparent: true, depthWrite: false }));
      activityMarker.name = `${settler.name} work activity`;
      activityMarker.scale.set(1.05, 0.27, 1);
      activityMarker.position.set(0, 2.52, 0);
      activityMarker.visible = false;
      actor.add(activityMarker);
    }

    scene.add(actor);
    return { state: settler, group: actor, rig, animator, badge, activityMarker, shadowEnabled: true };
  });
}

export function setSettlerShadow(actor, enabled) {
  if (actor.shadowEnabled === enabled) return;
  actor.shadowEnabled = enabled;
  actor.rig.traverse((object) => { if (object.isMesh) object.castShadow = enabled; });
}
