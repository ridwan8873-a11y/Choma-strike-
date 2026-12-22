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

export type CharacterSkinId =
  | 'default'
  | 'blue_soldier'
  | 'white_storm'
  | 'ninja_red'
  | 'king'
  | 'camo_soldier'
  | 'pumpkin'
  | 'astronaut';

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

export type GameMode = 'ffa' | 'team' | 'ctf' | 'survival' | 'practice' | 'sector_domination' | 'sniper_duel';

export type DominationTeam = 'invaders' | 'defenders';
export type FlagTeam = 'red' | 'blue';
export type FlagStatus = 'at_base' | 'carried' | 'dropped';

export interface CTFFlagInfo {
  team: FlagTeam;
  status: FlagStatus;
  carrierId: string | null;
  carrierName: string | null;
  position: [number, number, number];
  returnTimer: number;
}

export interface CTFNotification {
  id: string;
  title: string;
  subtitle: string;
  teamColor: 'red' | 'blue' | 'amber';
  timestamp: number;
}

export interface CTFState {
  redScore: number;
  blueScore: number;
  targetCaptures: number;
  timeRemaining: number;
  playerTeam: FlagTeam;
  playerCarryingFlag: FlagTeam | null;
  flags: Record<FlagTeam, CTFFlagInfo>;
  notification: CTFNotification | null;
}

export interface TeamScoreState {
  redScore: number;
  blueScore: number;
  targetKills: number;
  timeRemaining: number;
  playerTeam: FlagTeam;
}

export type SectorId = 'A' | 'B';

export type SectorOwner = 'defenders' | 'invaders';

export type SectorStatus =
  | 'defenders'
  | 'capturing'
  | 'contested'
  | 'invaders_holding'
  | 'decapping';

export interface SectorHUDInfo {
  id: SectorId;
  name: string;
  owner: SectorOwner;
  status: SectorStatus;
  captureProgress: number; // 0 (Defenders) to 100 (Invaders)
  holdTimer: number; // 30s countdown when owned by Invaders
  holdDuration: number; // 30
  invadersInZone: number;
  defendersInZone: number;
  position: [number, number, number];
  radius: number;
}

export interface SectorNotification {
  id: string;
  type: 'under_attack' | 'captured' | 'reclaimed' | 'prep' | 'combat_live';
  title: string;
  subtitle: string;
  sectorId?: SectorId;
  teamColor: 'red' | 'blue' | 'amber';
  timestamp: number;
}

export interface SectorDominationState {
  roundNumber: number;
  roundScores: {
    invaders: number;
    defenders: number;
  };
  phase: 'prep' | 'active' | 'round_end';
  prepTimeRemaining: number; // 10s
  roundTimeRemaining: number; // 180s (3 minutes)
  playerTeam: DominationTeam;
  sectors: SectorHUDInfo[];
  notification: SectorNotification | null;
  roundWinner: DominationTeam | null;
  roundEndReason: string;
}

export interface MinimapEntity {
  x: number;
  z: number;
  team: 'player' | 'invaders' | 'defenders' | 'enemy' | 'ally';
}

export interface MinimapSnapshot {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  entities: MinimapEntity[];
  sectors: {
    id: SectorId;
    x: number;
    z: number;
    radius: number;
    owner: SectorOwner;
    underAttack: boolean;
  }[];
  ctfFlags?: {
    team: FlagTeam;
    x: number;
    z: number;
    status: FlagStatus;
  }[];
}

export type TouchControlId =
  | 'joystick'
  | 'fire'
  | 'fireLeft'
  | 'jump'
  | 'crouch'
  | 'ads'
  | 'reload'
  | 'swap';

export interface TouchButtonLayout {
  x: number; // 0..100 percentage of viewport width
  y: number; // 0..100 percentage of viewport height
  scale: number; // 0.65..1.6
  opacity: number; // 0.35..1.0
  visible?: boolean;
}

export interface KeyBindings {
  forward: string;
  backward: string;
  left: string;
  right: string;
  jump: string;
  sprint: string;
  crouch: string;
  reload: string;
  weapon1: string;
  weapon2: string;
  weapon3: string;
  weapon4: string;
  weapon5: string;
}

export interface CustomControlsConfig {
  touchLayout: Record<TouchControlId, TouchButtonLayout>;
  keyBindings: KeyBindings;
  leftFireEnabled: boolean;
  touchLayoutVersion?: number;
}

export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra';
export type ShadowQuality = 'off' | 'low' | 'medium' | 'high';
export type TextureQuality = 'low' | 'medium' | 'high';
export type FpsLimit = 30 | 60 | 90;
export type LanguageCode = 'en' | 'id';

export interface GameSettings {
  mouseSensitivity: number;
  touchSensitivity: number;
  adsSensitivity: number;
  scopeSensitivity: number;
  verticalSensitivity: number;
  fov: number;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  weaponVolume: number;
  uiVolume: number;
  isMuted?: boolean;
  invertY: boolean;
  showFps: boolean;
  crosshairStyle: 'cross' | 'dot' | 'circle';
  showDamageNumbers: boolean;
  showHitMarker: boolean;
  showKillFeed: boolean;
  autoReload: boolean;
  leftHandedMode: boolean;
  cameraTiltAmount: number; // Strafe camera roll and weapon canting multiplier (0 - 2.0)
  mobileAutoAim?: boolean; // Smart magnetic aim assist for touch / Android devices
  graphicsQuality: GraphicsPreset;
  resolutionScale: number; // 0.5 .. 1.25
  shadowQuality: ShadowQuality;
  textureQuality: TextureQuality;
  antiAliasing: boolean;
  vsync: boolean;
  fpsLimit: FpsLimit;
  language: LanguageCode;
  customControls?: CustomControlsConfig;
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
  noCollision?: boolean;
  bulletPassable?: boolean;
  opacity?: number;
}

export interface SectorPlacement {
  id: SectorId;
  name: string;
  position: [number, number, number]; // Ground/platform center of capture zone
  markerHeight: number; // Height of floating Sector A/B marker above building
  radius: number;
}

export interface MapSectorConfig {
  invadersSpawns: [number, number, number][];
  defendersSpawns: [number, number, number][];
  sectors: [SectorPlacement, SectorPlacement];
}

export interface MapData {
  id: string;
  name: string;
  description: string;
  skyColor: number;
  groundColor: number;
  sunColor: number;
  abyssFloorY?: number;
  blocks: MapBlock[];
  spawnPoints: [number, number, number][];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  sectorConfig: MapSectorConfig;
}
