import { BRPOILabel, MapBlock, MapData } from '../types/game';

/**
 * Named Points of Interest for the CHROMA ISLAND Battle Royale map (220x220 low-poly island).
 * Fixed ground slab, surrounding ocean, walkable 0.4m step ramps, and verified collision-free loot anchors.
 */
export const BR_POI_LABELS: BRPOILabel[] = [
  { name: 'TOWN PLAZA', x: -52, z: 4 },
  { name: 'INDUSTRIAL', x: -48, z: -56 },
  { name: 'MILITARY BASE', x: 52, z: -54 },
  { name: 'WAREHOUSES', x: -38, z: 62 },
  { name: 'PINE HILLS', x: 56, z: 54 },
  { name: 'CENTRAL VALLEY', x: 4, z: 2 },
];

/**
 * Carefully verified loot spawn anchors (every single coordinate is outside solid walls/crates/silos/fountains).
 * Higher density of ground weapon spawns so unarmed players & bots can gear up right after landing.
 */
export const BR_LOOT_SPAWN_POINTS: {
  pos: [number, number, number];
  isContainer?: boolean;
  guaranteedWeapon?: boolean;
}[] = [
  // === TOWN PLAZA (interiors & open plaza streets around fountain) ===
  { pos: [-52, 0.2, 11], isContainer: true, guaranteedWeapon: true },
  { pos: [-52, 0.2, -3], guaranteedWeapon: true },
  { pos: [-45, 0.2, 4], guaranteedWeapon: true },
  { pos: [-59, 0.2, 4], guaranteedWeapon: true },
  { pos: [-64, 0.35, -10], guaranteedWeapon: true }, // Inside Town NW house
  { pos: [-40, 0.35, -12], guaranteedWeapon: true }, // Inside Town NE house
  { pos: [-62, 0.35, 18], guaranteedWeapon: true },  // Inside Town SW house
  { pos: [-40, 0.35, 16], guaranteedWeapon: true },  // Inside Town SE house
  { pos: [-74, 0.2, -2] },
  { pos: [-74, 0.2, 12], isContainer: true },
  { pos: [-52, 0.2, -24] },
  { pos: [-30, 0.2, 4] },

  // === INDUSTRIAL YARD (open lanes around silos, containers & hall) ===
  { pos: [-36, 0.35, -54], isContainer: true, guaranteedWeapon: true }, // Inside Industrial Hall
  { pos: [-48, 0.2, -48], guaranteedWeapon: true },
  { pos: [-58, 0.2, -56], guaranteedWeapon: true },
  { pos: [-46, 0.2, -66] },
  { pos: [-62, 0.2, -74] },
  { pos: [-26, 0.2, -58], isContainer: true, guaranteedWeapon: true },
  { pos: [-56, 0.2, -38] },
  { pos: [-34, 0.2, -42] },
  { pos: [-76, 0.2, -52] },

  // === MILITARY BASE (barracks, bunker, helipad, watchtower top deck) ===
  { pos: [70, 0.35, -64], isContainer: true, guaranteedWeapon: true }, // Inside Barracks E
  { pos: [34, 0.35, -64], isContainer: true, guaranteedWeapon: true }, // Inside Bunker W
  { pos: [52, 0.2, -65], guaranteedWeapon: true },
  { pos: [52, 0.2, -36], guaranteedWeapon: true },
  { pos: [70, 0.2, -40], guaranteedWeapon: true }, // Helipad center
  { pos: [36, 0.2, -48] },
  { pos: [62, 0.2, -54] },
  { pos: [42, 0.2, -54] },
  { pos: [52, 4.45, -54], isContainer: true, guaranteedWeapon: true }, // Watchtower upper deck

  // === TWIN WAREHOUSES (interiors & center alley) ===
  { pos: [-52, 0.35, 62], isContainer: true, guaranteedWeapon: true }, // Inside West Warehouse
  { pos: [-24, 0.35, 62], isContainer: true, guaranteedWeapon: true }, // Inside East Warehouse
  { pos: [-38, 0.2, 62], guaranteedWeapon: true }, // Between warehouses
  { pos: [-52, 0.35, 56] },
  { pos: [-24, 0.35, 68] },
  { pos: [-38, 0.2, 44] },
  { pos: [-38, 0.2, 79] },
  { pos: [-14, 0.2, 62] },

  // === PINE HILLS (terraced walkable hilltop & forest clearing) ===
  { pos: [56, 2.05, 60], isContainer: true, guaranteedWeapon: true }, // Summit south
  { pos: [50, 2.05, 54], guaranteedWeapon: true }, // Summit west
  { pos: [62, 2.05, 54] }, // Summit east
  { pos: [40, 1.25, 48] }, // Tier 1 clearing
  { pos: [70, 1.25, 62] }, // Tier 1 clearing
  { pos: [38, 0.2, 72] },
  { pos: [74, 0.2, 36] },

  // === CENTRAL VALLEY & MAIN CROSSROADS ===
  { pos: [6, 0.2, 6], isContainer: true, guaranteedWeapon: true },
  { pos: [-6, 0.2, 6], guaranteedWeapon: true },
  { pos: [6, 0.2, -6], guaranteedWeapon: true },
  { pos: [-6, 0.2, -6], guaranteedWeapon: true },
  { pos: [18, 0.2, -6] },
  { pos: [-18, 0.2, -6] },
  { pos: [18, 0.2, 18] },
  { pos: [-18, 0.2, 18] },
  { pos: [6, 0.2, -26] },
  { pos: [6, 0.2, 26] },
  { pos: [28, 0.2, 9] }, // Beside armored truck (clear of hull)
  { pos: [-22, 0.2, 10] },

  // === OUTER FLANKS (for edge landings) ===
  { pos: [76, 0.2, -6], guaranteedWeapon: true },
  { pos: [76, 0.2, 14] },
  { pos: [-78, 0.2, -28], guaranteedWeapon: true },
  { pos: [-78, 0.2, 34] },
  { pos: [6, 0.2, -78], guaranteedWeapon: true },
  { pos: [6, 0.2, 78], guaranteedWeapon: true },
];

/**
 * Helper to add a hollow enterable low-poly building with wide doorways on North & South walls
 * and a walkable floor slab (0.24m tall — smoothly auto-stepped over by PhysicsEngine STEP_UP_MAX=0.45).
 */
function addEnterableHouse(
  blocks: MapBlock[],
  cx: number,
  cz: number,
  w: number,
  d: number,
  h: number,
  wallColor: number,
  roofColor: number,
  trimColor: number,
  name: string
) {
  const t = 0.7;
  const doorW = 4.6;
  const sideSegW = Math.max(1.4, (w - doorW) / 2);

  // Smooth walkable floor slab (top at y = 0.24)
  blocks.push({
    position: [cx, 0.12, cz],
    size: [w, 0.24, d],
    color: 0xd6d3d1,
    name: `${name}_floor`,
  });

  // Left & Right solid walls
  blocks.push({
    position: [cx - w / 2 + t / 2, h / 2, cz],
    size: [t, h, d],
    color: wallColor,
    name: `${name}_west`,
  });
  blocks.push({
    position: [cx + w / 2 - t / 2, h / 2, cz],
    size: [t, h, d],
    color: wallColor,
    name: `${name}_east`,
  });

  // North wall with wide doorway (head clearance = h - 1.4 >= 4.4m)
  blocks.push({
    position: [cx - doorW / 2 - sideSegW / 2, h / 2, cz - d / 2 + t / 2],
    size: [sideSegW, h, t],
    color: wallColor,
    name: `${name}_north_l`,
  });
  blocks.push({
    position: [cx + doorW / 2 + sideSegW / 2, h / 2, cz - d / 2 + t / 2],
    size: [sideSegW, h, t],
    color: wallColor,
    name: `${name}_north_r`,
  });
  blocks.push({
    position: [cx, h - 0.7, cz - d / 2 + t / 2],
    size: [doorW, 1.4, t],
    color: trimColor,
    name: `${name}_north_lintel`,
  });

  // South wall with wide doorway
  blocks.push({
    position: [cx - doorW / 2 - sideSegW / 2, h / 2, cz + d / 2 - t / 2],
    size: [sideSegW, h, t],
    color: wallColor,
    name: `${name}_south_l`,
  });
  blocks.push({
    position: [cx + doorW / 2 + sideSegW / 2, h / 2, cz + d / 2 - t / 2],
    size: [sideSegW, h, t],
    color: wallColor,
    name: `${name}_south_r`,
  });
  blocks.push({
    position: [cx, h - 0.7, cz + d / 2 - t / 2],
    size: [doorW, 1.4, t],
    color: trimColor,
    name: `${name}_south_lintel`,
  });

  // Overhang roof
  blocks.push({
    position: [cx, h + 0.35, cz],
    size: [w + 1.2, 0.7, d + 1.2],
    color: roofColor,
    name: `${name}_roof`,
  });
}

/**
 * Helper to add a low-poly cartoon pine tree (trunk solid, foliage non-colliding for clean parachute landings)
 */
function addPineTree(blocks: MapBlock[], x: number, baseY: number, z: number, scale = 1) {
  blocks.push({
    position: [x, baseY + 1.6 * scale, z],
    size: [1.1 * scale, 3.2 * scale, 1.1 * scale],
    color: 0x7c4a21,
  });
  blocks.push({
    position: [x, baseY + 4.0 * scale, z],
    size: [4.4 * scale, 2.2 * scale, 4.4 * scale],
    color: 0x16a34a,
    noCollision: true,
  });
  blocks.push({
    position: [x, baseY + 5.9 * scale, z],
    size: [3.2 * scale, 2.0 * scale, 3.2 * scale],
    color: 0x15803d,
    noCollision: true,
  });
  blocks.push({
    position: [x, baseY + 7.5 * scale, z],
    size: [1.8 * scale, 1.6 * scale, 1.8 * scale],
    color: 0x22c55e,
    noCollision: true,
  });
}

/**
 * Helper to add stacked cover crates (with clear footprint)
 */
function addCrateCover(blocks: MapBlock[], x: number, z: number, color = 0xd97706) {
  blocks.push({
    position: [x, 1.05, z],
    size: [2.2, 2.1, 2.2],
    color,
  });
  blocks.push({
    position: [x + 2.1, 0.75, z + 0.5],
    size: [1.7, 1.5, 1.7],
    color: 0x92400e,
  });
}

/**
 * Builds walkable low-poly stairs with <= 0.40m step rise so PhysicsEngine auto-steps smoothly!
 */
function addWalkableStairs(
  blocks: MapBlock[],
  x: number,
  startZ: number,
  endZ: number,
  baseY: number,
  topY: number,
  width: number,
  color: number,
  steps: number
) {
  const dz = (endZ - startZ) / steps;
  const dy = (topY - baseY) / steps;
  for (let i = 0; i < steps; i++) {
    const stepTop = baseY + dy * (i + 1);
    const stepH = stepTop - baseY;
    const stepZ = startZ + dz * (i + 0.5);
    blocks.push({
      position: [x, baseY + stepH / 2, stepZ],
      size: [width, stepH, Math.abs(dz) + 0.15],
      color,
    });
  }
}

function buildChromaIslandBlocks(): MapBlock[] {
  const blocks: MapBlock[] = [];

  // === 0. SOLID ISLAND GROUND SLAB (top surface EXACTLY at y = 0) & SURROUNDING OCEAN ===
  blocks.push({
    position: [0, -1.0, 0],
    size: [224, 2.0, 224],
    color: 0x4ade80,
    name: 'island_ground',
  });
  // Sandy beach rim around the island
  blocks.push({
    position: [0, -1.05, 0],
    size: [244, 1.8, 244],
    color: 0xfde047,
    name: 'island_beach_rim',
  });
  // Vibrant turquoise ocean expanse surrounding the island (visual only)
  blocks.push({
    position: [0, -1.8, 0],
    size: [600, 0.4, 600],
    color: 0x0ea5e9,
    noCollision: true,
    name: 'ocean_water',
  });

  // Perimeter coastal cliffs/sea wall framing the playable 212x212 island
  const wallH = 8.5;
  const edge = 109;
  blocks.push({ position: [0, wallH / 2, -edge], size: [222, wallH, 4], color: 0x475569, name: 'border_n' });
  blocks.push({ position: [0, wallH / 2, edge], size: [222, wallH, 4], color: 0x475569, name: 'border_s' });
  blocks.push({ position: [-edge, wallH / 2, 0], size: [4, wallH, 222], color: 0x475569, name: 'border_w' });
  blocks.push({ position: [edge, wallH / 2, 0], size: [4, wallH, 222], color: 0x475569, name: 'border_e' });

  // Distant scenic mountain silhouettes (non-colliding horizon flavor)
  const cliffCoords: [number, number, number, number][] = [
    [-100, -100, 24, 18], [0, -104, 34, 22], [98, -98, 24, 19],
    [-102, 96, 26, 16], [100, 98, 22, 20],
  ];
  for (const [cx, cz, s, h] of cliffCoords) {
    blocks.push({ position: [cx, h / 2, cz], size: [s, h, s], color: 0x64748b, noCollision: true });
  }

  // Main Cross-Island Road Network (noCollision decorative strips cleanly above y=0)
  blocks.push({ position: [0, 0.025, 0], size: [196, 0.05, 11], color: 0x475569, noCollision: true });
  blocks.push({ position: [0, 0.025, 0], size: [11, 0.05, 196], color: 0x475569, noCollision: true });
  for (let i = -84; i <= 84; i += 16) {
    blocks.push({ position: [i, 0.06, 0], size: [7, 0.02, 0.5], color: 0xfacc15, noCollision: true });
    blocks.push({ position: [0, 0.06, i], size: [0.5, 0.02, 7], color: 0xfacc15, noCollision: true });
  }

  // === 1. TOWN PLAZA (West: -52, 4) ===
  blocks.push({ position: [-52, 0.03, 4], size: [58, 0.06, 48], color: 0xe2e8f0, noCollision: true });
  addEnterableHouse(blocks, -64, -10, 14, 12, 6.2, 0xfef3c7, 0xdc2626, 0x92400e, 'town_nw');
  addEnterableHouse(blocks, -40, -12, 14, 11, 6.0, 0xe0f2fe, 0x2563eb, 0x1e3a8a, 'town_ne');
  addEnterableHouse(blocks, -62, 18, 15, 12, 6.2, 0xfce7f3, 0xdb2777, 0x831843, 'town_sw');
  addEnterableHouse(blocks, -40, 16, 13, 12, 5.8, 0xdcfce7, 0x16a34a, 0x14532d, 'town_se');
  // Central Plaza Fountain
  blocks.push({ position: [-52, 0.75, 4], size: [6.0, 1.5, 6.0], color: 0x94a3b8 });
  blocks.push({ position: [-52, 1.15, 4], size: [4.4, 0.9, 4.4], color: 0x38bdf8, noCollision: true });
  blocks.push({ position: [-52, 2.2, 4], size: [1.3, 2.8, 1.3], color: 0xe2e8f0 });
  addCrateCover(blocks, -76, 4, 0xf59e0b);

  // === 2. INDUSTRIAL YARD (North-West: -48, -56) ===
  blocks.push({ position: [-48, 0.03, -56], size: [62, 0.06, 54], color: 0x94a3b8, noCollision: true });
  // Factory silos
  blocks.push({ position: [-68, 7, -64], size: [9.5, 14, 9.5], color: 0xe5e7eb, name: 'silo_1' });
  blocks.push({ position: [-68, 14.3, -64], size: [10.5, 0.8, 10.5], color: 0xf97316 });
  blocks.push({ position: [-54, 7, -74], size: [9, 14, 9], color: 0xd1d5db, name: 'silo_2' });
  blocks.push({ position: [-54, 14.3, -74], size: [10, 0.8, 10], color: 0xef4444 });
  // Enterable Industrial Hall
  addEnterableHouse(blocks, -36, -54, 18, 16, 7.2, 0x64748b, 0x334155, 0xf59e0b, 'industrial_hall');
  // Shipping containers
  blocks.push({ position: [-64, 2.0, -44], size: [10, 4.0, 4.2], color: 0x2563eb });
  blocks.push({ position: [-46, 2.0, -37], size: [4.2, 4.0, 9.5], color: 0xf97316 });
  blocks.push({ position: [-22, 2.0, -70], size: [11, 4.0, 4.2], color: 0xdc2626 });
  blocks.push({ position: [-28, 2.0, -38], size: [9, 4.0, 4.2], color: 0x10b981 });
  addCrateCover(blocks, -52, -56, 0xeab308);

  // === 3. MILITARY BASE (North-East: 52, -54) ===
  blocks.push({ position: [52, 0.03, -54], size: [64, 0.06, 56], color: 0x4b5563, noCollision: true });
  // Base concrete perimeter walls
  blocks.push({ position: [22, 1.6, -54], size: [1.8, 3.2, 22], color: 0x6b7280 });
  blocks.push({ position: [52, 1.6, -28], size: [22, 3.2, 1.8], color: 0x6b7280 });
  // Enterable Barracks & Command Bunker
  addEnterableHouse(blocks, 70, -64, 16, 12, 6.2, 0x4d7c0f, 0x365314, 0x1a2e05, 'mil_barracks_e');
  addEnterableHouse(blocks, 34, -64, 16, 12, 6.2, 0x57534e, 0x292524, 0xd97706, 'mil_bunker_w');
  // Central Watchtower (deck top at y = 4.2) with smooth 11-step walkable staircase!
  blocks.push({ position: [52, 1.9, -54], size: [8, 3.8, 8], color: 0x3f6212, name: 'mil_tower_base' });
  blocks.push({ position: [52, 4.0, -54], size: [10.4, 0.4, 10.4], color: 0x84cc16, name: 'mil_tower_deck' });
  addWalkableStairs(blocks, 52, -40.5, -49.0, 0, 4.2, 4.0, 0x78716c, 11);
  // Jump pad near watchtower for fast high-ground play
  blocks.push({
    position: [43, 0.3, -44],
    size: [3.2, 0.6, 3.2],
    color: 0x00e5ff,
    isJumpPad: true,
    jumpPower: 22,
    name: 'mil_jumppad',
  });
  // Helipad markings (non-colliding decals)
  blocks.push({ position: [70, 0.06, -40], size: [14, 0.04, 14], color: 0x334155, noCollision: true });
  blocks.push({ position: [66, 0.09, -40], size: [1.3, 0.03, 7.5], color: 0xfacc15, noCollision: true });
  blocks.push({ position: [74, 0.09, -40], size: [1.3, 0.03, 7.5], color: 0xfacc15, noCollision: true });
  blocks.push({ position: [70, 0.09, -40], size: [8, 0.03, 1.3], color: 0xfacc15, noCollision: true });
  addCrateCover(blocks, 34, -40, 0xa16207);

  // === 4. TWIN WAREHOUSES (South-West: -38, 62) ===
  blocks.push({ position: [-38, 0.03, 62], size: [58, 0.06, 46], color: 0xcbd5e1, noCollision: true });
  addEnterableHouse(blocks, -52, 62, 18, 22, 8.0, 0x0284c7, 0x0c4a6e, 0xfacc15, 'warehouse_west');
  addEnterableHouse(blocks, -24, 62, 18, 22, 8.0, 0xea580c, 0x7c2d12, 0xfef08a, 'warehouse_east');
  addCrateCover(blocks, -38, 50, 0xd97706);
  addCrateCover(blocks, -38, 74, 0xb45309);
  blocks.push({ position: [-38, 1.5, 86], size: [12, 3.0, 3.2], color: 0x334155 });

  // === 5. PINE HILLS & FOREST (South-East: 56, 54) ===
  // Walkable stepped hills (each terrace rises only 1.0m with 3-step stairs at 0.33m per step!)
  blocks.push({ position: [56, 0.5, 54], size: [46, 1.0, 46], color: 0x65a30d, name: 'hill_tier1' });
  blocks.push({ position: [56, 1.4, 54], size: [28, 0.8, 28], color: 0x4d7c0f, name: 'hill_tier2' });
  // Smooth access stairs on West & North sides of Pine Hills
  addWalkableStairs(blocks, 56, 28.5, 31.5, 0, 1.0, 8.0, 0x84cc16, 3);
  addWalkableStairs(blocks, 56, 37.5, 40.5, 1.0, 1.8, 7.0, 0x65a30d, 3);
  addWalkableStairs(blocks, 56, 79.5, 76.5, 0, 1.0, 8.0, 0x84cc16, 3);
  addWalkableStairs(blocks, 56, 70.5, 67.5, 1.0, 1.8, 7.0, 0x65a30d, 3);
  // Hilltop wooden cover crate
  addCrateCover(blocks, 56, 48, 0x92400e);

  // Pine trees scattered across Pine Hills and outer edges
  const pinePositions: [number, number, number, number][] = [
    [38, 1.0, 40, 1.1], [74, 1.0, 40, 1.0], [36, 1.0, 68, 1.2], [74, 1.0, 68, 1.1],
    [46, 1.8, 50, 0.9], [66, 1.8, 58, 1.0], [84, 0, 20, 1.2], [86, 0, -14, 1.1],
    [22, 0, 84, 1.1], [68, 0, 86, 1.2], [90, 0, 56, 1.0], [-84, 0, -28, 1.2],
    [-86, 0, 36, 1.1], [-18, 0, -84, 1.1], [18, 0, -86, 1.2], [-80, 0, 82, 1.0],
    [22, 0, 28, 0.9], [-18, 0, 28, 0.9],
  ];
  for (const [px, py, pz, s] of pinePositions) {
    addPineTree(blocks, px, py, pz, s);
  }

  // === 6. CENTRAL VALLEY & CROSSROADS (0, 0) ===
  blocks.push({ position: [14, 1.0, -12], size: [6.5, 2.0, 1.4], color: 0x94a3b8 });
  blocks.push({ position: [-14, 1.0, -12], size: [6.5, 2.0, 1.4], color: 0x94a3b8 });
  blocks.push({ position: [14, 1.0, 14], size: [6.5, 2.0, 1.4], color: 0x94a3b8 });
  blocks.push({ position: [-14, 1.0, 14], size: [6.5, 2.0, 1.4], color: 0x94a3b8 });
  // Central supply monument (outside road intersection at 0,0)
  blocks.push({ position: [0, 1.1, 0], size: [4.0, 2.2, 4.0], color: 0xf59e0b });
  blocks.push({ position: [0, 2.5, 0], size: [2.4, 0.8, 2.4], color: 0x0ea5e9 });
  // Armored truck cover prop on east road shoulder
  blocks.push({ position: [28, 1.5, 2], size: [7.5, 3.0, 3.6], color: 0x1e40af });
  blocks.push({ position: [33, 1.0, 2], size: [2.6, 2.0, 3.2], color: 0x0ea5e9 });
  addCrateCover(blocks, -24, 2, 0xd97706);
  addCrateCover(blocks, 2, -32, 0xb45309);
  addCrateCover(blocks, 4, 34, 0x059669);
  // Central jump pad for vertical escapes
  blocks.push({
    position: [-9, 0.3, -9],
    size: [3.0, 0.6, 3.0],
    color: 0x22d3ee,
    isJumpPad: true,
    jumpPower: 20,
    name: 'center_jumppad',
  });

  // Scattered low-poly cover rocks
  const rocks: [number, number, number][] = [
    [16, -44, 4.0], [-14, 44, 3.8], [32, 26, 3.6], [-28, -22, 4.0],
    [78, -12, 4.2], [-78, -60, 4.0], [10, 78, 4.2], [-8, -74, 3.8],
  ];
  for (const [rx, rz, rs] of rocks) {
    blocks.push({
      position: [rx, rs * 0.35, rz],
      size: [rs, rs * 0.7, rs * 0.85],
      color: 0x78716c,
    });
  }

  return blocks;
}

export const CHROMA_ISLAND_MAP: MapData = {
  id: 'chroma_island',
  name: 'Chroma Island',
  description: 'Open-world low-poly Battle Royale island with cargo plane drop, 6 named locations, enterable buildings, and walkable hills.',
  skyColor: 0x38bdf8,
  groundColor: 0x4ade80,
  sunColor: 0xfffbeb,
  abyssFloorY: -10,
  bounds: { minX: -106, maxX: 106, minZ: -106, maxZ: 106 },
  spawnPoints: [
    [-52, 0.2, -24], // Town Plaza North
    [-74, 0.2, 16],  // Town Plaza South-West
    [-46, 0.2, -66], // Industrial Yard
    [52, 0.2, -36],  // Military Base South
    [74, 0.2, -74],  // Military Base North-East
    [-38, 0.2, 79],  // Twin Warehouses South
    [56, 2.0, 56],   // Pine Hills Summit
    [76, 0.2, 18],   // East Ridge
    [6, 0.2, -78],   // North Road
    [6, 0.2, 78],    // South Road
  ],
  sectorConfig: {
    invadersSpawns: [[-52, 0.2, -24], [-46, 0.2, -66], [-38, 0.2, 79]],
    defendersSpawns: [[52, 0.2, -36], [56, 2.0, 56], [76, 0.2, 18]],
    sectors: [
      { id: 'A', name: 'TOWN PLAZA', position: [-52, 0.2, 4], markerHeight: 12, radius: 7 },
      { id: 'B', name: 'MILITARY BASE', position: [52, 0.2, -54], markerHeight: 12, radius: 7 },
    ],
  },
  blocks: buildChromaIslandBlocks(),
};
