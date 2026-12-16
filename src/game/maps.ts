import { MapBlock, MapData } from '../types/game';

/**
 * Helper to build the vibrant low-poly Coastal Towers map (inspired by Coastal Towers v4)
 * Optimized block count for smooth 60 FPS on desktop & mid/low-tier Android devices.
 */
function buildCoastalTowersBlocks(): MapBlock[] {
  const blocks: MapBlock[] = [];
  const HALF_X = 48;
  const BACK_Z = 76;
  const FRONT_Z = -18;

  // Ground sand & coastal beach strips
  blocks.push({
    position: [0, -0.5, (BACK_Z + FRONT_Z) * 0.5],
    size: [HALF_X * 2 + 4, 1.0, BACK_Z - FRONT_Z + 8],
    color: 0xf3d59b,
    name: 'Beach Sand',
  });
  blocks.push({
    position: [0, 0.02, -14.5],
    size: [HALF_X * 2, 0.04, 6.5],
    color: 0xd6b06b,
    name: 'Wet Sand',
    noCollision: true,
  });

  // Ocean water & shoreline foam
  blocks.push({
    position: [0, -0.45, -48],
    size: [140, 0.3, 60],
    color: 0x0ea5e9,
    name: 'Sea Water',
    noCollision: true,
    opacity: 0.85,
  });
  blocks.push({
    position: [0, 0.03, -17.8],
    size: [HALF_X * 2, 0.04, 1.6],
    color: 0xf0f9ff,
    name: 'Wave Foam',
    noCollision: true,
    opacity: 0.65,
  });

  // Outer blue boundary walls with white trim
  const BW_H = 11;
  const BW_T = 1.6;
  const spanZ = BACK_Z - FRONT_Z;
  const midZ = (BACK_Z + FRONT_Z) * 0.5;
  blocks.push(
    { position: [0, BW_H * 0.5, BACK_Z + BW_T * 0.5], size: [HALF_X * 2 + BW_T * 2, BW_H, BW_T], color: 0x2563eb, name: 'South Wall' },
    { position: [0, BW_H + 0.2, BACK_Z + BW_T * 0.5], size: [HALF_X * 2 + BW_T * 2.2, 0.4, BW_T + 0.2], color: 0xf8fafc, noCollision: true },
    { position: [-HALF_X - BW_T * 0.5, BW_H * 0.5, midZ], size: [BW_T, BW_H, spanZ], color: 0x2563eb, name: 'West Wall' },
    { position: [-HALF_X - BW_T * 0.5, BW_H + 0.2, midZ], size: [BW_T + 0.2, 0.4, spanZ], color: 0xf8fafc, noCollision: true },
    { position: [HALF_X + BW_T * 0.5, BW_H * 0.5, midZ], size: [BW_T, BW_H, spanZ], color: 0x2563eb, name: 'East Wall' },
    { position: [HALF_X + BW_T * 0.5, BW_H + 0.2, midZ], size: [BW_T + 0.2, 0.4, spanZ], color: 0xf8fafc, noCollision: true }
  );

  // Highway at the back (Defenders Base)
  blocks.push(
    { position: [0, 0.05, 64], size: [HALF_X * 2, 0.1, 9.5], color: 0x334155, name: 'Highway Asphalt', noCollision: true },
    { position: [0, 0.11, 64], size: [HALF_X * 1.8, 0.02, 0.35], color: 0xfacc15, name: 'Highway Centerline', noCollision: true },
    { position: [0, 0.09, 58.6], size: [HALF_X * 2, 0.18, 1.4], color: 0xcbd5e1, name: 'Highway Curb N' },
    { position: [0, 0.09, 69.4], size: [HALF_X * 2, 0.18, 1.4], color: 0xcbd5e1, name: 'Highway Curb S' }
  );

  // Two Colorful Highway Kiosks (cover in Defenders backline)
  const addKiosk = (kx: number, kz: number, wallColor: number) => {
    blocks.push(
      { position: [kx, 0.1, kz], size: [11, 0.2, 4.4], color: 0xfef3c7 },
      { position: [kx - 5.2, 1.8, kz], size: [0.5, 3.2, 4.4], color: wallColor },
      { position: [kx + 5.2, 1.8, kz], size: [0.5, 3.2, 4.4], color: wallColor },
      { position: [kx - 3.2, 1.8, kz - 2.0], size: [3.6, 3.2, 0.5], color: wallColor },
      { position: [kx + 3.2, 1.8, kz - 2.0], size: [3.6, 3.2, 0.5], color: wallColor },
      { position: [kx, 1.8, kz + 2.0], size: [10.4, 3.2, 0.5], color: wallColor },
      { position: [kx, 3.55, kz], size: [11.5, 0.3, 4.9], color: 0xf8fafc }
    );
  };
  addKiosk(-33, 72.8, 0xf97316);
  addKiosk(33, 72.8, 0x38bdf8);

  // Wooden Pier (Invaders Spawn Landmark) & Coastal Boardwalk
  blocks.push({
    position: [0, 0.35, -23],
    size: [6.0, 0.35, 22],
    color: 0xb47b44,
    name: 'Wooden Pier',
  });
  for (let pz = -32; pz <= -14; pz += 6) {
    blocks.push(
      { position: [-2.6, -0.2, pz], size: [0.45, 1.4, 0.45], color: 0x7c4a21, noCollision: true },
      { position: [2.6, -0.2, pz], size: [0.45, 1.4, 0.45], color: 0x7c4a21, noCollision: true }
    );
  }
  blocks.push({
    position: [0, 0.04, 21],
    size: [HALF_X * 2, 0.08, 5.5],
    color: 0xb47b44,
    name: 'Coastal Boardwalk',
  });

  // Beach Umbrellas & Tactical Loungers (colorful beach cover)
  const loungers: [number, number, number][] = [
    [-34, -4, 0x14b8a6],
    [-18, -3, 0xef4444],
    [-6, -5, 0xfacc15],
    [8, -4, 0x14b8a6],
    [22, -5, 0xef4444],
    [35, -4, 0xfacc15],
    [-32, 7, 0xfacc15],
    [14, 7, 0xfacc15],
    [34, 7, 0xef4444],
  ];
  loungers.forEach(([lx, lz, umbColor]) => {
    blocks.push(
      { position: [lx, 0.45, lz], size: [2.2, 0.9, 1.3], color: 0xb47b44, name: 'Beach Lounger' },
      { position: [lx, 1.5, lz], size: [0.14, 2.2, 0.14], color: 0xf8fafc, noCollision: true },
      { position: [lx, 2.65, lz], size: [3.2, 0.35, 3.2], color: umbColor, noCollision: true }
    );
  });

  // Beachfront Hangout Cafe (Open sides + colorful windows)
  const cafeX = -15;
  const cafeZ = 12;
  blocks.push(
    { position: [cafeX, 0.08, cafeZ], size: [12, 0.16, 8], color: 0xfef3c7, name: 'Cafe Floor' },
    { position: [cafeX - 5.6, 1.8, cafeZ - 3.6], size: [0.6, 3.6, 0.6], color: 0xf8fafc },
    { position: [cafeX + 5.6, 1.8, cafeZ - 3.6], size: [0.6, 3.6, 0.6], color: 0xf8fafc },
    { position: [cafeX - 5.6, 1.8, cafeZ + 3.6], size: [0.6, 3.6, 0.6], color: 0xf8fafc },
    { position: [cafeX + 5.6, 1.8, cafeZ + 3.6], size: [0.6, 3.6, 0.6], color: 0xf8fafc },
    { position: [cafeX - 5.6, 1.8, cafeZ], size: [0.55, 3.6, 6.6], color: 0xf97316 },
    { position: [cafeX, 3.8, cafeZ], size: [12.8, 0.4, 8.8], color: 0xfacc15, name: 'Cafe Roof' },
    { position: [cafeX - 2.2, 0.55, cafeZ - 1.5], size: [4.0, 1.1, 1.0], color: 0xb47b44, name: 'Cafe Bar' }
  );

  // Palm Trees (low-poly trunk + green canopy blades)
  const palms: [number, number][] = [
    [-42, -2], [-27, 2], [-4, 11], [26, 11], [42, -2],
    [-42, 20], [42, 20], [-43, 42], [43, 42], [-43, 68], [43, 68],
  ];
  palms.forEach(([px, pz]) => {
    blocks.push(
      { position: [px, 2.5, pz], size: [0.5, 5.0, 0.5], color: 0x7c4a21, name: 'Palm Trunk' },
      { position: [px, 5.2, pz], size: [3.6, 0.25, 0.8], color: 0x22c55e, noCollision: true },
      { position: [px, 5.2, pz], size: [0.8, 0.25, 3.6], color: 0x16a34a, noCollision: true }
    );
  });

  // 3 Enterable High-Rise Coastal Towers with Climbable Side Stairs + Balcony Windows
  const addTower = (
    tx: number,
    tz: number,
    w: number,
    d: number,
    floors: number,
    floorH: number,
    wallColor: number,
    accentColor: number,
    winColorA: number,
    winColorB: number
  ) => {
    const wallT = 0.6;
    const totalH = floors * floorH;

    // Ground & Upper Floor Slabs (with open interior rooms)
    for (let fl = 0; fl < floors; fl++) {
      const y = fl * floorH;
      const roomH = floorH - 0.35;
      const roomMidY = y + roomH * 0.5;

      // Front wall (-Z facing beach) with wide doorway
      blocks.push(
        { position: [tx - w * 0.32, roomMidY, tz - d * 0.5], size: [w * 0.36, roomH, wallT], color: wallColor },
        { position: [tx + w * 0.32, roomMidY, tz - d * 0.5], size: [w * 0.36, roomH, wallT], color: wallColor },
        { position: [tx, y + roomH - 0.5, tz - d * 0.5], size: [w * 0.28, 1.0, wallT], color: accentColor }
      );

      // Back wall (+Z facing highway) with wide doorway
      blocks.push(
        { position: [tx - w * 0.32, roomMidY, tz + d * 0.5], size: [w * 0.36, roomH, wallT], color: wallColor },
        { position: [tx + w * 0.32, roomMidY, tz + d * 0.5], size: [w * 0.36, roomH, wallT], color: wallColor },
        { position: [tx, y + roomH - 0.5, tz + d * 0.5], size: [w * 0.28, 1.0, wallT], color: accentColor }
      );

      // Side walls (-X and +X) with colorful windows
      blocks.push(
        { position: [tx - w * 0.5, y + 0.55, tz], size: [wallT, 1.1, d], color: accentColor },
        { position: [tx - w * 0.5, roomMidY + 0.4, tz - d * 0.36], size: [wallT, roomH - 0.8, d * 0.28], color: accentColor },
        { position: [tx - w * 0.5, roomMidY + 0.4, tz + d * 0.36], size: [wallT, roomH - 0.8, d * 0.28], color: accentColor },
        { position: [tx - w * 0.5, y + 1.9, tz], size: [0.16, 1.5, d * 0.44], color: winColorA, noCollision: true, opacity: 0.55 },

        { position: [tx + w * 0.5, y + 0.55, tz], size: [wallT, 1.1, d], color: accentColor },
        { position: [tx + w * 0.5, roomMidY + 0.4, tz - d * 0.36], size: [wallT, roomH - 0.8, d * 0.28], color: accentColor },
        { position: [tx + w * 0.5, roomMidY + 0.4, tz + d * 0.36], size: [wallT, roomH - 0.8, d * 0.28], color: accentColor },
        { position: [tx + w * 0.5, y + 1.9, tz], size: [0.16, 1.5, d * 0.44], color: winColorB, noCollision: true, opacity: 0.55 }
      );

      // Interior cover crate
      blocks.push({
        position: [tx + (fl % 2 === 0 ? -1.8 : 1.8), y + 0.65, tz],
        size: [1.8, 1.3, 1.8],
        color: accentColor,
      });

      // Floor / Roof slab (leave open stair cutout on +X side if not top roof)
      if (fl > 0) {
        blocks.push({
          position: [tx, y - 0.18, tz],
          size: [w - 0.2, 0.36, d - 0.2],
          color: 0xe2e8f0,
          name: `Tower Floor ${fl}`,
        });
      }
    }

    // Main Roof Deck & Parapet
    blocks.push(
      { position: [tx, totalH - 0.18, tz], size: [w + 0.4, 0.36, d + 0.4], color: 0xf8fafc, name: 'Tower Roof' },
      { position: [tx, totalH + 0.45, tz - d * 0.5], size: [w + 0.4, 0.9, 0.4], color: accentColor },
      { position: [tx, totalH + 0.45, tz + d * 0.5], size: [w + 0.4, 0.9, 0.4], color: accentColor }
    );

    // Exterior Climbable Stepped Staircase up to Level 1 Balcony (stepH = 0.33m, auto-steppable!)
    const stairX = tx + w * 0.5 + 1.6;
    const steps = 12;
    const stepH = floorH / steps;
    const stairLen = d - 2;
    const stepD = stairLen / steps;
    for (let s = 0; s < steps; s++) {
      const h = stepH * (s + 1);
      const sz = tz + stairLen * 0.5 - (s + 0.5) * stepD;
      blocks.push({
        position: [stairX, h * 0.5, sz],
        size: [2.6, h, stepD + 0.05],
        color: 0xfacc15,
        name: 'Tower Stair',
      });
    }
    // Landing platform connecting exterior stair to level 1 doorway on +X or -Z
    blocks.push({
      position: [stairX, floorH - 0.18, tz - d * 0.5 + 1.0],
      size: [2.8, 0.36, 3.0],
      color: 0xfacc15,
    });
  };

  // West Coral Tower, Center Sky Tower, East Mint Tower
  addTower(-22, 43, 13, 12, 3, 4.0, 0xfef9c3, 0xf97316, 0x22d3ee, 0xf43f5e);
  addTower(0, 44, 14, 13, 3, 4.0, 0xf8fafc, 0x0ea5e9, 0xfacc15, 0xc084fc);
  addTower(22, 43, 13, 12, 3, 4.0, 0xfef9c3, 0x10b981, 0xf472b6, 0x38bdf8);

  // Skybridges linking West <-> Center <-> East towers at Level 1 (y = 4m) for dynamic high-ground flanking
  blocks.push(
    { position: [-11, 3.82, 43.5], size: [9, 0.36, 3.4], color: 0xfacc15, name: 'West Skybridge' },
    { position: [11, 3.82, 43.5], size: [9, 0.36, 3.4], color: 0xfacc15, name: 'East Skybridge' }
  );

  // Beach Jump Pads to leap quickly up toward Sector A/B & Tower roofs
  blocks.push(
    { position: [-22, 0.2, 19], size: [3.2, 0.4, 3.2], color: 0x10b981, isJumpPad: true, jumpPower: 18, name: 'West Beach Pad' },
    { position: [22, 0.2, 19], size: [3.2, 0.4, 3.2], color: 0x10b981, isJumpPad: true, jumpPower: 18, name: 'East Beach Pad' },
    { position: [0, 0.2, 30], size: [3.2, 0.4, 3.2], color: 0x06b6d4, isJumpPad: true, jumpPower: 20, name: 'Center Tower Pad' }
  );

  // Mid-Beach Tactical Sand Barriers / Cover Blocks between Beach and Sectors
  blocks.push(
    { position: [-10, 1.0, 29], size: [4.5, 2.0, 1.6], color: 0xf97316, name: 'Barrier A1' },
    { position: [10, 1.0, 29], size: [4.5, 2.0, 1.6], color: 0x38bdf8, name: 'Barrier B1' },
    { position: [-32, 1.0, 29], size: [4.0, 2.0, 2.0], color: 0xfacc15, name: 'Barrier A2' },
    { position: [32, 1.0, 29], size: [4.0, 2.0, 2.0], color: 0xfacc15, name: 'Barrier B2' },
    { position: [0, 1.1, 14], size: [5.5, 2.2, 2.0], color: 0x14b8a6, name: 'Mid Pier Cover' }
  );

  return blocks;
}

// Helper to generate a grid of walls, buildings, platforms, and jump pads
export const MAPS: Record<string, MapData> = {
  coastal: {
    id: 'coastal',
    name: 'Coastal Towers',
    description: 'Vibrant beachfront towers, boardwalk, hangout cafe, and highway built for Sector Domination.',
    skyColor: 0x38bdf8,
    groundColor: 0xd6b47a,
    sunColor: 0xfffbeb,
    bounds: { minX: -48, maxX: 48, minZ: -32, maxZ: 76 },
    spawnPoints: [
      [-18, 0.2, -10],
      [18, 0.2, -10],
      [0, 0.6, -20],
      [-20, 0.2, 64],
      [20, 0.2, 64],
      [0, 0.2, 64],
      [-10, 0.2, 24],
      [10, 0.2, 24],
    ],
    sectorConfig: {
      invadersSpawns: [
        [-22, 0.2, -10],
        [-10, 0.2, -9],
        [0, 0.65, -20],
        [10, 0.2, -9],
        [22, 0.2, -10],
      ],
      defendersSpawns: [
        [-22, 0.2, 64],
        [-10, 0.2, 64],
        [0, 0.2, 64],
        [10, 0.2, 64],
        [22, 0.2, 64],
      ],
      sectors: [
        {
          id: 'A',
          name: 'SECTOR A · WEST TOWER',
          position: [-22, 0.06, 30],
          markerHeight: 17.5,
          radius: 5.8,
        },
        {
          id: 'B',
          name: 'SECTOR B · EAST TOWER',
          position: [22, 0.06, 30],
          markerHeight: 17.5,
          radius: 5.8,
        },
      ],
    },
    blocks: buildCoastalTowersBlocks(),
  },

  prism: {
    id: 'prism',
    name: 'Prism Courtyard',
    description: 'Vibrant multi-tiered arena with open skyways and elevated jump pads.',
    skyColor: 0xCFE0FC,
    groundColor: 0x334155,
    sunColor: 0xFFFFFF,
    bounds: { minX: -45, maxX: 45, minZ: -45, maxZ: 45 },
    spawnPoints: [
      [-14, 0.2, -14],
      [14, 0.2, 14],
      [-14, 0.2, 14],
      [14, 0.2, -14],
      [0, 0.2, -28],
      [0, 0.2, 28],
      [-34, 0.2, 0],
      [34, 0.2, 0],
      [-25, 9.2, -25],
      [25, 9.2, 25],
    ],
    sectorConfig: {
      invadersSpawns: [
        [-14, 0.2, 36],
        [-6, 0.2, 38],
        [0, 0.2, 35],
        [6, 0.2, 38],
        [14, 0.2, 36],
      ],
      defendersSpawns: [
        [-14, 0.2, -36],
        [-6, 0.2, -38],
        [0, 0.2, -35],
        [6, 0.2, -38],
        [14, 0.2, -36],
      ],
      sectors: [
        {
          id: 'A',
          name: 'SECTOR A · WEST BRIDGE',
          position: [-25, 0.06, 0],
          markerHeight: 13.5,
          radius: 5.6,
        },
        {
          id: 'B',
          name: 'SECTOR B · EAST BRIDGE',
          position: [25, 0.06, 0],
          markerHeight: 13.5,
          radius: 5.6,
        },
      ],
    },
    blocks: [
      // Main arena floor
      { position: [0, -0.5, 0], size: [90, 1, 90], color: 0x1E293B, name: 'Floor' },

      // Perimeter boundary walls (solid colorful clean borders)
      { position: [0, 4, -45], size: [90, 8, 2], color: 0x3B82F6, name: 'North Wall' },
      { position: [0, 4, 45], size: [90, 8, 2], color: 0x3B82F6, name: 'South Wall' },
      { position: [-45, 4, 0], size: [2, 8, 90], color: 0xEC4899, name: 'West Wall' },
      { position: [45, 4, 0], size: [2, 8, 90], color: 0xEC4899, name: 'East Wall' },

      // Central Monument / Tower (Yellow/Cyan)
      { position: [0, 2, 0], size: [8, 4, 8], color: 0xFACC15, name: 'Center Base' },
      { position: [0, 5, 0], size: [4, 2, 4], color: 0x06B6D4, name: 'Center Ledge' },

      // Central Launch Pad (Springs players high above)
      { position: [0, 0.2, 9], size: [3, 0.4, 3], color: 0x10B981, isJumpPad: true, jumpPower: 19, name: 'JumpPad South' },
      { position: [0, 0.2, -9], size: [3, 0.4, 3], color: 0x10B981, isJumpPad: true, jumpPower: 19, name: 'JumpPad North' },
      { position: [9, 0.2, 0], size: [3, 0.4, 3], color: 0x10B981, isJumpPad: true, jumpPower: 19, name: 'JumpPad East' },
      { position: [-9, 0.2, 0], size: [3, 0.4, 3], color: 0x10B981, isJumpPad: true, jumpPower: 19, name: 'JumpPad West' },

      // Corner Buildings (Solid colors: Orange, Purple, Teal, Crimson)
      { position: [-25, 4, -25], size: [14, 8, 14], color: 0xF97316, name: 'NW Tower' },
      { position: [-25, 8.5, -25], size: [12, 1, 12], color: 0xFBBF24, name: 'NW Roof' },

      { position: [25, 4, -25], size: [14, 8, 14], color: 0x8B5CF6, name: 'NE Tower' },
      { position: [25, 8.5, -25], size: [12, 1, 12], color: 0xA78BFA, name: 'NE Roof' },

      { position: [-25, 4, 25], size: [14, 8, 14], color: 0x14B8A6, name: 'SW Tower' },
      { position: [-25, 8.5, 25], size: [12, 1, 12], color: 0x2DD4BF, name: 'SW Roof' },

      { position: [25, 4, 25], size: [14, 8, 14], color: 0xEF4444, name: 'SE Tower' },
      { position: [25, 8.5, 25], size: [12, 1, 12], color: 0xF87171, name: 'SE Roof' },

      // High Skybridges
      { position: [0, 7.5, -25], size: [36, 1, 4], color: 0x6366F1, name: 'North Bridge' },
      { position: [0, 7.5, 25], size: [36, 1, 4], color: 0x6366F1, name: 'South Bridge' },
      { position: [-25, 7.5, 0], size: [4, 1, 36], color: 0x0EA5E9, name: 'West Bridge' },
      { position: [25, 7.5, 0], size: [4, 1, 36], color: 0x0EA5E9, name: 'East Bridge' },

      // Ramps to mid platforms
      { position: [-16, 2.5, -7], size: [8, 5, 4], color: 0x475569, name: 'Mid Block NW' },
      { position: [16, 2.5, -7], size: [8, 5, 4], color: 0x475569, name: 'Mid Block NE' },
      { position: [-16, 2.5, 7], size: [8, 5, 4], color: 0x475569, name: 'Mid Block SW' },
      { position: [16, 2.5, 7], size: [8, 5, 4], color: 0x475569, name: 'Mid Block SE' },

      // Cover Blocks around the courtyard
      { position: [-8, 1, -16], size: [3, 2, 6], color: 0xFB923C, name: 'Cover NW' },
      { position: [8, 1, -16], size: [3, 2, 6], color: 0x38BDF8, name: 'Cover NE' },
      { position: [-8, 1, 16], size: [3, 2, 6], color: 0x4ADE80, name: 'Cover SW' },
      { position: [8, 1, 16], size: [3, 2, 6], color: 0xF472B6, name: 'Cover SE' },

      { position: [-14, 1, 0], size: [5, 2, 2], color: 0xFACC15, name: 'Cover West' },
      { position: [14, 1, 0], size: [5, 2, 2], color: 0xFACC15, name: 'Cover East' },
    ],
  },

  vertigo: {
    id: 'vertigo',
    name: 'Vertigo Skyline',
    description: 'High-altitude rooftop complex with neon skyways and intense verticality.',
    skyColor: 0xBAE6FD,
    groundColor: 0x1E1E2E,
    sunColor: 0xFFFBEB,
    bounds: { minX: -50, maxX: 50, minZ: -50, maxZ: 50 },
    spawnPoints: [
      [-25, 0.2, -25],
      [25, 0.2, 25],
      [-25, 0.2, 25],
      [25, 0.2, -25],
      [0, 0.2, -35],
      [0, 0.2, 35],
      [0, 9.2, 0],
      [-26, 13.2, 0],
      [26, 13.2, 0],
      [0, 0.2, -15],
    ],
    sectorConfig: {
      invadersSpawns: [
        [-16, 0.2, 38],
        [-8, 0.2, 40],
        [0, 0.2, 38],
        [8, 0.2, 40],
        [16, 0.2, 38],
      ],
      defendersSpawns: [
        [-16, 0.2, -38],
        [-8, 0.2, -40],
        [0, 0.2, -38],
        [8, 0.2, -40],
        [16, 0.2, -38],
      ],
      sectors: [
        {
          id: 'A',
          name: 'SECTOR A · WEST SKYWAY',
          position: [-13, 0.06, 0],
          markerHeight: 14.0,
          radius: 4.8,
        },
        {
          id: 'B',
          name: 'SECTOR B · EAST SKYWAY',
          position: [13, 0.06, 0],
          markerHeight: 14.0,
          radius: 4.8,
        },
      ],
    },
    blocks: [
      { position: [0, -0.5, 0], size: [100, 1, 100], color: 0x0F172A, name: 'Main Roof' },
      { position: [0, 2, -50], size: [100, 4, 2], color: 0x06B6D4, name: 'North Barrier' },
      { position: [0, 2, 50], size: [100, 4, 2], color: 0x06B6D4, name: 'South Barrier' },
      { position: [-50, 2, 0], size: [2, 4, 100], color: 0x06B6D4, name: 'West Barrier' },
      { position: [50, 2, 0], size: [2, 4, 100], color: 0x06B6D4, name: 'East Barrier' },

      { position: [-26, 6, 0], size: [16, 12, 32], color: 0x4338CA, name: 'West Skyscraper' },
      { position: [-26, 12.5, 0], size: [14, 1, 30], color: 0x6366F1, name: 'West Roof' },

      { position: [26, 6, 0], size: [16, 12, 32], color: 0xBE185D, name: 'East Skyscraper' },
      { position: [26, 12.5, 0], size: [14, 1, 30], color: 0xDB2777, name: 'East Roof' },

      { position: [0, 4, 0], size: [16, 8, 16], color: 0xF59E0B, name: 'Center Pavilion' },
      { position: [0, 8.5, 0], size: [18, 1, 18], color: 0xFBBF24, name: 'Center Pavilion Roof' },

      { position: [-13, 8, 0], size: [10, 0.8, 5], color: 0x10B981, name: 'Bridge West-Center' },
      { position: [13, 8, 0], size: [10, 0.8, 5], color: 0x10B981, name: 'Bridge East-Center' },

      { position: [-26, 0.2, 22], size: [3.5, 0.4, 3.5], color: 0x22C55E, isJumpPad: true, jumpPower: 22, name: 'West Launcher' },
      { position: [26, 0.2, -22], size: [3.5, 0.4, 3.5], color: 0x22C55E, isJumpPad: true, jumpPower: 22, name: 'East Launcher' },
      { position: [0, 0.2, -20], size: [3.5, 0.4, 3.5], color: 0x22C55E, isJumpPad: true, jumpPower: 20, name: 'South Launcher' },
      { position: [0, 0.2, 20], size: [3.5, 0.4, 3.5], color: 0x22C55E, isJumpPad: true, jumpPower: 20, name: 'North Launcher' },

      { position: [-10, 1.25, -22], size: [6, 2.5, 6], color: 0xA855F7, name: 'Cover Box 1' },
      { position: [10, 1.25, -22], size: [6, 2.5, 6], color: 0x06B6D4, name: 'Cover Box 2' },
      { position: [-10, 1.25, 22], size: [6, 2.5, 6], color: 0x06B6D4, name: 'Cover Box 3' },
      { position: [10, 1.25, 22], size: [6, 2.5, 6], color: 0xA855F7, name: 'Cover Box 4' },

      { position: [0, 1, -10], size: [12, 2, 2], color: 0xF43F5E, name: 'Low Wall N' },
      { position: [0, 1, 10], size: [12, 2, 2], color: 0xF43F5E, name: 'Low Wall S' },
    ],
  },

  arena: {
    id: 'arena',
    name: 'Cubic Colosseum',
    description: 'Geometric gladiatorial arena with concentric rings, ramps, and tactical cover.',
    skyColor: 0xFDE047,
    groundColor: 0x1E293B,
    sunColor: 0xFFFFFF,
    bounds: { minX: -40, maxX: 40, minZ: -40, maxZ: 40 },
    spawnPoints: [
      [-22, 1.2, -22],
      [22, 1.2, 22],
      [-22, 1.2, 22],
      [22, 1.2, -22],
      [0, 1.2, -26],
      [0, 1.2, 26],
      [-26, 1.2, 0],
      [26, 1.2, 0],
      [-12, 4.2, -12],
      [12, 4.2, 12],
    ],
    sectorConfig: {
      invadersSpawns: [
        [-14, 0.2, 31],
        [-6, 0.2, 32],
        [0, 0.2, 30],
        [6, 0.2, 32],
        [14, 0.2, 31],
      ],
      defendersSpawns: [
        [-14, 0.2, -31],
        [-6, 0.2, -32],
        [0, 0.2, -30],
        [6, 0.2, -32],
        [14, 0.2, -31],
      ],
      sectors: [
        {
          id: 'A',
          name: 'SECTOR A · WEST WING',
          position: [-13, 0.06, 0],
          markerHeight: 11.5,
          radius: 4.8,
        },
        {
          id: 'B',
          name: 'SECTOR B · EAST WING',
          position: [13, 0.06, 0],
          markerHeight: 11.5,
          radius: 4.8,
        },
      ],
    },
    blocks: [
      { position: [0, -0.5, 0], size: [80, 1, 80], color: 0x1E293B, name: 'Colosseum Ground' },
      { position: [0, 3.5, -40], size: [80, 7, 2], color: 0xDC2626, name: 'North Boundary' },
      { position: [0, 3.5, 40], size: [80, 7, 2], color: 0xDC2626, name: 'South Boundary' },
      { position: [-40, 3.5, 0], size: [2, 7, 80], color: 0x2563EB, name: 'West Boundary' },
      { position: [40, 3.5, 0], size: [2, 7, 80], color: 0x2563EB, name: 'East Boundary' },

      { position: [0, 2, -20], size: [32, 4, 4], color: 0x7C3AED, name: 'Ring North' },
      { position: [0, 2, 20], size: [32, 4, 4], color: 0x7C3AED, name: 'Ring South' },
      { position: [-20, 2, 0], size: [4, 4, 32], color: 0x7C3AED, name: 'Ring West' },
      { position: [20, 2, 0], size: [4, 4, 32], color: 0x7C3AED, name: 'Ring East' },

      { position: [-28, 3, -28], size: [10, 6, 10], color: 0x16A34A, name: 'NW Bunker' },
      { position: [28, 3, -28], size: [10, 6, 10], color: 0x16A34A, name: 'NE Bunker' },
      { position: [-28, 3, 28], size: [10, 6, 10], color: 0x16A34A, name: 'SW Bunker' },
      { position: [28, 3, 28], size: [10, 6, 10], color: 0x16A34A, name: 'SE Bunker' },

      { position: [0, 3, 0], size: [6, 6, 6], color: 0xEA580C, name: 'Center Pillar' },
      { position: [0, 6.5, 0], size: [8, 1, 8], color: 0xF97316, name: 'Center Pillar Top' },

      { position: [-6, 0.2, 0], size: [3, 0.4, 3], color: 0x06B6D4, isJumpPad: true, jumpPower: 18, name: 'Pad West' },
      { position: [6, 0.2, 0], size: [3, 0.4, 3], color: 0x06B6D4, isJumpPad: true, jumpPower: 18, name: 'Pad East' },
      { position: [0, 0.2, -6], size: [3, 0.4, 3], color: 0x06B6D4, isJumpPad: true, jumpPower: 18, name: 'Pad North' },
      { position: [0, 0.2, 6], size: [3, 0.4, 3], color: 0x06B6D4, isJumpPad: true, jumpPower: 18, name: 'Pad South' },

      { position: [-12, 1, -12], size: [4, 2, 4], color: 0xFBBF24, name: 'Tactical Box NW' },
      { position: [12, 1, -12], size: [4, 2, 4], color: 0xFBBF24, name: 'Tactical Box NE' },
      { position: [-12, 1, 12], size: [4, 2, 4], color: 0xFBBF24, name: 'Tactical Box SW' },
      { position: [12, 1, 12], size: [4, 2, 4], color: 0xFBBF24, name: 'Tactical Box SE' },
    ],
  },
};
