import { MapBlock, MapData } from '../types/game';

// Helper to generate a grid of walls, buildings, platforms, and jump pads
export const MAPS: Record<string, MapData> = {
  prism: {
    id: 'prism',
    name: 'Prism Courtyard',
    description: 'Vibrant multi-tiered arena with open skyways and elevated jump pads.',
    skyColor: 0xCFE0FC,
    groundColor: 0x334155,
    sunColor: 0xFFFFFF,
    bounds: { minX: -45, maxX: 45, minZ: -45, maxZ: 45 },
    spawnPoints: [
      [-20, 1.2, -20],
      [20, 1.2, 20],
      [-22, 1.2, 18],
      [22, 1.2, -18],
      [0, 1.2, -28],
      [0, 1.2, 28],
      [-30, 1.2, 0],
      [30, 1.2, 0],
      [-15, 6.2, -15],
      [15, 6.2, 15],
    ],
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
      // North-West Tower
      { position: [-25, 4, -25], size: [14, 8, 14], color: 0xF97316, name: 'NW Tower' },
      { position: [-25, 8.5, -25], size: [12, 1, 12], color: 0xFBBF24, name: 'NW Roof' },

      // North-East Tower
      { position: [25, 4, -25], size: [14, 8, 14], color: 0x8B5CF6, name: 'NE Tower' },
      { position: [25, 8.5, -25], size: [12, 1, 12], color: 0xA78BFA, name: 'NE Roof' },

      // South-West Tower
      { position: [-25, 4, 25], size: [14, 8, 14], color: 0x14B8A6, name: 'SW Tower' },
      { position: [-25, 8.5, 25], size: [12, 1, 12], color: 0x2DD4BF, name: 'SW Roof' },

      // South-East Tower
      { position: [25, 4, 25], size: [14, 8, 14], color: 0xEF4444, name: 'SE Tower' },
      { position: [25, 8.5, 25], size: [12, 1, 12], color: 0xF87171, name: 'SE Roof' },

      // High Skybridge connecting North towers
      { position: [0, 7.5, -25], size: [36, 1, 4], color: 0x6366F1, name: 'North Bridge' },
      // High Skybridge connecting South towers
      { position: [0, 7.5, 25], size: [36, 1, 4], color: 0x6366F1, name: 'South Bridge' },
      // Diagonal walkways
      { position: [-25, 7.5, 0], size: [4, 1, 36], color: 0x0EA5E9, name: 'West Bridge' },
      { position: [25, 7.5, 0], size: [4, 1, 36], color: 0x0EA5E9, name: 'East Bridge' },

      // Ramps to mid platforms
      { position: [-16, 2.5, -7], size: [8, 5, 4], color: 0x475569, name: 'Mid Block NW' },
      { position: [16, 2.5, -7], size: [8, 5, 4], color: 0x475569, name: 'Mid Block NE' },
      { position: [-16, 2.5, 7], size: [8, 5, 4], color: 0x475569, name: 'Mid Block SW' },
      { position: [16, 2.5, 7], size: [8, 5, 4], color: 0x475569, name: 'Mid Block SE' },

      // Cover Blocks around the courtyard (waist & chest high)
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
      [-25, 1.2, -25],
      [25, 1.2, 25],
      [-25, 1.2, 25],
      [25, 1.2, -25],
      [0, 1.2, -35],
      [0, 1.2, 35],
      [0, 9.2, 0],
      [-32, 5.2, 0],
      [32, 5.2, 0],
      [0, 1.2, 0],
    ],
    blocks: [
      // Base Floor (Rooftop foundation)
      { position: [0, -0.5, 0], size: [100, 1, 100], color: 0x0F172A, name: 'Main Roof' },

      // Outer Barriers (Solid Cyan)
      { position: [0, 2, -50], size: [100, 4, 2], color: 0x06B6D4, name: 'North Barrier' },
      { position: [0, 2, 50], size: [100, 4, 2], color: 0x06B6D4, name: 'South Barrier' },
      { position: [-50, 2, 0], size: [2, 4, 100], color: 0x06B6D4, name: 'West Barrier' },
      { position: [50, 2, 0], size: [2, 4, 100], color: 0x06B6D4, name: 'East Barrier' },

      // Two Twin Sky Towers
      // West Skyscraper
      { position: [-26, 6, 0], size: [16, 12, 32], color: 0x4338CA, name: 'West Skyscraper' },
      { position: [-26, 12.5, 0], size: [14, 1, 30], color: 0x6366F1, name: 'West Roof' },

      // East Skyscraper
      { position: [26, 6, 0], size: [16, 12, 32], color: 0xBE185D, name: 'East Skyscraper' },
      { position: [26, 12.5, 0], size: [14, 1, 30], color: 0xDB2777, name: 'East Roof' },

      // Central Elevated Pavilion
      { position: [0, 4, 0], size: [16, 8, 16], color: 0xF59E0B, name: 'Center Pavilion' },
      { position: [0, 8.5, 0], size: [18, 1, 18], color: 0xFBBF24, name: 'Center Pavilion Roof' },

      // Skybridges Connecting Towers to Center
      { position: [-13, 8, 0], size: [10, 0.8, 5], color: 0x10B981, name: 'Bridge West-Center' },
      { position: [13, 8, 0], size: [10, 0.8, 5], color: 0x10B981, name: 'Bridge East-Center' },

      // Vertical Super Launch Pads
      { position: [-26, 0.2, 22], size: [3.5, 0.4, 3.5], color: 0x22C55E, isJumpPad: true, jumpPower: 22, name: 'West Launcher' },
      { position: [26, 0.2, -22], size: [3.5, 0.4, 3.5], color: 0x22C55E, isJumpPad: true, jumpPower: 22, name: 'East Launcher' },
      { position: [0, 0.2, -20], size: [3.5, 0.4, 3.5], color: 0x22C55E, isJumpPad: true, jumpPower: 20, name: 'South Launcher' },
      { position: [0, 0.2, 20], size: [3.5, 0.4, 3.5], color: 0x22C55E, isJumpPad: true, jumpPower: 20, name: 'North Launcher' },

      // Intermediate geometric cover prisms
      { position: [-10, 1.25, -22], size: [6, 2.5, 6], color: 0xA855F7, name: 'Cover Box 1' },
      { position: [10, 1.25, -22], size: [6, 2.5, 6], color: 0x06B6D4, name: 'Cover Box 2' },
      { position: [-10, 1.25, 22], size: [6, 2.5, 6], color: 0x06B6D4, name: 'Cover Box 3' },
      { position: [10, 1.25, 22], size: [6, 2.5, 6], color: 0xA855F7, name: 'Cover Box 4' },

      // Low barricades
      { position: [0, 1, -10], size: [12, 2, 2], color: 0xF43F5E, name: 'Low Wall N' },
      { position: [0, 1, 10], size: [12, 2, 2], color: 0xF43F5E, name: 'Low Wall S' },
    ],
  },

  arena: {
    id: 'arena',
    name: 'Cubic Colosseum',
    description: 'Geometric gladiatorial arena with concentric rings, ramps, and tactical cover.',
    skyColor: 0xFDE047, // Golden high-key sky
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
    blocks: [
      // Floor
      { position: [0, -0.5, 0], size: [80, 1, 80], color: 0x1E293B, name: 'Colosseum Ground' },

      // Outer Walls (Hot Red / Crimson)
      { position: [0, 3.5, -40], size: [80, 7, 2], color: 0xDC2626, name: 'North Boundary' },
      { position: [0, 3.5, 40], size: [80, 7, 2], color: 0xDC2626, name: 'South Boundary' },
      { position: [-40, 3.5, 0], size: [2, 7, 80], color: 0x2563EB, name: 'West Boundary' },
      { position: [40, 3.5, 0], size: [2, 7, 80], color: 0x2563EB, name: 'East Boundary' },

      // Raised Ring (Solid Purple)
      { position: [0, 2, -20], size: [32, 4, 4], color: 0x7C3AED, name: 'Ring North' },
      { position: [0, 2, 20], size: [32, 4, 4], color: 0x7C3AED, name: 'Ring South' },
      { position: [-20, 2, 0], size: [4, 4, 32], color: 0x7C3AED, name: 'Ring West' },
      { position: [20, 2, 0], size: [4, 4, 32], color: 0x7C3AED, name: 'Ring East' },

      // Corner Observation Bunkers (Lime Green)
      { position: [-28, 3, -28], size: [10, 6, 10], color: 0x16A34A, name: 'NW Bunker' },
      { position: [28, 3, -28], size: [10, 6, 10], color: 0x16A34A, name: 'NE Bunker' },
      { position: [-28, 3, 28], size: [10, 6, 10], color: 0x16A34A, name: 'SW Bunker' },
      { position: [28, 3, 28], size: [10, 6, 10], color: 0x16A34A, name: 'SE Bunker' },

      // Central Pillar (Electric Orange)
      { position: [0, 3, 0], size: [6, 6, 6], color: 0xEA580C, name: 'Center Pillar' },
      { position: [0, 6.5, 0], size: [8, 1, 8], color: 0xF97316, name: 'Center Pillar Top' },

      // Quad Jump Pads around center
      { position: [-6, 0.2, 0], size: [3, 0.4, 3], color: 0x06B6D4, isJumpPad: true, jumpPower: 18, name: 'Pad West' },
      { position: [6, 0.2, 0], size: [3, 0.4, 3], color: 0x06B6D4, isJumpPad: true, jumpPower: 18, name: 'Pad East' },
      { position: [0, 0.2, -6], size: [3, 0.4, 3], color: 0x06B6D4, isJumpPad: true, jumpPower: 18, name: 'Pad North' },
      { position: [0, 0.2, 6], size: [3, 0.4, 3], color: 0x06B6D4, isJumpPad: true, jumpPower: 18, name: 'Pad South' },

      // Tactical Angled Cover Prisms
      { position: [-12, 1, -12], size: [4, 2, 4], color: 0xFBBF24, name: 'Tactical Box NW' },
      { position: [12, 1, -12], size: [4, 2, 4], color: 0xFBBF24, name: 'Tactical Box NE' },
      { position: [-12, 1, 12], size: [4, 2, 4], color: 0xFBBF24, name: 'Tactical Box SW' },
      { position: [12, 1, 12], size: [4, 2, 4], color: 0xFBBF24, name: 'Tactical Box SE' },
    ],
  },
};
