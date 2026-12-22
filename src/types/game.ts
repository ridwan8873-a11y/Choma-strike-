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

export type GameMode =
  | 'ffa'
  | 'team'
  | 'ctf'
  | 'survival'
  | 'practice'
  | 'sector_domination'
  | 'sniper_duel'
  | 'battle_royale';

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

// =========================================
// BATTLE ROYALE + COMPETITIVE RANKED TYPES
// =========================================
export type BotDifficulty = 'easy' | 'normal' | 'hard';

export type LootRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type LootCategory =
  | 'assault_rifle'
  | 'smg'
  | 'shotgun'
  | 'sniper'
  | 'pistol'
  | 'ammo'
  | 'medkit'
  | 'armor'
  | 'grenade';

export interface BRWeaponLootMeta {
  weaponType: WeaponType;
  category: 'assault_rifle' | 'smg' | 'shotgun' | 'sniper' | 'pistol';
  displayName: string;
  rarity: LootRarity;
  damageMultiplier: number;
  fireRateMultiplier: number;
  spreadMultiplier: number;
  reloadMultiplier: number;
}

export interface LootItem {
  id: string;
  category: LootCategory;
  name: string;
  rarity: LootRarity;
  position: [number, number, number];
  quantity: number;
  weaponType?: WeaponType;
  isContainer?: boolean;
  opened?: boolean;
  pickedUp?: boolean;
}

export interface BRInventoryWeapon {
  id: string;
  weaponType: WeaponType;
  category: 'assault_rifle' | 'smg' | 'shotgun' | 'sniper' | 'pistol';
  displayName: string;
  rarity: LootRarity;
  damageMultiplier: number;
  fireRateMultiplier: number;
  spreadMultiplier: number;
  reloadMultiplier: number;
}

export interface BackpackState {
  maxSlots: number;
  usedSlots: number;
  weapons: BRInventoryWeapon[];
  activeWeaponIndex: number;
  ammoReserve: Record<WeaponType, number>;
  medkits: number;
  armorPlates: number;
  grenades: number;
}

export interface SafeZoneState {
  phase: number;
  maxPhases: number;
  centerX: number;
  centerZ: number;
  radius: number;
  nextCenterX: number;
  nextCenterZ: number;
  nextRadius: number;
  isShrinking: boolean;
  countdown: number; // seconds until next shrink OR shrink remaining
  damagePerSecond: number;
  playerOutsideZone: boolean;
}

export interface BRPOILabel {
  name: string;
  x: number;
  z: number;
}

export interface BREliminationBanner {
  id: string;
  victimName: string;
  victimIsBot: boolean;
  killerName: string;
  killerIsBot: boolean;
  cause: 'weapon' | 'grenade' | 'zone';
  timestamp: number;
}

export type BRDropPhase = 'plane' | 'freefall' | 'parachute' | 'grounded';

export interface BattleRoyaleState {
  aliveCount: number;
  totalPlayers: number;
  realPlayerCount: number;
  botCount: number;
  aliveRealPlayers: number;
  aliveBots: number;
  eliminations: number;
  damageDealt: number;
  survivalTime: number;
  matchTimer: number;
  armor: number;
  maxArmor: number;
  isHealing: boolean;
  healProgress: number; // 0..1
  safeZone: SafeZoneState;
  backpack: BackpackState;
  nearbyLoot: LootItem | null;
  lastElimination: BREliminationBanner | null;
  botDifficulty: BotDifficulty;
  matchActive: boolean;
  isVictory: boolean;
  placement: number;
  killerName: string | null;
  dropPhase: BRDropPhase;
  altitude: number;
  planeProgress: number; // 0..1
  hasWeapon: boolean;
}

export type BRRankTier =
  | 'Bronze'
  | 'Silver'
  | 'Gold'
  | 'Platinum'
  | 'Diamond'
  | 'Master'
  | 'Grandmaster'
  | 'Legendary';

export interface BRSeasonReward {
  id: string;
  minTier: BRRankTier;
  type: 'weapon_skin' | 'character_skin' | 'badge' | 'title' | 'coins';
  name: string;
  description: string;
  claimed?: boolean;
  unlocked?: boolean;
}

export interface BRSeasonConfig {
  seasonNumber: number;
  name: string;
  startDate: string; // ISO
  endDate: string; // ISO
  resetPolicy: 'soft_reset_2_tiers' | 'soft_reset_1_tier' | 'points_decay';
  resetDescription: string;
  rewards: BRSeasonReward[];
}

export interface BRMatchHistoryEntry {
  matchId: string;
  playedAt: number;
  placement: number;
  totalPlayers: number;
  realPlayerCount: number;
  botCount: number;
  eliminations: number;
  damageDealt: number;
  survivalTime: number;
  rpDelta: number;
  rpAfter: number;
  tierAfter: BRRankTier;
  divisionAfter: string;
  botDifficulty: BotDifficulty;
  antiBotFarmMultiplier: number;
  verifiedByServer: boolean;
}

export interface BRRankedProfile {
  playerId: string;
  playerName: string;
  seasonNumber: number;
  rp: number;
  tier: BRRankTier;
  division: string; // 'III' | 'II' | 'I' | ''
  highestRp: number;
  highestTier: BRRankTier;
  highestDivision: string;
  matchesPlayed: number;
  wins: number;
  top3Finishes: number;
  totalEliminations: number;
  totalDamageDealt: number;
  totalSurvivalTime: number;
  bestPlacement: number;
  claimedRewardIds: string[];
  matchHistory: BRMatchHistoryEntry[];
  updatedAt: number;
}

export interface BRMatchResult {
  matchId: string;
  isVictory: boolean;
  placement: number;
  totalPlayers: number;
  realPlayerCount: number;
  botCount: number;
  eliminations: number;
  damageDealt: number;
  survivalTime: number;
  killerName: string | null;
  rpBefore: number;
  rpAfter: number;
  rpDelta: number;
  tierBefore: BRRankTier;
  divisionBefore: string;
  tierAfter: BRRankTier;
  divisionAfter: string;
  progressToNext: number; // 0..1
  nextRankLabel: string;
  antiBotFarmApplied: boolean;
  antiBotFarmMultiplier: number;
  breakdown: {
    placementRp: number;
    eliminationRp: number;
    survivalRp: number;
    performanceBonus: number;
    tierPenalty: number;
  };
  verifiedByServer: boolean;
  newlyUnlockedRewards: BRSeasonReward[];
  botDifficulty: BotDifficulty;
}

export interface BRLeaderboardEntry {
  rank: number;
  playerId: string;
  playerName: string;
  rp: number;
  tier: BRRankTier;
  division: string;
  wins: number;
  eliminations: number;
  matchesPlayed: number;
  isCurrentPlayer?: boolean;
  isBot?: boolean;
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
  safeZone?: {
    centerX: number;
    centerZ: number;
    radius: number;
    nextCenterX: number;
    nextCenterZ: number;
    nextRadius: number;
    isShrinking: boolean;
    boundsSize: number;
  };
  poiLabels?: BRPOILabel[];
  nearbyLootDots?: { x: number; z: number; color: string }[];
  planeRoute?: {
    startX: number;
    startZ: number;
    endX: number;
    endZ: number;
    currentX: number;
    currentZ: number;
    yaw: number;
  };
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
