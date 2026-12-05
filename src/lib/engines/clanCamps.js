import * as THREE from 'three';
import { ISLAND_CLANS } from './settlers.js';

export function createClanCamps(scene, heightAt) {
  return ISLAND_CLANS.map((clan, index) => {
    const group = new THREE.Group();
    group.name = `${clan.name} camp marker · ${clan.homeName}`;
    group.position.set(clan.home.x, heightAt(clan.home.x, clan.home.z) + 0.025, clan.home.z);

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.055, 2.15, 7),
      new THREE.MeshStandardMaterial({ color: '#604936', roughness: 0.9 })
    );
    pole.name = 'weathered clan banner pole';
    pole.position.y = 1.075;
    pole.castShadow = true;
    group.add(pole);

    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(0.82, 0.52, 1, 1),
      new THREE.MeshStandardMaterial({ color: clan.color, roughness: 0.78, side: THREE.DoubleSide })
    );
    banner.name = `${clan.name} cloth mark`;
    banner.position.set(0.43, 1.72, 0.025);
    banner.castShadow = true;
    group.add(banner);

    const emblem = new THREE.Mesh(
      new THREE.CircleGeometry(0.095, 12),
      new THREE.MeshBasicMaterial({ color: clan.accent, side: THREE.DoubleSide })
    );
    emblem.name = `${clan.name} banner emblem`;
    emblem.position.set(0.43, 1.72, 0.04);
    group.add(emblem);

    const stoneGeometry = new THREE.DodecahedronGeometry(0.16, 0);
    const stoneMaterial = new THREE.MeshStandardMaterial({ color: '#59605a', roughness: 0.96 });
    for (let stone = 0; stone < 5; stone += 1) {
      const rock = new THREE.Mesh(stoneGeometry, stoneMaterial);
      const angle = stone / 5 * Math.PI * 2 + index;
      rock.position.set(Math.cos(angle) * 0.62, 0.11, Math.sin(angle) * 0.62);
      rock.scale.set(1.2, 0.68, 0.9);
      rock.rotation.set(angle * 0.25, angle, 0.14);
      rock.receiveShadow = true;
      group.add(rock);
    }
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.66, 0.025, 5, 24),
      new THREE.MeshStandardMaterial({ color: clan.accent, roughness: 0.84 })
    );
    ring.name = `${clan.name} hearth ring`;
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.035;
    group.add(ring);

    scene.add(group);
    return { group, banner, phase: index * 1.9 };
  });
}

export function updateClanCamps(camps, elapsed, wind = 1) {
  for (const camp of camps) {
    camp.banner.rotation.z = Math.sin(elapsed * 1.65 + camp.phase) * 0.055 * Math.min(1.8, Math.max(0.35, wind));
  }
}
