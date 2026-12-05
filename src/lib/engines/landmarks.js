export const LANDMARKS = Object.freeze([
  { id: 'lighthouse', name: 'Lighthouse ruin', icon: '⌂', x: -188, z: -116, radius: 15, bonus: 'Map reveal', note: 'A broken beacon still overlooks the trade-wind channel.' },
  { id: 'volcano', name: 'Volcano rim', icon: '▲', x: 8, z: -5, radius: 18, bonus: '+10% stamina', note: 'Warm stone and an old lava shelf mark the island spine.' },
  { id: 'lagoon', name: 'Hidden lagoon temple', icon: '◉', x: 103, z: 51, radius: 16, bonus: 'Freshwater map reveal', note: 'A freshwater basin is tucked behind a coral arch.' },
  { id: 'reef', name: 'Shipwreck reef', icon: '⌁', x: -7, z: 261, radius: 15, bonus: 'Salvage cache', note: 'The surf line conceals a scatter of wreckage and reef pools.' },
  { id: 'cave', name: 'Sea cave', icon: '◒', x: 195, z: 74, radius: 15, bonus: 'Cave map reveal', note: 'The entrance floods and drains with the two-beat tide.' },
  { id: 'waterfall', name: 'Waterfall', icon: '⌇', x: -73, z: -103, radius: 16, bonus: 'Safe water', note: 'A freshwater fall runs down the shaded western ridge.' },
  { id: 'radio', name: 'Summit radio mast', icon: '⌁', x: 32, z: -35, radius: 15, bonus: 'Signal boost', note: 'A rusted aerial points toward the shipping lane.' },
  { id: 'satellite', name: 'Satellite-islet camp', icon: '⌂', x: -323, z: 38, radius: 19, bonus: 'Map reveal', note: 'An islet camp lies west of the main island.' }
]);

export function nearestLandmark(x, z, within = Infinity) {
  let nearest = null;
  let distance = within;
  for (const landmark of LANDMARKS) {
    const next = Math.hypot(landmark.x - x, landmark.z - z);
    if (next < distance) { nearest = landmark; distance = next; }
  }
  return nearest ? { landmark: nearest, distance } : null;
}

export function discoveredLandmarks(ids = []) {
  return LANDMARKS.filter((landmark) => ids.includes(landmark.id));
}
