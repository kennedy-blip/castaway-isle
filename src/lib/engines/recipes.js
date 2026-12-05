export const RECIPES = Object.freeze([
  { id: 'cord', name: 'Twisted cord', icon: '〰', category: 'materials', cost: { fiber: 3 }, output: { cord: 1 }, time: 4, note: 'Twist palm fiber into a strong cord.' },
  { id: 'rope', name: 'Rope', icon: '⌁', category: 'materials', cost: { fiber: 5 }, output: { rope: 1 }, time: 7, note: 'A longer, load-bearing rope.' },
  { id: 'tinder', name: 'Dry tinder bundle', icon: '✺', category: 'fire', cost: { palmLeaf: 2, fiber: 1 }, output: { tinder: 1 }, time: 3, note: 'Fine dry fibers catch a spark.' },
  { id: 'stone-axe', name: 'Stone axe', icon: '⚒', category: 'tools', cost: { stone: 2, stick: 1, cord: 1 }, output: { stoneAxe: 1 }, durability: 32, time: 9 },
  { id: 'spear', name: 'Stone-tipped spear', icon: '⤴', category: 'tools', cost: { stick: 2, stone: 1, cord: 1 }, output: { spear: 1 }, durability: 20, time: 8 },
  { id: 'knife', name: 'Flint knife', icon: '◢', category: 'tools', cost: { flint: 1, stick: 1, fiber: 1 }, output: { knife: 1 }, durability: 22, time: 7 },
  { id: 'fishing-rod', name: 'Fishing rod', icon: '⌁', category: 'tools', cost: { bamboo: 2, fiber: 2, cord: 1 }, output: { fishingRod: 1 }, durability: 16, time: 11 },
  { id: 'woven-trap', name: 'Woven fish trap', icon: '▧', category: 'tools', cost: { bamboo: 2, fiber: 4 }, output: { fishTrap: 1 }, time: 12 },
  { id: 'torch', name: 'Resin torch', icon: '♨', category: 'tools', cost: { stick: 1, palmLeaf: 2, resin: 1, cord: 1 }, output: { torch: 1 }, durability: 18, time: 8 },
  { id: 'bow-drill', name: 'Bow drill', icon: '◜', category: 'fire', cost: { stick: 2, cord: 1 }, output: { bowDrill: 1 }, time: 12 },
  { id: 'fire-kit', name: 'Flint and steel', icon: '✧', category: 'fire', cost: { flint: 1, stone: 1, fiber: 1 }, output: { fireKit: 1 }, time: 8 },
  { id: 'water-pot', name: 'Clay water pot', icon: '◒', category: 'fire', cost: { clay: 3, fiber: 1 }, output: { waterPot: 1 }, time: 14 },
  { id: 'clay-pot', name: 'Fire-hardened pot', icon: '◓', category: 'fire', cost: { clay: 4, shell: 1 }, output: { clayPot: 1 }, time: 16 },
  { id: 'tarp', name: 'Palm-leaf tarp', icon: '⌂', category: 'shelter', cost: { palmLeaf: 5, bamboo: 2, cord: 2 }, output: { tarp: 1 }, time: 18 },
  { id: 'rain-collector', name: 'Rain collector', icon: '⌄', category: 'shelter', cost: { bamboo: 2, palmLeaf: 3, cord: 1 }, output: { rainCollector: 1 }, time: 18 },
  { id: 'lean-to', name: 'Lean-to shelter', icon: '⌂', category: 'building', cost: { stick: 5, palmLeaf: 4, fiber: 2 }, output: { leanToKit: 1 }, time: 20 },
  { id: 'aframe', name: 'A-frame hut', icon: '△', category: 'building', cost: { stick: 8, palmLeaf: 6, cord: 3 }, output: { aframeKit: 1 }, time: 28 },
  { id: 'platform', name: 'Raised platform', icon: '▤', category: 'building', cost: { bamboo: 6, stick: 4, cord: 2 }, output: { platformKit: 1 }, time: 24 },
  { id: 'wall', name: 'Palm wall', icon: '▥', category: 'building', cost: { bamboo: 3, palmLeaf: 3, cord: 1 }, output: { wallKit: 1 }, time: 14 },
  { id: 'door', name: 'Hinged door', icon: '▯', category: 'building', cost: { bamboo: 3, fiber: 2, cord: 1 }, output: { doorKit: 1 }, time: 16 },
  { id: 'drying-rack', name: 'Drying rack', icon: '╫', category: 'building', cost: { stick: 4, cord: 1 }, output: { dryingRackKit: 1 }, time: 12 },
  { id: 'storage-crate', name: 'Storage crate', icon: '▣', category: 'building', cost: { bamboo: 3, fiber: 2 }, output: { storageCrateKit: 1 }, time: 14 },
  { id: 'raft-frame', name: 'Raft frame', icon: '▦', category: 'voyage', cost: { driftwood: 4, bamboo: 3, rope: 2 }, output: { raftFrameKit: 1 }, time: 32 },
  { id: 'sail', name: 'Palm-cloth sail', icon: '◿', category: 'voyage', cost: { palmLeaf: 5, bamboo: 2, rope: 1 }, output: { sailKit: 1 }, time: 20 },
  { id: 'keel', name: 'Simple keel', icon: '⌄', category: 'voyage', cost: { driftwood: 2, stone: 2, rope: 1 }, output: { keelKit: 1 }, time: 18 },
  { id: 'signal-mirror', name: 'Signal mirror', icon: '◉', category: 'signal', cost: { shell: 2, stone: 1, fiber: 1 }, output: { signalMirror: 1 }, time: 12 },
  { id: 'signal-fire', name: 'Signal fire bundle', icon: '♨', category: 'signal', cost: { stick: 3, palmLeaf: 4, resin: 1 }, output: { signalBundle: 1 }, time: 15 },
  { id: 'poultice', name: 'Herbal poultice', icon: '❋', category: 'survival', cost: { fiber: 2, palmLeaf: 2 }, output: { poultice: 1 }, time: 8 },
  { id: 'bow', name: 'Hunting bow', icon: '↝', category: 'tools', cost: { bamboo: 2, rope: 1, fiber: 2 }, output: { bow: 1 }, durability: 18, time: 15 },
  { id: 'magnifier', name: 'Lens shard', icon: '◉', category: 'fire', cost: { shell: 3, flint: 1, resin: 1 }, output: { lens: 1 }, time: 15 }
]);

export const RECIPE_CATEGORIES = [
  { id: 'all', label: 'All' }, { id: 'tools', label: 'Tools' }, { id: 'fire', label: 'Fire' },
  { id: 'shelter', label: 'Shelter' }, { id: 'building', label: 'Build' },
  { id: 'voyage', label: 'Voyage' }, { id: 'signal', label: 'Signal' }, { id: 'survival', label: 'Survival' },
  { id: 'materials', label: 'Materials' }
];
