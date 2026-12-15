export type CharacterColor = 'red' | 'blue' | 'green' | 'yellow' | 'purple' | 'orange' | 'cyan';

export interface ColorDefinition {
  id: CharacterColor;
  name: string;
  hex: string;
  num: number;
  secondaryHex: string;
}

export const CHARACTER_COLORS: Record<CharacterColor, ColorDefinition> = {
  red: { id: 'red', name: 'Crimson Red', hex: '#FF3344', num: 0xFF3344, secondaryHex: '#CC1122' },
  blue: { id: 'blue', name: 'Cobalt Blue', hex: '#2563EB', num: 0x2563EB, secondaryHex: '#1D4ED8' },
  green: { id: 'green', name: 'Emerald Green', hex: '#10B981', num: 0x10B981, secondaryHex: '#059669' },
  yellow: { id: 'yellow', name: 'Canary Yellow', hex: '#FACC15', num: 0xFACC15, secondaryHex: '#EAB308' },
  purple: { id: 'purple', name: 'Neon Purple', hex: '#8B5CF6', num: 0x8B5CF6, secondaryHex: '#7C3AED' },
  orange: { id: 'orange', name: 'Blaze Orange', hex: '#F97316', num: 0xF97316, secondaryHex: '#EA580C' },
  cyan: { id: 'cyan', name: 'Electric Cyan', hex: '#06B6D4', num: 0x06B6D4, secondaryHex: '#0891B2' },
};

export type WeaponType = 'pistol' | 'rifle' | 'shotgun' | 'sniper' | 'rocket';

export interface WeaponConfig {
  id: WeaponType;
  name: string;
  colorHex: string;
  colorNum: number;
  damage: number;
  fireRate: number; // rounds per second
  magSize: number;
  reloadTime: number; // in seconds
  spread: number;
  bulletSpeed: number;
  range: number;
  pelletCount: number;
  isAutomatic: boolean;
  isProjectile: boolean;
  zoomFov: number; // Ads FOV (normal is 75)
  recoilKick: { pitch: number; yaw: number; z: number };
  description: string;
}

export type GameMode = 'ffa' | 'team' | 'survival' | 'practice';

export interface GameSettings {
  mouseSensitivity: number;
  touchSensitivity: number;
  fov: number;
  masterVolume: number;
  invertY: boolean;
  showFps: boolean;
  crosshairStyle: 'cross' | 'dot' | 'circle';
  showDamageNumbers: boolean;
  cameraTiltAmount: number; // Strafe camera roll and weapon canting multiplier (0 - 2.0)
}

export interface PlayerStats {
  kills: number;
  deaths: number;
  score: number;
  damageDealt: number;
  shotsFired: number;
  shotsHit: number;
  headshots: number;
}

export interface KillFeedEntry {
  id: string;
  killerName: string;
  killerColor: CharacterColor;
  victimName: string;
  victimColor: CharacterColor;
  weapon: WeaponType;
  isHeadshot: boolean;
  timestamp: number;
}

export interface DamageIndicator {
  id: string;
  damage: number;
  isHeadshot: boolean;
  x: number;
  y: number;
  color: string;
  opacity: number;
  life: number;
}

export interface HitMarkerState {
  active: boolean;
  isHeadshot: boolean;
  time: number;
}

export interface MapBlock {
  position: [number, number, number];
  size: [number, number, number];
  color: number;
  name?: string;
  isJumpPad?: boolean;
  jumpPower?: number;
}

export interface MapData {
  id: string;
  name: string;
  description: string;
  skyColor: number;
  groundColor: number;
  sunColor: number;
  blocks: MapBlock[];
  spawnPoints: [number, number, number][];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}
