import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { soundEngine } from '../audio/SoundEngine';
import {
  BackpackState,
  BattleRoyaleState,
  BotDifficulty,
  BRDropPhase,
  BREliminationBanner,
  CharacterColor,
  CTFState,
  DamageIndicator,
  DominationTeam,
  FlagTeam,
  GameMode,
  GameSettings,
  HitMarkerState,
  KillFeedEntry,
  LootItem,
  MinimapSnapshot,
  PlayerStats,
  SectorDominationState,
  TeamScoreState,
  WeaponType,
} from '../types/game';
import {
  BattleRoyaleDropPlane,
  createParachuteCanopy,
  disposeParachuteCanopy,
} from './battleRoyaleDrop';
import {
  BattleRoyaleLootManager,
  createStarterBackpack,
  createWeaponInventoryEntry,
  isWeaponCategory,
  LOOT_RARITIES,
} from './battleRoyaleLoot';
import { BR_POI_LABELS } from './battleRoyaleMap';
import { BattleRoyaleZoneManager } from './battleRoyaleZone';
import { BotEntity, BotManager } from './botAI';
import { CaptureTheFlagManager } from './captureTheFlag';
import { createEliminationRagdoll, RagdollPart } from './character';
import { DEFAULT_KEY_BINDINGS } from './controlsConfig';
import { RocketTarget, VisualEffectsSystem } from './effects';
import { loadEventState } from './eventSystem';
import { clampSettingsForDevice } from './hardwareProfile';
import { MAPS } from './maps';
import { PhysicsEngine } from './physics';
import { SectorDominationManager } from './sectorDomination';
import { ExplosiveCar, ExplosiveVehicleManager } from './vehicles';
import {
  createWeaponModel,
  updateLegendaryAwpAnimation,
  updateLegendaryPistolAnimation,
  updateLegendaryRifleAnimation,
  updateLegendaryRocketAnimation,
  updateLegendaryShotgunAnimation,
  WEAPON_CONFIGS,
} from './weapons';

export interface GameEngineCallbacks {
  onStatsUpdate: (stats: PlayerStats) => void;
  onHealthUpdate: (health: number, maxHealth: number) => void;
  onAmmoUpdate: (ammo: number, magSize: number, isReloading: boolean, reloadProgress?: number) => void;
  onWeaponChange: (weapon: WeaponType) => void;
  onKillFeed: (entry: KillFeedEntry) => void;
  onHitMarker: (hit: HitMarkerState) => void;
  onMatchEnd: (victory: boolean, stats: PlayerStats) => void;
  onDamageIndicatorsUpdate: (indicators: DamageIndicator[]) => void;
  onDeathStateUpdate?: (
    isDead: boolean,
    countdown: number,
    killerName: string,
    killerColor: CharacterColor,
    weapon?: WeaponType
  ) => void;
  onSectorDominationUpdate?: (state: SectorDominationState) => void;
  onCTFUpdate?: (state: CTFState) => void;
  onTeamScoreUpdate?: (state: TeamScoreState) => void;
  onBattleRoyaleUpdate?: (state: BattleRoyaleState) => void;
  onBattleRoyaleEnd?: (info: {
    victory: boolean;
    placement: number;
    totalPlayers: number;
    realPlayerCount: number;
    botCount: number;
    eliminations: number;
    damageDealt: number;
    survivalTime: number;
    killerName: string | null;
    botDifficulty: BotDifficulty;
  }) => void;
  onBRInventoryToggle?: () => void;
  onAutoAimLock?: (locked: boolean) => void;
  onMinimapUpdate?: (snapshot: MinimapSnapshot) => void;
  onCrouchChange?: (crouching: boolean) => void;
  onAdsChange?: (isAds: boolean) => void;
  onFpsUpdate?: (fps: number) => void;
}

function createEmptyStats(): PlayerStats {
  return {
    kills: 0,
    deaths: 0,
    score: 0,
    damageDealt: 0,
    shotsFired: 0,
    shotsHit: 0,
    headshots: 0,
  };
}

export class GameEngine {
  private container: HTMLElement;
  private callbacks: GameEngineCallbacks;

  // Three.js Core
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private clock: THREE.Clock;
  private frameId: number = 0;
  private isDestroyed: boolean = false;

  // [Bug #5 & #8] Menyimpan daftar mesh blok peta khusus untuk raycast & cleanup
  private mapMeshes: THREE.Mesh[] = [];

  // Subsystems
  private physics: PhysicsEngine;
  private vfx: VisualEffectsSystem;
  private botManager: BotManager;
  private sectorManager: SectorDominationManager | null = null;
  private ctfManager: CaptureTheFlagManager | null = null;
  private vehicleManager: ExplosiveVehicleManager | null = null;
  private brLootManager: BattleRoyaleLootManager | null = null;
  private brZoneManager: BattleRoyaleZoneManager | null = null;
  private brDropPlane: BattleRoyaleDropPlane | null = null;
  private brPlayerParachute: THREE.Group | null = null;
  private decorativeMeshes: THREE.Mesh[] = [];

  // Battle Royale Runtime State
  private brBotDifficulty: BotDifficulty = 'normal';
  private brDropPhase: BRDropPhase = 'grounded';
  private brPlaneCamYaw: number = 0;
  private brPlaneCamPitch: number = -0.38;
  private brDropSwirlTime: number = 0;
  private brAutoLootTimer: number = 0;
  private brBackpack: BackpackState = createStarterBackpack();
  private brArmor: number = 0;
  private brMaxArmor: number = 100;
  private brIsHealing: boolean = false;
  private brHealTimer: number = 0;
  private brHealDuration: number = 2.2;
  private brMatchTimer: number = 0;
  private brHudTimer: number = 0;
  private brZoneDmgAccum: number = 0;
  private brLastElimination: BREliminationBanner | null = null;
  private brKillerName: string | null = null;
  private brPlacement: number = 10;
  private brTotalPlayers: number = 10;
  private brActiveGrenades: {
    mesh: THREE.Mesh;
    pos: THREE.Vector3;
    vel: THREE.Vector3;
    fuse: number;
  }[] = [];

  // Game Configuration
  private currentMapId: string = 'prism';
  private gameMode: GameMode = 'ffa';
  private playerColor: CharacterColor = 'cyan';
  private dominationTeam: DominationTeam = 'invaders';
  private flagTeam: FlagTeam = 'red';
  private teamScores = { red: 0, blue: 0 };
  private teamTargetKills: number = 25;
  private teamHudTimer: number = 0;
  private lastAutoAimLocked: boolean = false;
  private abyssFloorY: number = 0;
  private settings: GameSettings;
  private sunLight: THREE.DirectionalLight | null = null;
  private fillLight: THREE.DirectionalLight | null = null;
  private fpsSampleFrames: number = 0;
  private fpsSampleStart: number = 0;

  // Player State
  public playerHealth: number = 100;
  public playerMaxHealth: number = 100;
  public isPlayerAlive: boolean = true;
  private playerPos: THREE.Vector3 = new THREE.Vector3(0, 1.65, 0);
  private playerVel: THREE.Vector3 = new THREE.Vector3(0, 0, 0);
  private playerYaw: number = 0;
  private playerPitch: number = 0;
  private isGrounded: boolean = true;
  private isCrouching: boolean = false;
  private currentEyeHeight: number = 1.55;
  private playerSpawnProtectionTimer: number = 0;
  private deathTimer: number = 0;
  private killerInfo: { name: string; color: CharacterColor; weapon: WeaponType } | null = null;
  private respawnTimeoutId: number | null = null;
  private minimapSyncTimer: number = 0;

  // First-Person Weapon Viewmodel
  private activeWeapon: WeaponType = 'rifle';
  private currentAmmo: Record<WeaponType, number> = {
    pistol: 15,
    rifle: 30,
    shotgun: 8,
    sniper: 5,
    rocket: 3,
  };
  private isReloading: boolean = false;
  private reloadTimer: number = 0;
  private fireTimer: number = 0;
  private isAimingDownSights: boolean = false;
  private weaponRig: THREE.Group = new THREE.Group();
  private weaponModels: Partial<Record<WeaponType, THREE.Group>> = {};
  private recoilPitch: number = 0;
  private recoilYaw: number = 0;
  private recoilZ: number = 0;
  private recoilRoll: number = 0;
  private cameraRoll: number = 0;
  private weaponSwayYaw: number = 0;
  private weaponSwayPitch: number = 0;
  private weaponSwayRoll: number = 0;
  private mouseDeltaX: number = 0;
  private mouseDeltaY: number = 0;
  private currentStrafeFactor: number = 0;
  private weaponBobTime: number = 0;
  private hasLegendaryAwp: boolean = false;
  private hasLegendaryRifle: boolean = false;
  private hasLegendaryPistol: boolean = false;
  private hasLegendaryShotgun: boolean = false;
  private hasLegendaryRocket: boolean = false;
  private rifleHeat: number = 0;
  private pistolVenom: number = 0;
  private pistolSlideKick: number = 0;
  private shotgunFrost: number = 0;
  private shotgunPumpPulse: number = 0;
  private rocketCharge: number = 0;
  private rocketFirePulse: number = 0;
  private legendaryOverdrive: number = 0;
  private legendaryElapsed: number = 0;
  private envTexture: THREE.Texture | null = null;
  private muzzleLight: THREE.PointLight | null = null;
  private muzzleLightTimer: number = 0;
  private legendaryAuraLight: THREE.PointLight | null = null;
  private blastShakeTimer: number = 0;
  private playerLaunchTimer: number = 0;

  // Elimination Ragdolls
  private activeRagdolls: RagdollPart[] = [];

  // Match State
  private matchTimeRemaining: number = 300; // 5 minutes
  private targetKills: number = 20;
  private isMatchOver: boolean = false; // [Bug #3] Flag agar endMatch hanya berjalan sekali
  private isPaused: boolean = false; // [Bug #4] Status pause engine
  private isContextLost: boolean = false;
  private isSoftwareGl: boolean = false;
  private lastDamageIndicatorCount: number = 0;
  private stats: PlayerStats = createEmptyStats();

  // Input State
  private keys: Record<string, boolean> = {};
  private isPointerLocked: boolean = false;
  private isTouchDevice: boolean = false;
  private lastTouchTime: number = 0;
  private lastMousePos: { x: number; y: number } = { x: 0, y: 0 };
  public isMouseDown: boolean = false;
  public mobileMove: { x: number; y: number } = { x: 0, y: 0 };
  public mobileLook: { x: number; y: number } = { x: 0, y: 0 };
  public isMobileFiring: boolean = false;

  constructor(
    container: HTMLElement,
    callbacks: GameEngineCallbacks,
    settings: GameSettings,
    initialMap: string = 'prism',
    gameMode: GameMode = 'ffa',
    playerColor: CharacterColor = 'cyan',
    dominationTeam: DominationTeam = 'invaders',
    botDifficulty: BotDifficulty = 'normal'
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.settings = settings;
    this.currentMapId = gameMode === 'battle_royale' ? 'chroma_island' : initialMap;
    this.gameMode = gameMode;
    this.dominationTeam = dominationTeam;
    this.brBotDifficulty = botDifficulty;
    this.flagTeam =
      gameMode === 'team' || gameMode === 'ctf'
        ? playerColor === 'blue'
          ? 'blue'
          : 'red'
        : 'red';
    this.playerColor =
      gameMode === 'sector_domination'
        ? dominationTeam === 'invaders'
          ? 'red'
          : 'blue'
        : gameMode === 'team' || gameMode === 'ctf'
          ? this.flagTeam
          : playerColor;
    this.isTouchDevice =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0);

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      settings.fov,
      width / height,
      0.1,
      gameMode === 'battle_royale' ? 560 : 400
    );

    // Avoid creating & destroying an extra temporary WebGL2 context (can trigger GPU/Chromium crashes on mobile)
    this.renderer = new THREE.WebGLRenderer({
      antialias: Boolean(settings.antiAliasing ?? !this.isTouchDevice),
      powerPreference: 'high-performance',
    });

    try {
      const gl = this.renderer.getContext();
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || '');
      this.isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      this.isSoftwareGl = false;
    }

    this.settings = clampSettingsForDevice(settings, this.isSoftwareGl);
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;

    // Attach to mount container with crisp saturated arcade contrast
    container.innerHTML = '';
    this.renderer.domElement.style.filter = 'contrast(1.06) saturate(1.12)';
    container.appendChild(this.renderer.domElement);

    this.clock = new THREE.Clock();
    this.physics = new PhysicsEngine();
    this.vfx = new VisualEffectsSystem(this.scene);
    this.botManager = new BotManager(this.scene, this.physics);

    this.initScene();
    this.applyGraphicsSettings();
    this.initWeaponRig();
    this.initEventListeners();
    this.startMatch();
    this.startLoop();
  }

  /**
   * Initializes vibrant, high-contrast lighting and builds the colorful geometric 3D map
   */
  private initScene(): void {
    const map = MAPS[this.currentMapId] || MAPS.prism;

    const isBR = this.gameMode === 'battle_royale';
    this.scene.background = new THREE.Color(map.skyColor);
    // Push horizon fog back so the active arena (and aerial plane drop) stays vivid and clear
    this.scene.fog = new THREE.Fog(map.skyColor, isBR ? 140 : 95, isBR ? 460 : 340);

    // 1. Ambient Light - restrained so shadows stay rich and geometric facets pop
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.28);
    this.scene.add(ambientLight);

    // 2. Hemisphere Light - sky tone above + deeper ground bounce for strong color contrast
    const hemiLight = new THREE.HemisphereLight(map.skyColor, 0x1e293b, 0.48);
    this.scene.add(hemiLight);

    // 3. Sun Key Light - warm crisp sunlight creating vibrant highlights
    const dirLight = new THREE.DirectionalLight(map.sunColor, 1.15);
    dirLight.position.set(isBR ? 65 : 35, isBR ? 115 : 65, isBR ? 55 : 30);
    const sc = isBR ? 115 : 48;
    dirLight.shadow.camera.left = -sc;
    dirLight.shadow.camera.right = sc;
    dirLight.shadow.camera.top = sc;
    dirLight.shadow.camera.bottom = -sc;
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = isBR ? 280 : 165;
    dirLight.shadow.bias = -0.0008;
    this.sunLight = dirLight;
    this.scene.add(dirLight);

    // 4. Fill Rim Light - subtle opposite sky-blue rim light for silhouette separation
    const fillLight = new THREE.DirectionalLight(0x38bdf8, 0.35);
    fillLight.position.set(-35, 45, -30);
    this.fillLight = fillLight;
    this.scene.add(fillLight);

    // 5. Studio Environment Map so PBR metallic skins (brushed gold / obsidian Legendary AWP) gleam cleanly
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const roomEnv = new RoomEnvironment();
      this.envTexture = pmrem.fromScene(roomEnv, 0.04).texture;
      this.scene.environment = this.envTexture;
      this.scene.environmentIntensity = 0.55;
      roomEnv.dispose();
      pmrem.dispose();
    } catch {
      // Fallback gracefully if PMREM fails
    }

    // Build procedural 3D map blocks with clean solid colors
    this.vehicleManager = new ExplosiveVehicleManager(this.scene);
    this.vehicleManager.spawnCarsForMap(this.currentMapId);

    this.abyssFloorY = map.abyssFloorY ?? 0;
    this.physics.setFloorClampY(this.abyssFloorY);
    this.physics.setMapBlocks([...map.blocks, ...this.vehicleManager.getColliderBlocks()]);
    this.botManager.setWaypoints(map.spawnPoints);
    this.mapMeshes = [];
    this.decorativeMeshes = [];

    map.blocks.forEach((b) => {
      const geo = new THREE.BoxGeometry(b.size[0], b.size[1], b.size[2]);
      const isTransparent = b.opacity !== undefined && b.opacity < 1;
      const mat = new THREE.MeshLambertMaterial({
        color: b.color,
        flatShading: true,
        transparent: isTransparent,
        opacity: b.opacity ?? 1,
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(b.position[0], b.position[1], b.position[2]);
      mesh.receiveShadow = !b.noCollision && !b.bulletPassable;
      mesh.castShadow = !b.noCollision && !b.bulletPassable;
      mesh.name = b.name || 'Block';
      mesh.userData = { isJumpPad: b.isJumpPad };

      this.scene.add(mesh);
      // [Bug #5] Hanya blok solid yang masuk ke raycast tembakan (kaca/air/penghalang kaca ditembus peluru)
      if (b.noCollision || b.bulletPassable) {
        this.decorativeMeshes.push(mesh);
      } else {
        this.mapMeshes.push(mesh);
      }
    });

    if (this.gameMode === 'sector_domination') {
      this.sectorManager = new SectorDominationManager(
        this.scene,
        map.sectorConfig,
        this.dominationTeam
      );
    } else if (this.gameMode === 'ctf') {
      this.ctfManager = new CaptureTheFlagManager(
        this.scene,
        map.sectorConfig,
        this.flagTeam
      );
    }
  }

  private applyGraphicsSettings(): void {
    const safe = clampSettingsForDevice(this.settings, this.isSoftwareGl);
    this.settings = safe;

    // 1. Resolution Scale + Pixel Ratio (guarded for low-end/software GL)
    const baseCap = this.isSoftwareGl ? 1 : this.isTouchDevice ? 1.5 : 2;
    const rawScale = safe.resolutionScale ?? 1.0;
    const qualityCap =
      safe.graphicsQuality === 'low'
        ? 0.85
        : safe.graphicsQuality === 'medium'
          ? 1.05
          : safe.graphicsQuality === 'high'
            ? 1.25
            : 1.5;
    const effectiveScale = Math.min(rawScale, qualityCap);
    const aaDprBoost = safe.antiAliasing && !this.isSoftwareGl ? 1.0 : 0.96;
    const targetDpr = Math.max(
      0.5,
      Math.min(baseCap, (window.devicePixelRatio || 1) * effectiveScale * aaDprBoost)
    );
    this.renderer.setPixelRatio(targetDpr);

    // 2. Shadow Quality
    const shadow = this.isSoftwareGl ? 'off' : safe.shadowQuality ?? 'medium';
    if (shadow === 'off') {
      this.renderer.shadowMap.enabled = false;
      if (this.sunLight) this.sunLight.castShadow = false;
    } else {
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type =
        shadow === 'high' ? THREE.PCFSoftShadowMap : THREE.BasicShadowMap;
      if (this.sunLight) {
        this.sunLight.castShadow = true;
        const size = shadow === 'high' ? 2048 : shadow === 'medium' ? 1024 : 512;
        if (this.sunLight.shadow.mapSize.x !== size) {
          this.sunLight.shadow.mapSize.set(size, size);
          this.sunLight.shadow.map?.dispose();
          this.sunLight.shadow.map = null;
        }
        this.sunLight.shadow.needsUpdate = true;
      }
      this.renderer.shadowMap.needsUpdate = true;
    }

    // 3. Texture & Lighting Fidelity
    const texQ = safe.textureQuality ?? 'high';
    this.scene.environmentIntensity =
      texQ === 'low' ? 0.18 : texQ === 'medium' ? 0.36 : 0.58;
    if (this.fillLight) {
      this.fillLight.intensity = texQ === 'low' ? 0.15 : texQ === 'medium' ? 0.28 : 0.38;
    }
    this.renderer.domElement.style.imageRendering =
      texQ === 'low' && effectiveScale < 0.85 ? 'pixelated' : 'auto';
  }

  /**
   * Builds first-person weapon viewmodel attached directly to camera
   */
  private initWeaponRig(): void {
    const evState = loadEventState();
    if (this.gameMode === 'sniper_duel') {
      this.activeWeapon = 'sniper';
    } else if (evState.equippedWeapon && WEAPON_CONFIGS[evState.equippedWeapon]) {
      this.activeWeapon = evState.equippedWeapon;
    }

    this.weaponRig = new THREE.Group();
    this.camera.add(this.weaponRig);
    this.scene.add(this.camera);

    // Build each geometric weapon
    const prismEquipped = evState.equippedPrismSkin;
    this.hasLegendaryAwp = evState.equippedLegendaryAwp;
    this.hasLegendaryRifle = evState.equippedLegendaryRifle;
    this.hasLegendaryPistol = evState.equippedLegendaryPistol;
    this.hasLegendaryShotgun = evState.equippedLegendaryShotgun;
    this.hasLegendaryRocket = evState.equippedLegendaryRocket;
    const weaponTypes: WeaponType[] = ['pistol', 'rifle', 'shotgun', 'sniper', 'rocket'];
    weaponTypes.forEach((type) => {
      const model = createWeaponModel(
        type,
        type === 'rifle' && prismEquipped && !this.hasLegendaryRifle,
        type === 'sniper' && this.hasLegendaryAwp,
        type === 'rifle' && this.hasLegendaryRifle,
        type === 'pistol' && this.hasLegendaryPistol,
        type === 'shotgun' && this.hasLegendaryShotgun,
        type === 'rocket' && this.hasLegendaryRocket
      );
      model.visible = type === this.activeWeapon;
      this.weaponModels[type] = model;
      this.weaponRig.add(model);
    });

    // Default hipfire position
    this.weaponRig.position.set(0.24, -0.22, -0.45);

    // Dedicated viewmodel light so the active weapon stays crisp without overexposing gold/colors
    const viewmodelLight = new THREE.DirectionalLight(0xffffff, 0.36);
    viewmodelLight.position.set(0.4, 0.5, 0.8);
    this.camera.add(viewmodelLight);

    // Dynamic fiery muzzle flash point light illuminating barrel & nearby walls
    this.muzzleLight = new THREE.PointLight(0xff8800, 0, 9.5);
    this.muzzleLight.position.set(0.22, -0.04, -1.05);
    this.camera.add(this.muzzleLight);

    // Live shifting aura light when wielding the Legendary Celestial Sovereign AWP
    this.legendaryAuraLight = new THREE.PointLight(0x06b6d4, 0, 6.0);
    this.legendaryAuraLight.position.set(0.24, -0.08, -0.78);
    this.camera.add(this.legendaryAuraLight);
  }

  private refreshRifleSkin(): void {
    if (!this.weaponRig) return;
    const evState = loadEventState();
    const prismEquipped = evState.equippedPrismSkin;
    const legendaryEquipped = evState.equippedLegendaryAwp;
    const legendaryRifleEquipped = evState.equippedLegendaryRifle;
    const legendaryPistolEquipped = evState.equippedLegendaryPistol;
    const legendaryShotgunEquipped = evState.equippedLegendaryShotgun;
    const legendaryRocketEquipped = evState.equippedLegendaryRocket;
    this.hasLegendaryAwp = legendaryEquipped;
    this.hasLegendaryRifle = legendaryRifleEquipped;
    this.hasLegendaryPistol = legendaryPistolEquipped;
    this.hasLegendaryShotgun = legendaryShotgunEquipped;
    this.hasLegendaryRocket = legendaryRocketEquipped;

    const existingRifle = this.weaponModels.rifle;
    if (existingRifle) {
      this.weaponRig.remove(existingRifle);
    }
    const updatedRifle = createWeaponModel(
      'rifle',
      prismEquipped && !legendaryRifleEquipped,
      false,
      legendaryRifleEquipped,
      false,
      false,
      false
    );
    updatedRifle.visible = this.activeWeapon === 'rifle';
    this.weaponModels.rifle = updatedRifle;
    this.weaponRig.add(updatedRifle);

    const existingSniper = this.weaponModels.sniper;
    if (existingSniper) {
      this.weaponRig.remove(existingSniper);
    }
    const updatedSniper = createWeaponModel('sniper', false, legendaryEquipped, false, false, false, false);
    updatedSniper.visible = this.activeWeapon === 'sniper';
    this.weaponModels.sniper = updatedSniper;
    this.weaponRig.add(updatedSniper);

    const existingPistol = this.weaponModels.pistol;
    if (existingPistol) {
      this.weaponRig.remove(existingPistol);
    }
    const updatedPistol = createWeaponModel('pistol', false, false, false, legendaryPistolEquipped, false, false);
    updatedPistol.visible = this.activeWeapon === 'pistol';
    this.weaponModels.pistol = updatedPistol;
    this.weaponRig.add(updatedPistol);

    const existingShotgun = this.weaponModels.shotgun;
    if (existingShotgun) {
      this.weaponRig.remove(existingShotgun);
    }
    const updatedShotgun = createWeaponModel('shotgun', false, false, false, false, legendaryShotgunEquipped, false);
    updatedShotgun.visible = this.activeWeapon === 'shotgun';
    this.weaponModels.shotgun = updatedShotgun;
    this.weaponRig.add(updatedShotgun);

    const existingRocket = this.weaponModels.rocket;
    if (existingRocket) {
      this.weaponRig.remove(existingRocket);
    }
    const updatedRocket = createWeaponModel('rocket', false, false, false, false, false, legendaryRocketEquipped);
    updatedRocket.visible = this.activeWeapon === 'rocket';
    this.weaponModels.rocket = updatedRocket;
    this.weaponRig.add(updatedRocket);
  }

  private initEventListeners(): void {
    // Keyboard handlers
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    // Track actual touch interaction so hybrid laptops with touchscreens still work with mouse
    window.addEventListener('touchstart', this.handleTouchActivity, { passive: true });

    // Mouse handlers (only on canvas for mousedown so HUD/Mobile UI clicks don't trigger pointer lock)
    this.renderer.domElement.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('wheel', this.handleWheel);

    // Pointer Lock state listeners
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    document.addEventListener('pointerlockerror', this.handlePointerLockError);

    // WebGL context loss resilience
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    // Window resize
    window.addEventListener('resize', this.handleResize);
  }

  private handleTouchActivity = (): void => {
    this.lastTouchTime = performance.now();
  };

  private getKeyBindings() {
    return this.settings.customControls?.keyBindings || DEFAULT_KEY_BINDINGS;
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (this.isPaused || this.isMatchOver) return;
    this.keys[e.code] = true;
    const kb = this.getKeyBindings();

    // Weapon slots
    if (e.code === kb.weapon1) this.switchWeapon('rifle');
    if (e.code === kb.weapon2) this.switchWeapon('pistol');
    if (e.code === kb.weapon3) this.switchWeapon('shotgun');
    if (e.code === kb.weapon4) this.switchWeapon('sniper');
    if (e.code === kb.weapon5) this.switchWeapon('rocket');

    if (e.code === kb.reload) {
      this.reload();
    }

    if (e.code === kb.crouch || e.code === 'ControlLeft') {
      if (!this.isCrouching) {
        this.isCrouching = true;
        this.callbacks.onCrouchChange?.(true);
      }
    }

    if (this.gameMode === 'battle_royale') {
      if (this.brDropPhase === 'plane' && (e.code === 'Space' || e.code === 'KeyF')) {
        e.preventDefault();
        this.jumpFromPlane();
        return;
      }
      if (this.brDropPhase === 'freefall' && (e.code === 'Space' || e.code === 'KeyF')) {
        e.preventDefault();
        this.deployParachute();
        return;
      }
      if (e.code === 'KeyE') this.pickupNearbyLoot();
      if (e.code === 'KeyG') this.throwGrenade();
      if (e.code === 'KeyH') this.useMedkit();
      if (e.code === 'KeyB' || e.code === 'Tab') {
        e.preventDefault();
        this.callbacks.onBRInventoryToggle?.();
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
    const kb = this.getKeyBindings();
    if (e.code === kb.crouch || e.code === 'ControlLeft') {
      if (this.isCrouching) {
        this.isCrouching = false;
        this.callbacks.onCrouchChange?.(false);
      }
    }
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (this.isPaused || this.isMatchOver) return;
    if (e.target !== this.renderer.domElement) return;
    // Ignore synthetic mouse events generated right after touch
    if (performance.now() - this.lastTouchTime < 500) return;

    this.lastMousePos = { x: e.clientX, y: e.clientY };

    // During BR airborne phases, drag freely rotates camera without forcing pointer lock or shooting
    if (this.gameMode === 'battle_royale' && this.brDropPhase !== 'grounded') {
      if (e.button === 0 || e.button === 2) {
        this.isMouseDown = true;
      }
      return;
    }

    if (!this.isPointerLocked) {
      this.requestPointerLock();
    }

    if (e.button === 0) {
      // Left click: Fire (works both with pointer lock and unlocked drag-to-look fallback)
      this.isMouseDown = true;
      this.tryShoot();
    } else if (e.button === 2) {
      // Right click: Aim Down Sights (ADS)
      e.preventDefault();
      this.isAimingDownSights = true;
      this.callbacks.onAdsChange?.(true);
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.isMouseDown = false;
    } else if (e.button === 2) {
      this.isMouseDown = false;
      this.isAimingDownSights = false;
      this.callbacks.onAdsChange?.(false);
    }
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (this.isPaused || this.isMatchOver) return;
    if (performance.now() - this.lastTouchTime < 500) return;

    let moveX = 0;
    let moveY = 0;

    if (this.isPointerLocked) {
      moveX = e.movementX;
      moveY = e.movementY;
    } else if (this.isMouseDown) {
      // Fallback drag-to-look when pointer lock is unavailable/blocked
      moveX = e.clientX - this.lastMousePos.x;
      moveY = e.clientY - this.lastMousePos.y;
      this.lastMousePos = { x: e.clientX, y: e.clientY };
    } else {
      return;
    }

    this.mouseDeltaX += moveX;
    this.mouseDeltaY += moveY;

    const sensScale = this.getLookSensitivityMultiplier();
    const sens = this.settings.mouseSensitivity * 0.0022 * sensScale;
    const yMultiplier = (this.settings.invertY ? -1 : 1) * (this.settings.verticalSensitivity ?? 1.0);

    if (this.gameMode === 'battle_royale' && this.brDropPhase === 'plane') {
      this.brPlaneCamYaw -= moveX * sens * 1.45;
      this.brPlaneCamPitch = THREE.MathUtils.clamp(
        this.brPlaneCamPitch - moveY * sens * yMultiplier * 1.35,
        -1.35,
        0.32
      );
      return;
    }

    this.playerYaw -= moveX * sens;
    this.playerPitch -= moveY * sens * yMultiplier;

    // Clamp pitch between straight down and straight up
    this.playerPitch = Math.max(-Math.PI / 2.1, Math.min(Math.PI / 2.1, this.playerPitch));
  };

  private getLookSensitivityMultiplier(): number {
    if (!this.isAimingDownSights) return 1.0;
    if (this.activeWeapon === 'sniper') {
      return this.settings.scopeSensitivity ?? 0.55;
    }
    return this.settings.adsSensitivity ?? 0.75;
  }

  private handleWheel = (e: WheelEvent): void => {
    if (this.isPaused || this.isMatchOver || this.gameMode === 'sniper_duel') return;
    if (this.gameMode === 'battle_royale') {
      if (this.brDropPhase !== 'grounded' || this.brBackpack.weapons.length <= 1) return;
      const len = this.brBackpack.weapons.length;
      const nextIdx =
        e.deltaY > 0
          ? (this.brBackpack.activeWeaponIndex + 1) % len
          : (this.brBackpack.activeWeaponIndex - 1 + len) % len;
      this.equipBRWeaponSlot(nextIdx);
      return;
    }
    const weapons: WeaponType[] = ['rifle', 'pistol', 'shotgun', 'sniper', 'rocket'];
    const idx = weapons.indexOf(this.activeWeapon);
    if (e.deltaY > 0) {
      const nextIdx = (idx + 1) % weapons.length;
      this.switchWeapon(weapons[nextIdx]);
    } else {
      const prevIdx = (idx - 1 + weapons.length) % weapons.length;
      this.switchWeapon(weapons[prevIdx]);
    }
  };

  private handlePointerLockChange = (): void => {
    this.isPointerLocked = document.pointerLockElement === this.renderer.domElement;
  };

  private handlePointerLockError = (): void => {
    this.isPointerLocked = false;
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.isContextLost = true;
  };

  private handleContextRestored = (): void => {
    this.isContextLost = false;
    this.clock.getDelta();
  };

  private handleResize = (): void => {
    if (!this.container || this.isDestroyed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  public requestPointerLock(): void {
    if (this.isDestroyed || this.isPaused) return;
    if (performance.now() - this.lastTouchTime < 500) return;
    try {
      const maybePromise = this.renderer.domElement.requestPointerLock() as unknown as
        | Promise<void>
        | undefined;
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {});
      }
    } catch {
      // Ignored
    }
  }

  public exitPointerLock(): void {
    try {
      if (document.pointerLockElement && document.exitPointerLock) {
        document.exitPointerLock();
      }
    } catch {
      // Ignored
    }
  }

  public addMobileLook(dx: number, dy: number): void {
    this.mobileLook.x += dx;
    this.mobileLook.y += dy;
  }

  public setMobileFiring(firing: boolean): void {
    const wasFiring = this.isMobileFiring;
    this.isMobileFiring = firing;
    if (firing && !wasFiring) {
      this.tryShoot();
    }
  }

  public triggerJump(): void {
    if (this.isPaused || this.isMatchOver || !this.isPlayerAlive) return;
    if (this.isGrounded) {
      if (this.isCrouching) {
        this.isCrouching = false;
        this.callbacks.onCrouchChange?.(false);
      }
      this.playerVel.y = 10.5;
      this.isGrounded = false;
      soundEngine.playJump();
    }
  }

  public setCrouching(crouching: boolean): void {
    if (this.isCrouching !== crouching) {
      this.isCrouching = crouching;
      this.callbacks.onCrouchChange?.(crouching);
    }
  }

  /**
   * [Bug #4] Pause / resume kontrol agar timer & bot berhenti saat menu pause aktif,
   * dan Clock di-reset saat resume sehingga tidak ada lonjakan delta.
   */
  public setPaused(paused: boolean): void {
    this.isPaused = paused;
    if (paused) {
      this.keys = {};
      this.isMouseDown = false;
      this.isMobileFiring = false;
      if (this.isAimingDownSights) {
        this.isAimingDownSights = false;
        this.callbacks.onAdsChange?.(false);
      }
      this.mobileMove = { x: 0, y: 0 };
      this.mobileLook = { x: 0, y: 0 };
    } else {
      // Kosongkan delta akumulasi selama jeda
      this.clock.getDelta();
    }
  }

  public setSettings(newSettings: GameSettings): void {
    this.settings = clampSettingsForDevice(newSettings, this.isSoftwareGl);
    soundEngine.setAudioSettings({
      masterVolume: this.settings.masterVolume,
      musicVolume: this.settings.musicVolume,
      sfxVolume: this.settings.sfxVolume,
      weaponVolume: this.settings.weaponVolume,
      uiVolume: this.settings.uiVolume,
      isMuted: this.settings.isMuted,
    });
    this.applyGraphicsSettings();
    this.camera.fov = this.isAimingDownSights
      ? WEAPON_CONFIGS[this.activeWeapon].zoomFov
      : this.settings.fov;
    this.camera.updateProjectionMatrix();
  }

  public switchWeapon(type: WeaponType): void {
    if (this.gameMode === 'sniper_duel' && type !== 'sniper') return;
    if (this.gameMode === 'battle_royale') {
      const idx = this.brBackpack.weapons.findIndex((w) => w.weaponType === type);
      if (idx === -1) return;
      this.brBackpack.activeWeaponIndex = idx;
    }
    if (this.activeWeapon === type || this.isReloading || this.isPaused || this.isMatchOver) return;
    this.activeWeapon = type;

    // Show only the selected weapon model
    Object.entries(this.weaponModels).forEach(([wType, model]) => {
      if (model) model.visible = wType === type;
    });

    if (type === 'sniper' && this.hasLegendaryAwp) {
      this.legendaryOverdrive = 0.85;
      soundEngine.playLegendaryTransform();
    } else if (type === 'rifle' && this.hasLegendaryRifle) {
      this.rifleHeat = Math.max(this.rifleHeat, 0.72);
      soundEngine.playLegendaryTransform();
    } else if (type === 'pistol' && this.hasLegendaryPistol) {
      this.pistolVenom = Math.max(this.pistolVenom, 0.78);
      this.pistolSlideKick = 0.85;
      soundEngine.playPistolShowcaseDraw();
    } else if (type === 'shotgun' && this.hasLegendaryShotgun) {
      this.shotgunFrost = Math.max(this.shotgunFrost, 0.82);
      this.shotgunPumpPulse = 0.9;
      soundEngine.playShotgunShowcasePump();
    } else if (type === 'rocket' && this.hasLegendaryRocket) {
      this.rocketCharge = Math.max(this.rocketCharge, 0.85);
      soundEngine.playRocketShowcaseLock();
    }

    this.callbacks.onWeaponChange(type);
    this.callbacks.onAmmoUpdate(
      this.currentAmmo[type],
      WEAPON_CONFIGS[type].magSize,
      false
    );
  }

  public reload(): void {
    if (this.isPaused || this.isMatchOver) return;
    if (
      this.gameMode === 'battle_royale' &&
      (this.brDropPhase !== 'grounded' || this.brBackpack.weapons.length === 0)
    ) {
      return;
    }
    const cfg = WEAPON_CONFIGS[this.activeWeapon];
    if (this.currentAmmo[this.activeWeapon] >= cfg.magSize || this.isReloading) return;
    if (this.gameMode === 'battle_royale' && this.brBackpack.ammoReserve[this.activeWeapon] <= 0) {
      return;
    }

    this.isReloading = true;
    const activeBrWep =
      this.gameMode === 'battle_royale'
        ? this.brBackpack.weapons[this.brBackpack.activeWeaponIndex]
        : undefined;
    this.reloadTimer = cfg.reloadTime * (activeBrWep?.reloadMultiplier ?? 1);
    this.isAimingDownSights = false; // Drop ADS during reload so reload motion is prominent
    this.callbacks.onAdsChange?.(false);
    if (
      (this.activeWeapon === 'sniper' && this.hasLegendaryAwp) ||
      (this.activeWeapon === 'rifle' && this.hasLegendaryRifle) ||
      (this.activeWeapon === 'pistol' && this.hasLegendaryPistol) ||
      (this.activeWeapon === 'shotgun' && this.hasLegendaryShotgun) ||
      (this.activeWeapon === 'rocket' && this.hasLegendaryRocket)
    ) {
      soundEngine.playLegendaryTransform();
      if (this.activeWeapon === 'rifle') this.rifleHeat = 0.85;
      if (this.activeWeapon === 'pistol') this.pistolVenom = 0.9;
      if (this.activeWeapon === 'shotgun') this.shotgunFrost = 0.92;
      if (this.activeWeapon === 'rocket') this.rocketCharge = 0.95;
    }
    soundEngine.playReload();
    this.callbacks.onAmmoUpdate(this.currentAmmo[this.activeWeapon], cfg.magSize, true, 0);
  }

  public toggleAimDownSights(aiming: boolean): void {
    if (this.isPaused || this.isMatchOver) {
      this.isAimingDownSights = false;
      this.callbacks.onAdsChange?.(false);
      return;
    }
    if (aiming && !this.isAimingDownSights && this.activeWeapon === 'sniper' && this.hasLegendaryAwp) {
      soundEngine.playLegendaryTransform();
      this.legendaryOverdrive = Math.max(this.legendaryOverdrive, 0.75);
    }
    this.isAimingDownSights = aiming;
    this.callbacks.onAdsChange?.(aiming);
  }

  /**
   * [Bug #8] Helper menghapus semua ragdoll dari scene dan mendispose geometri/materialnya
   */
  private clearRagdolls(): void {
    const disposedMats = new Set<THREE.Material>();
    for (const rag of this.activeRagdolls) {
      this.scene.remove(rag.mesh);
      rag.mesh.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
          if (Array.isArray(child.material)) {
            child.material.forEach((m) => {
              if (!disposedMats.has(m)) {
                m.dispose();
                disposedMats.add(m);
              }
            });
          } else if (child.material && !disposedMats.has(child.material)) {
            child.material.dispose();
            disposedMats.add(child.material);
          }
        }
      });
    }
    this.activeRagdolls = [];
  }

  private getPlayerBaseSpawn(): [number, number, number] {
    const map = MAPS[this.currentMapId] || MAPS.prism;
    if (this.gameMode === 'sector_domination') {
      const pool =
        this.dominationTeam === 'invaders'
          ? map.sectorConfig.invadersSpawns
          : map.sectorConfig.defendersSpawns;
      return pool[Math.floor(Math.random() * pool.length)] || [0, 0.2, 0];
    }
    if (this.gameMode === 'ctf' || this.gameMode === 'team') {
      const pool =
        this.flagTeam === 'red'
          ? map.sectorConfig.invadersSpawns
          : map.sectorConfig.defendersSpawns;
      return pool[Math.floor(Math.random() * pool.length)] || map.spawnPoints[0] || [0, 0.2, 0];
    }
    const idx = Math.floor(Math.random() * map.spawnPoints.length);
    return map.spawnPoints[idx] || [0, 0.2, 0];
  }

  private getInitialSpawnYaw(): number {
    if (this.gameMode === 'sector_domination') {
      return this.dominationTeam === 'invaders' ? Math.PI : 0;
    }
    if (this.gameMode === 'ctf' || this.gameMode === 'team') {
      return this.flagTeam === 'red' ? Math.PI : 0;
    }
    if (this.currentMapId === 'highrise') {
      return this.playerPos.z < 0 ? Math.PI : 0;
    }
    return 0;
  }

  public startMatch(): void {
    if (this.respawnTimeoutId !== null) {
      clearTimeout(this.respawnTimeoutId);
      this.respawnTimeoutId = null;
    }

    const map = MAPS[this.currentMapId] || MAPS.prism;
    const spawn =
      this.gameMode === 'sector_domination'
        ? (this.dominationTeam === 'invaders'
            ? map.sectorConfig.invadersSpawns[2]
            : map.sectorConfig.defendersSpawns[2]) || [0, 0.2, 0]
        : this.gameMode === 'ctf' || this.gameMode === 'team'
          ? (this.flagTeam === 'red'
              ? map.sectorConfig.invadersSpawns[2]
              : map.sectorConfig.defendersSpawns[2]) || [0, 0.2, 0]
          : map.spawnPoints[0] || [0, 0.2, 0];

    this.playerPos.set(spawn[0], spawn[1] + 0.05, spawn[2]);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = this.getInitialSpawnYaw();
    this.playerPitch = 0;
    this.playerHealth = 100;
    this.isPlayerAlive = true;
    this.isGrounded = true;
    this.isCrouching = false;
    this.currentEyeHeight = 1.55;
    this.playerSpawnProtectionTimer = 2.5;
    this.matchTimeRemaining =
      this.gameMode === 'team' ? 180 : this.gameMode === 'sniper_duel' ? 240 : 300;
    this.teamScores = { red: 0, blue: 0 };
    this.teamHudTimer = 0;
    this.lastAutoAimLocked = false;
    this.callbacks.onAutoAimLock?.(false);

    // [Bug #3 & #4] Reset flag akhir match & status pause
    this.isMatchOver = false;
    this.isPaused = false;
    this.refreshRifleSkin();

    // [Bug #2] Reset stats, ragdoll, VFX, cars, timer senjata, reload, dan state ADS
    this.stats = createEmptyStats();
    this.clearRagdolls();
    this.vfx.clear();
    if (this.vehicleManager) {
      this.vehicleManager.spawnCarsForMap(this.currentMapId);
      this.physics.setMapBlocks([...map.blocks, ...this.vehicleManager.getColliderBlocks()]);
    }
    this.playerLaunchTimer = 0;
    this.blastShakeTimer = 0;
    this.muzzleLightTimer = 0;
    if (this.muzzleLight) this.muzzleLight.intensity = 0;

    this.isReloading = false;
    this.reloadTimer = 0;
    this.fireTimer = 0;
    this.isAimingDownSights = false;
    this.isMouseDown = false;
    this.isMobileFiring = false;
    this.keys = {};
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.recoilZ = 0;
    this.recoilRoll = 0;
    this.cameraRoll = 0;
    this.weaponSwayYaw = 0;
    this.weaponSwayPitch = 0;
    this.weaponSwayRoll = 0;
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    this.currentStrafeFactor = 0;
    this.weaponBobTime = 0;

    this.camera.fov = this.settings.fov;
    this.camera.updateProjectionMatrix();

    // Reset ammo
    Object.keys(this.currentAmmo).forEach((k) => {
      const w = k as WeaponType;
      this.currentAmmo[w] = WEAPON_CONFIGS[w].magSize;
    });

    this.deathTimer = 0;
    this.killerInfo = null;
    this.weaponRig.visible = true;
    this.weaponRig.position.set(0.24, -0.22, -0.45);
    this.weaponRig.rotation.set(0.04, 0.13, -0.09);

    const evState = loadEventState();
    if (this.gameMode === 'sniper_duel') {
      this.activeWeapon = 'sniper';
    } else if (this.gameMode === 'battle_royale') {
      // Start UNARMED inside the flying cargo airplane!
      this.activeWeapon = 'pistol';
      this.weaponRig.visible = false;
      this.brBackpack = createStarterBackpack();
      this.brArmor = 0;
      this.brIsHealing = false;
      this.brHealTimer = 0;
      this.brMatchTimer = 0;
      this.brHudTimer = 0;
      this.brZoneDmgAccum = 0;
      this.brLastElimination = null;
      this.brKillerName = null;
      this.brPlacement = 10;
      this.brTotalPlayers = 10;
      this.brDropPhase = 'plane';
      this.brDropSwirlTime = 0;
      this.brAutoLootTimer = 0;
      this.clearBRGrenades();
      this.clearBRPlayerParachute();
      this.brDropPlane?.dispose();
      this.brLootManager?.dispose();
      this.brZoneManager?.dispose();
      this.brLootManager = new BattleRoyaleLootManager(this.scene);
      this.brZoneManager = new BattleRoyaleZoneManager(this.scene, () => {
        soundEngine.playPlayerHurt();
      });
      this.brDropPlane = new BattleRoyaleDropPlane(this.scene);
      this.playerPos.copy(this.brDropPlane.position);
      this.playerYaw = this.brDropPlane.route.yaw;
      this.playerPitch = -0.35;
      this.brPlaneCamYaw = this.brDropPlane.route.yaw;
      this.brPlaneCamPitch = -0.38;
    } else if (evState.equippedWeapon && WEAPON_CONFIGS[evState.equippedWeapon]) {
      this.activeWeapon = evState.equippedWeapon;
    }
    const showWeaponModel =
      this.gameMode !== 'battle_royale' ||
      (this.brDropPhase === 'grounded' && this.brBackpack.weapons.length > 0);
    this.weaponRig.visible = showWeaponModel;
    Object.entries(this.weaponModels).forEach(([wType, model]) => {
      if (model) model.visible = showWeaponModel && wType === this.activeWeapon;
    });
    this.callbacks.onAdsChange?.(false);

    if (this.gameMode === 'sector_domination') {
      this.botManager.spawnBots(7, this.playerColor, this.gameMode, {
        playerTeam: this.dominationTeam,
        invadersSpawns: map.sectorConfig.invadersSpawns,
        defendersSpawns: map.sectorConfig.defendersSpawns,
      });
      this.sectorManager?.resetRound(true);
      if (this.sectorManager) {
        this.callbacks.onSectorDominationUpdate?.(this.sectorManager.getState());
      }
    } else if (this.gameMode === 'ctf' || this.gameMode === 'team') {
      this.botManager.spawnBots(7, this.playerColor, this.gameMode, {
        playerTeam: this.flagTeam === 'red' ? 'invaders' : 'defenders',
        playerFlagTeam: this.flagTeam,
        invadersSpawns: map.sectorConfig.invadersSpawns,
        defendersSpawns: map.sectorConfig.defendersSpawns,
      });
      if (this.ctfManager) {
        this.ctfManager.reset();
        this.callbacks.onCTFUpdate?.(this.ctfManager.getState());
      }
      if (this.gameMode === 'team') {
        this.callbacks.onTeamScoreUpdate?.({
          redScore: 0,
          blueScore: 0,
          targetKills: this.teamTargetKills,
          timeRemaining: this.matchTimeRemaining,
          playerTeam: this.flagTeam,
        });
      }
    } else if (this.gameMode === 'battle_royale') {
      // 1 Real Player + 9 AI Bots = 10 Total Players
      this.botManager.spawnBots(9, this.playerColor, this.gameMode);
      this.callbacks.onBattleRoyaleUpdate?.(this.getBattleRoyaleState());
    } else {
      this.botManager.spawnBots(8, this.playerColor, this.gameMode);
    }

    this.clock.getDelta();

    this.callbacks.onHealthUpdate(this.playerHealth, this.playerMaxHealth);
    this.callbacks.onAmmoUpdate(
      this.currentAmmo[this.activeWeapon],
      WEAPON_CONFIGS[this.activeWeapon].magSize,
      false,
      1
    );
    this.callbacks.onWeaponChange(this.activeWeapon);
    this.callbacks.onStatsUpdate({ ...this.stats });
    this.callbacks.onDeathStateUpdate?.(false, 0, '', 'cyan', 'rifle');
    this.lastDamageIndicatorCount = 0;
    this.callbacks.onDamageIndicatorsUpdate([]);
    this.callbacks.onCrouchChange?.(false);
    this.callbacks.onMinimapUpdate?.(this.getMinimapSnapshot());
  }

  /**
   * Advances Sector Domination to the next round while keeping cumulative team round scores
   */
  public startNextSectorRound(): void {
    if (this.gameMode !== 'sector_domination' || !this.sectorManager) return;

    const map = MAPS[this.currentMapId] || MAPS.prism;
    const spawn =
      (this.dominationTeam === 'invaders'
        ? map.sectorConfig.invadersSpawns[2]
        : map.sectorConfig.defendersSpawns[2]) || [0, 0.2, 0];

    this.playerPos.set(spawn[0], spawn[1] + 0.05, spawn[2]);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = this.getInitialSpawnYaw();
    this.playerPitch = 0;
    this.playerHealth = 100;
    this.isPlayerAlive = true;
    this.isGrounded = true;
    this.isCrouching = false;
    this.currentEyeHeight = 1.55;
    this.deathTimer = 0;
    this.killerInfo = null;
    this.isMatchOver = false;
    this.isPaused = false;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.fireTimer = 0;
    this.isAimingDownSights = false;
    this.isMouseDown = false;
    this.isMobileFiring = false;
    this.keys = {};

    Object.keys(this.currentAmmo).forEach((k) => {
      const w = k as WeaponType;
      this.currentAmmo[w] = WEAPON_CONFIGS[w].magSize;
    });

    this.weaponRig.visible = true;
    this.weaponRig.position.set(0.24, -0.22, -0.45);
    this.weaponRig.rotation.set(0.04, 0.13, -0.09);

    this.clearRagdolls();
    this.vfx.clear();
    this.botManager.resetBotsForRound();
    this.sectorManager.startNextRound();

    this.clock.getDelta();

    this.callbacks.onHealthUpdate(this.playerHealth, this.playerMaxHealth);
    this.callbacks.onAmmoUpdate(
      this.currentAmmo[this.activeWeapon],
      WEAPON_CONFIGS[this.activeWeapon].magSize,
      false,
      1
    );
    this.callbacks.onDeathStateUpdate?.(false, 0, '', 'cyan', 'rifle');
    this.callbacks.onSectorDominationUpdate?.(this.sectorManager.getState());
    this.callbacks.onCrouchChange?.(false);
    this.callbacks.onMinimapUpdate?.(this.getMinimapSnapshot());
  }

  /**
   * Lightweight snapshot for the 2D Minimap radar
   */
  public getMinimapSnapshot(): MinimapSnapshot {
    const bots = this.botManager.getBots();
    const entities = bots
      .filter((b) => b.isAlive)
      .map((b) => ({
        x: b.position.x,
        z: b.position.z,
        team:
          this.gameMode === 'sector_domination'
            ? (b.dominationTeam || 'defenders')
            : this.gameMode === 'team' || this.gameMode === 'ctf'
              ? b.team
              : ('enemy' as const),
      }));

    const sectors = this.sectorManager
      ? this.sectorManager.getSectorsSnapshot().map((s) => ({
          id: s.id,
          x: s.position[0],
          z: s.position[2],
          radius: s.radius,
          owner: s.owner,
          underAttack:
            (s.owner === 'defenders' && (s.status === 'capturing' || s.status === 'contested')) ||
            (s.owner === 'invaders' && (s.status === 'decapping' || s.status === 'contested')),
        }))
      : [];

    const ctfFlags = this.ctfManager
      ? (['red', 'blue'] as FlagTeam[]).map((team) => {
          const info = this.ctfManager!.getFlagInfo(team);
          return {
            team,
            x: info.position[0],
            z: info.position[2],
            status: info.status,
          };
        })
      : undefined;

    const safeZone =
      this.gameMode === 'battle_royale' && this.brZoneManager
        ? {
            centerX: this.brZoneManager.centerX,
            centerZ: this.brZoneManager.centerZ,
            radius: this.brZoneManager.radius,
            nextCenterX: this.brZoneManager.nextCenterX,
            nextCenterZ: this.brZoneManager.nextCenterZ,
            nextRadius: this.brZoneManager.nextRadius,
            isShrinking: this.brZoneManager.isShrinking,
            boundsSize: 220,
          }
        : undefined;

    const poiLabels = this.gameMode === 'battle_royale' ? BR_POI_LABELS : undefined;
    const nearbyLootDots =
      this.gameMode === 'battle_royale' && this.brLootManager
        ? this.brLootManager.findNearbyLootDots(this.playerPos.x, this.playerPos.z, 36)
        : undefined;

    const planeRoute =
      this.gameMode === 'battle_royale' && this.brDropPlane && this.brDropPlane.active
        ? this.brDropPlane.getMinimapInfo()
        : undefined;

    return {
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
      playerYaw: this.playerYaw,
      entities,
      sectors,
      ctfFlags,
      safeZone,
      poiLabels,
      nearbyLootDots,
      planeRoute,
    };
  }

  public jumpFromPlane(): void {
    if (this.gameMode !== 'battle_royale' || this.brDropPhase !== 'plane') return;
    this.brDropPhase = 'freefall';
    if (this.brDropPlane) {
      this.playerPos.set(
        this.brDropPlane.position.x,
        this.brDropPlane.position.y - 4.0,
        this.brDropPlane.position.z
      );
      this.playerYaw = this.brPlaneCamYaw;
    }
    this.playerPitch = -0.78; // Thrilling dive angle looking down at Chroma Island
    this.playerVel.set(0, -16, 0);
    this.weaponRig.visible = false;
    soundEngine.playUiClick();
    this.callbacks.onBattleRoyaleUpdate?.(this.getBattleRoyaleState());
  }

  public deployParachute(): void {
    if (this.gameMode !== 'battle_royale' || this.brDropPhase !== 'freefall') return;
    this.brDropPhase = 'parachute';
    this.clearBRPlayerParachute();
    const canopy = createParachuteCanopy(0xfacc15);
    this.scene.add(canopy);
    this.brPlayerParachute = canopy;
    this.playerPitch = -0.45;
    soundEngine.playReload();
    this.callbacks.onBattleRoyaleUpdate?.(this.getBattleRoyaleState());
  }

  private clearBRPlayerParachute(): void {
    if (this.brPlayerParachute) {
      this.scene.remove(this.brPlayerParachute);
      disposeParachuteCanopy(this.brPlayerParachute);
      this.brPlayerParachute = null;
    }
  }

  private updateBRDropPhase(delta: number): void {
    if (this.brDropPlane) {
      this.brDropPlane.update(delta);
    }

    // Touch look during airplane orbit, skydive, and parachute
    if (this.mobileLook.x !== 0 || this.mobileLook.y !== 0) {
      const touchSens = this.settings.touchSensitivity * 0.0032;
      if (this.brDropPhase === 'plane') {
        this.brPlaneCamYaw -= this.mobileLook.x * touchSens * 1.25;
        this.brPlaneCamPitch = THREE.MathUtils.clamp(
          this.brPlaneCamPitch - this.mobileLook.y * touchSens * 1.15,
          -1.35,
          0.32
        );
      } else {
        this.playerYaw -= this.mobileLook.x * touchSens;
        this.playerPitch = THREE.MathUtils.clamp(
          this.playerPitch - this.mobileLook.y * touchSens,
          -1.25,
          -0.12
        );
      }
      this.mobileLook.x = 0;
      this.mobileLook.y = 0;
    }

    // Read steering inputs
    const forward = new THREE.Vector3(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
    const right = new THREE.Vector3(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw));
    const steer = new THREE.Vector3();
    const kb = this.getKeyBindings();
    if (this.keys[kb.forward] || this.keys['ArrowUp']) steer.add(forward);
    if (this.keys[kb.backward] || this.keys['ArrowDown']) steer.sub(forward);
    if (this.keys[kb.left] || this.keys['ArrowLeft']) steer.sub(right);
    if (this.keys[kb.right] || this.keys['ArrowRight']) steer.add(right);
    if (Math.hypot(this.mobileMove.x, this.mobileMove.y) > 0.05) {
      steer.addScaledVector(right, this.mobileMove.x);
      steer.addScaledVector(forward, -this.mobileMove.y);
    }
    if (steer.lengthSq() > 0) steer.normalize();

    if (this.brDropPhase === 'plane' && this.brDropPlane) {
      this.playerPos.copy(this.brDropPlane.position);
      // 360-degree player-controlled orbit camera around the cargo airplane
      const dist = 28;
      const cosP = Math.cos(this.brPlaneCamPitch);
      const sinP = Math.sin(this.brPlaneCamPitch);
      const desiredCamPos = new THREE.Vector3(
        this.brDropPlane.position.x + Math.sin(this.brPlaneCamYaw) * cosP * dist,
        Math.max(24, this.brDropPlane.position.y - sinP * dist + 2.5),
        this.brDropPlane.position.z + Math.cos(this.brPlaneCamYaw) * cosP * dist
      );
      this.camera.position.lerp(desiredCamPos, Math.min(1, delta * 14));
      this.camera.lookAt(
        this.brDropPlane.position.x,
        this.brDropPlane.position.y - 1.5,
        this.brDropPlane.position.z
      );
      this.weaponRig.visible = false;

      // Auto-eject near end of island flight path
      if (this.brDropPlane.progress >= 0.88) {
        this.jumpFromPlane();
      }
      return;
    }

    this.brDropSwirlTime += delta;
    if (this.brDropPhase === 'freefall') {
      const horizSpeed = 24;
      this.playerPos.x += steer.x * horizSpeed * delta;
      this.playerPos.z += steer.z * horizSpeed * delta;
      this.playerPos.y -= 19 * delta;
      this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, -98, 98);
      this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, -98, 98);

      // Dynamic dive camera with subtle wind shake
      const swayX = Math.sin(this.brDropSwirlTime * 12) * 0.14;
      this.camera.position.set(this.playerPos.x + swayX, this.playerPos.y + 1.8, this.playerPos.z);
      const euler = new THREE.Euler(this.playerPitch, this.playerYaw, steer.x * -0.06, 'YXZ');
      this.camera.quaternion.setFromEuler(euler);

      if (this.playerPos.y <= 30) {
        this.deployParachute();
      }
      return;
    }

    if (this.brDropPhase === 'parachute') {
      const glideSpeed = 14.5;
      this.playerPos.x += steer.x * glideSpeed * delta;
      this.playerPos.z += steer.z * glideSpeed * delta;
      this.playerPos.y -= 7.2 * delta;
      this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, -98, 98);
      this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, -98, 98);

      // Canopy floats overhead & sways gently
      if (this.brPlayerParachute) {
        this.brPlayerParachute.position.set(this.playerPos.x, this.playerPos.y + 1.2, this.playerPos.z);
        this.brPlayerParachute.rotation.y = this.playerYaw;
        this.brPlayerParachute.rotation.z = Math.sin(this.brDropSwirlTime * 2.4) * 0.08 - steer.x * 0.14;
      }

      // Slightly pulled-back view so player sees canopy shadow & landing spot clearly
      const camBack = new THREE.Vector3(
        this.playerPos.x + Math.sin(this.playerYaw) * 5.2,
        this.playerPos.y + 2.8,
        this.playerPos.z + Math.cos(this.playerYaw) * 5.2
      );
      this.camera.position.lerp(camBack, Math.min(1, delta * 9));
      const euler = new THREE.Euler(this.playerPitch, this.playerYaw, Math.sin(this.brDropSwirlTime * 2.2) * 0.025, 'YXZ');
      this.camera.quaternion.setFromEuler(euler);

      // Touchdown check (ground slab at y=0, or building roof)
      const groundCheck = this.physics.moveEntity(
        this.playerPos.clone(),
        new THREE.Vector3(0, -1, 0),
        0.34,
        1.75,
        delta,
        0
      );
      if (this.playerPos.y <= 0.35 || groundCheck.isGrounded) {
        this.playerPos.y = Math.max(0.15, groundCheck.newPosition.y);
        this.playerVel.set(0, 0, 0);
        this.playerPitch = 0;
        this.brDropPhase = 'grounded';
        this.clearBRPlayerParachute();
        this.weaponRig.visible = this.brBackpack.weapons.length > 0;
        soundEngine.playReload();
        this.callbacks.onBattleRoyaleUpdate?.(this.getBattleRoyaleState());
      }
    }
  }

  public getBattleRoyaleState(): BattleRoyaleState {
    const bots = this.botManager.getBots();
    const aliveBots = bots.filter((b) => b.isAlive).length;
    const aliveRealPlayers = this.isPlayerAlive ? 1 : 0;
    const safeZone = this.brZoneManager
      ? this.brZoneManager.getState(this.playerPos.x, this.playerPos.z)
      : {
          phase: 1,
          maxPhases: 5,
          centerX: 0,
          centerZ: 0,
          radius: 110,
          nextCenterX: 0,
          nextCenterZ: 0,
          nextRadius: 72,
          isShrinking: false,
          countdown: 25,
          damagePerSecond: 2,
          playerOutsideZone: false,
        };
    const nearbyLoot =
      this.brLootManager && this.isPlayerAlive
        ? this.brLootManager.findNearestLoot(
            this.playerPos.x,
            this.playerPos.y,
            this.playerPos.z,
            4.2
          )
        : null;

    this.brBackpack.usedSlots = Math.min(
      this.brBackpack.maxSlots,
      this.brBackpack.weapons.length +
        (this.brBackpack.medkits > 0 ? 1 : 0) +
        (this.brBackpack.armorPlates > 0 ? 1 : 0) +
        (this.brBackpack.grenades > 0 ? 1 : 0)
    );

    return {
      aliveCount: aliveBots + aliveRealPlayers,
      totalPlayers: this.brTotalPlayers,
      realPlayerCount: 1,
      botCount: 9,
      aliveRealPlayers,
      aliveBots,
      eliminations: this.stats.kills,
      damageDealt: Math.round(this.stats.damageDealt),
      survivalTime: Math.round(this.brMatchTimer),
      matchTimer: Math.round(this.brMatchTimer),
      armor: Math.round(this.brArmor),
      maxArmor: this.brMaxArmor,
      isHealing: this.brIsHealing,
      healProgress: this.brIsHealing
        ? Math.max(0, Math.min(1, 1 - this.brHealTimer / this.brHealDuration))
        : 0,
      safeZone,
      backpack: {
        ...this.brBackpack,
        weapons: [...this.brBackpack.weapons],
        ammoReserve: { ...this.brBackpack.ammoReserve },
      },
      nearbyLoot,
      lastElimination: this.brLastElimination,
      botDifficulty: this.brBotDifficulty,
      matchActive: !this.isMatchOver,
      isVictory: this.isMatchOver && this.isPlayerAlive && aliveBots === 0,
      placement: this.brPlacement,
      killerName: this.brKillerName,
      dropPhase: this.brDropPhase,
      altitude: Math.max(0, Math.round(this.playerPos.y)),
      planeProgress: this.brDropPlane ? this.brDropPlane.progress : 1,
      hasWeapon: this.brBackpack.weapons.length > 0,
    };
  }

  public pickupNearbyLoot(): boolean {
    if (this.gameMode !== 'battle_royale' || !this.brLootManager || !this.isPlayerAlive || this.isMatchOver) {
      return false;
    }
    const nearest = this.brLootManager.findNearestLoot(
      this.playerPos.x,
      this.playerPos.y,
      this.playerPos.z,
      4.2
    );
    if (!nearest) return false;
    const picked = this.brLootManager.pickupItem(nearest.id);
    if (!picked) return false;

    if (isWeaponCategory(picked.category)) {
      const entry = createWeaponInventoryEntry(picked.category, picked.rarity, picked.id);
      if (this.brBackpack.weapons.length >= 3) {
        const dropIdx = this.brBackpack.activeWeaponIndex;
        const dropped = this.brBackpack.weapons[dropIdx];
        if (dropped) {
          this.brLootManager.dropWeapon(
            dropped,
            this.playerPos.x + 1.1,
            this.playerPos.y + 1.0,
            this.playerPos.z
          );
        }
        this.brBackpack.weapons[dropIdx] = entry;
      } else {
        this.brBackpack.weapons.push(entry);
        this.brBackpack.activeWeaponIndex = this.brBackpack.weapons.length - 1;
      }
      // Bonus starting mag ammo when looting a weapon
      this.brBackpack.ammoReserve[entry.weaponType] =
        (this.brBackpack.ammoReserve[entry.weaponType] || 0) +
        WEAPON_CONFIGS[entry.weaponType].magSize;
      this.activeWeapon = entry.weaponType;
      this.weaponRig.visible = true;
      Object.entries(this.weaponModels).forEach(([wType, model]) => {
        if (model) model.visible = wType === this.activeWeapon;
      });
      this.callbacks.onWeaponChange(this.activeWeapon);
      this.callbacks.onAmmoUpdate(
        this.currentAmmo[this.activeWeapon],
        WEAPON_CONFIGS[this.activeWeapon].magSize,
        false
      );
    } else if (picked.category === 'ammo' && picked.weaponType) {
      this.brBackpack.ammoReserve[picked.weaponType] =
        (this.brBackpack.ammoReserve[picked.weaponType] || 0) + picked.quantity;
    } else if (picked.category === 'medkit') {
      this.brBackpack.medkits = Math.min(5, this.brBackpack.medkits + picked.quantity);
    } else if (picked.category === 'armor') {
      this.brBackpack.armorPlates = Math.min(4, this.brBackpack.armorPlates + picked.quantity);
      if (this.brArmor < this.brMaxArmor) {
        this.applyArmorPlate();
      }
    } else if (picked.category === 'grenade') {
      this.brBackpack.grenades = Math.min(5, this.brBackpack.grenades + picked.quantity);
    }

    soundEngine.playReload();
    this.callbacks.onBattleRoyaleUpdate?.(this.getBattleRoyaleState());
    return true;
  }

  public useMedkit(): boolean {
    if (
      this.gameMode !== 'battle_royale' ||
      !this.isPlayerAlive ||
      this.isMatchOver ||
      this.brIsHealing
    ) {
      return false;
    }
    if (this.brBackpack.medkits <= 0 || this.playerHealth >= this.playerMaxHealth) return false;
    this.brIsHealing = true;
    this.brHealTimer = this.brHealDuration;
    this.callbacks.onBattleRoyaleUpdate?.(this.getBattleRoyaleState());
    return true;
  }

  public applyArmorPlate(): boolean {
    if (
      this.gameMode !== 'battle_royale' ||
      !this.isPlayerAlive ||
      this.isMatchOver ||
      this.brBackpack.armorPlates <= 0 ||
      this.brArmor >= this.brMaxArmor
    ) {
      return false;
    }
    this.brBackpack.armorPlates -= 1;
    this.brArmor = Math.min(this.brMaxArmor, this.brArmor + 50);
    soundEngine.playReload();
    this.callbacks.onBattleRoyaleUpdate?.(this.getBattleRoyaleState());
    return true;
  }

  public equipBRWeaponSlot(slotIndex: number): void {
    if (this.gameMode !== 'battle_royale') return;
    const wep = this.brBackpack.weapons[slotIndex];
    if (!wep) return;
    this.brBackpack.activeWeaponIndex = slotIndex;
    this.isReloading = false;
    this.activeWeapon = wep.weaponType;
    Object.entries(this.weaponModels).forEach(([wType, model]) => {
      if (model) model.visible = wType === this.activeWeapon;
    });
    this.callbacks.onWeaponChange(this.activeWeapon);
    this.callbacks.onAmmoUpdate(
      this.currentAmmo[this.activeWeapon],
      WEAPON_CONFIGS[this.activeWeapon].magSize,
      false
    );
    this.callbacks.onBattleRoyaleUpdate?.(this.getBattleRoyaleState());
  }

  public dropBRWeaponSlot(slotIndex: number): void {
    if (this.gameMode !== 'battle_royale' || !this.brLootManager) return;
    if (this.brBackpack.weapons.length <= 1) return;
    const [removed] = this.brBackpack.weapons.splice(slotIndex, 1);
    if (!removed) return;
    this.brLootManager.dropWeapon(
      removed,
      this.playerPos.x + 1.2,
      this.playerPos.y + 1.0,
      this.playerPos.z
    );
    this.brBackpack.activeWeaponIndex = Math.max(
      0,
      Math.min(this.brBackpack.activeWeaponIndex, this.brBackpack.weapons.length - 1)
    );
    this.equipBRWeaponSlot(this.brBackpack.activeWeaponIndex);
  }

  public throwGrenade(): boolean {
    if (
      this.gameMode !== 'battle_royale' ||
      !this.isPlayerAlive ||
      this.isMatchOver ||
      this.brBackpack.grenades <= 0
    ) {
      return false;
    }
    this.brBackpack.grenades -= 1;
    const camDir = new THREE.Vector3();
    this.camera.getWorldDirection(camDir);
    const geo = new THREE.SphereGeometry(0.2, 8, 6);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xef4444,
      emissiveIntensity: 0.45,
    });
    const mesh = new THREE.Mesh(geo, mat);
    const startPos = this.camera.position.clone().addScaledVector(camDir, 0.9);
    mesh.position.copy(startPos);
    this.scene.add(mesh);

    const vel = camDir.multiplyScalar(22);
    vel.y += 6.5;
    this.brActiveGrenades.push({
      mesh,
      pos: startPos,
      vel,
      fuse: 1.65,
    });
    soundEngine.playRocketLaunch();
    this.callbacks.onBattleRoyaleUpdate?.(this.getBattleRoyaleState());
    return true;
  }

  private clearBRGrenades(): void {
    for (const g of this.brActiveGrenades) {
      this.scene.remove(g.mesh);
      g.mesh.geometry.dispose();
      (g.mesh.material as THREE.Material).dispose();
    }
    this.brActiveGrenades = [];
  }

  private updateBRGrenades(delta: number): void {
    const bots = this.botManager.getBots();
    for (let i = this.brActiveGrenades.length - 1; i >= 0; i--) {
      const g = this.brActiveGrenades[i];
      g.fuse -= delta;
      g.vel.y -= 24 * delta;
      g.pos.addScaledVector(g.vel, delta);
      if (g.pos.y < 0.25) {
        g.pos.y = 0.25;
        g.vel.y *= -0.35;
        g.vel.x *= 0.65;
        g.vel.z *= 0.65;
      }
      g.mesh.position.copy(g.pos);
      g.mesh.rotation.x += delta * 8;

      if (g.fuse <= 0) {
        soundEngine.playExplosion();
        this.vfx.spawnCarExplosion(g.pos);
        this.blastShakeTimer = Math.max(this.blastShakeTimer, 0.4);
        const blastRadius = 8.5;
        for (const bot of bots) {
          if (!bot.isAlive) continue;
          const d = bot.position.distanceTo(g.pos);
          if (d <= blastRadius) {
            const dmg = Math.round(95 * (1 - d / blastRadius));
            const dir = bot.position.clone().sub(g.pos).normalize();
            this.applyDamageToBot(bot, Math.max(15, dmg), false, dir, 'player', 'rocket');
          }
        }
        const dp = this.playerPos.distanceTo(g.pos);
        if (this.isPlayerAlive && dp <= blastRadius * 0.85) {
          const selfDmg = Math.round(45 * (1 - dp / blastRadius));
          if (selfDmg > 0) {
            this.applyDamageToPlayer(selfDmg, 'Grenade', 'orange', 'rocket');
          }
        }
        this.scene.remove(g.mesh);
        g.mesh.geometry.dispose();
        (g.mesh.material as THREE.Material).dispose();
        this.brActiveGrenades.splice(i, 1);
      }
    }
  }

  /**
   * Smart Auto-Aim target finder for Android / touch devices.
   * Finds the closest visible enemy inside a narrow aim cone with unobstructed LOS.
   */
  private findAutoAimTarget(): {
    bot: BotEntity;
    aimPoint: THREE.Vector3;
    dot: number;
    distance: number;
  } | null {
    if (!this.isPlayerAlive) return null;
    const isTeamMode =
      this.gameMode === 'team' ||
      this.gameMode === 'sector_domination' ||
      this.gameMode === 'ctf';
    const camPos = this.camera.position;
    const camDir = new THREE.Vector3();
    this.camera.getWorldDirection(camDir);

    let best: { bot: BotEntity; aimPoint: THREE.Vector3; dot: number; distance: number } | null = null;
    const minDot = this.isAimingDownSights ? 0.96 : 0.925;

    for (const bot of this.botManager.getBots()) {
      if (!bot.isAlive) continue;
      if (isTeamMode && bot.team === 'ally') continue;

      const aimPoint = bot.position.clone().add(new THREE.Vector3(0, 1.32, 0));
      const toTarget = aimPoint.clone().sub(camPos);
      const dist = toTarget.length();
      if (dist < 0.8 || dist > 58) continue;

      const dir = toTarget.clone().divideScalar(dist);
      const dot = camDir.dot(dir);
      if (dot < minDot) continue;

      if (!this.physics.hasLineOfSight(camPos, aimPoint)) continue;

      if (!best || dot > best.dot) {
        best = { bot, aimPoint, dot, distance: dist };
      }
    }

    return best;
  }

  /**
   * Player weapon shooting logic
   */
  public tryShoot(): void {
    if (
      !this.isPlayerAlive ||
      this.fireTimer > 0 ||
      this.isReloading ||
      this.isPaused ||
      this.isMatchOver ||
      this.sectorManager?.isPrepPhase() ||
      this.sectorManager?.isRoundOver() ||
      (this.gameMode === 'battle_royale' &&
        (this.brDropPhase !== 'grounded' || this.brBackpack.weapons.length === 0))
    ) {
      return;
    }

    const cfg = WEAPON_CONFIGS[this.activeWeapon];
    if (this.currentAmmo[this.activeWeapon] <= 0) {
      if (this.settings.autoReload !== false) {
        this.reload();
      }
      return;
    }

    this.currentAmmo[this.activeWeapon]--;
    this.fireTimer = 1 / cfg.fireRate;
    this.stats.shotsFired++;
    this.callbacks.onAmmoUpdate(this.currentAmmo[this.activeWeapon], cfg.magSize, false);
    if (this.currentAmmo[this.activeWeapon] <= 0 && this.settings.autoReload !== false) {
      this.reload();
    }

    // Procedural sound
    const isLegendarySniper = this.activeWeapon === 'sniper' && this.hasLegendaryAwp;
    const isLegendaryRifle = this.activeWeapon === 'rifle' && this.hasLegendaryRifle;
    const isLegendaryPistol = this.activeWeapon === 'pistol' && this.hasLegendaryPistol;
    const isLegendaryShotgun = this.activeWeapon === 'shotgun' && this.hasLegendaryShotgun;
    const isLegendaryRocket = this.activeWeapon === 'rocket' && this.hasLegendaryRocket;
    if (isLegendaryPistol) {
      soundEngine.playLegendaryPistol();
      this.pistolVenom = Math.min(1, this.pistolVenom + 0.38);
      this.pistolSlideKick = 1.0;
    } else if (this.activeWeapon === 'pistol') soundEngine.playPistol();
    else if (isLegendaryRifle) {
      soundEngine.playLegendaryRifle();
      this.rifleHeat = Math.min(1, this.rifleHeat + 0.24);
    } else if (this.activeWeapon === 'rifle') soundEngine.playRifle();
    else if (isLegendaryShotgun) {
      soundEngine.playLegendaryShotgun();
      this.shotgunFrost = 1.0;
      this.shotgunPumpPulse = 1.0;
    } else if (this.activeWeapon === 'shotgun') soundEngine.playShotgun();
    else if (isLegendarySniper) {
      soundEngine.playLegendarySniper();
      this.legendaryOverdrive = 1.0;
    } else if (this.activeWeapon === 'sniper') soundEngine.playSniper();
    else if (isLegendaryRocket) {
      soundEngine.playLegendaryRocketLaunch();
      this.rocketCharge = 1.0;
      this.rocketFirePulse = 1.0;
    } else if (this.activeWeapon === 'rocket') {
      soundEngine.playRocketLaunch();
    }

    // Viewmodel Recoil Kick
    this.recoilPitch = cfg.recoilKick.pitch;
    this.recoilYaw = (Math.random() - 0.5) * cfg.recoilKick.yaw * 2;
    this.recoilZ = cfg.recoilKick.z;
    this.recoilRoll = (Math.random() > 0.5 ? 1 : -1) * cfg.recoilKick.pitch * 0.7;

    // Camera ray direction (+ Android Auto-Aim magnetism within cone & LOS)
    const camDir = new THREE.Vector3();
    this.camera.getWorldDirection(camDir);
    if (this.isTouchDevice && (this.settings.mobileAutoAim ?? true)) {
      const autoTarget = this.findAutoAimTarget();
      if (autoTarget && autoTarget.dot > 0.955) {
        const lockDir = autoTarget.aimPoint.clone().sub(this.camera.position).normalize();
        camDir.lerp(lockDir, 0.72).normalize();
      }
    }

    const muzzleWorldPos = new THREE.Vector3();
    const activeModel = this.weaponModels[this.activeWeapon];
    const muzzleObj = activeModel?.getObjectByName('muzzle');
    if (muzzleObj) {
      muzzleObj.getWorldPosition(muzzleWorldPos);
    } else {
      muzzleWorldPos.copy(this.camera.position).addScaledVector(camDir, 0.4);
    }

    // Spawn bold fiery barrel-locked muzzle flash (skip when scoped in sniper 8x optic so flash never blocks lens)
    if (!(this.isAimingDownSights && this.activeWeapon === 'sniper')) {
      const muzzleIntensity =
        this.activeWeapon === 'rocket'
          ? 1.55
          : this.activeWeapon === 'shotgun'
            ? 1.45
            : this.activeWeapon === 'sniper'
              ? 1.38
              : this.activeWeapon === 'rifle'
                ? 1.15
                : 0.95;

      if (isLegendarySniper) {
        this.vfx.spawnLegendaryMuzzleFlash(muzzleWorldPos, camDir, muzzleObj || undefined);
      } else if (isLegendaryRifle) {
        this.vfx.spawnInfernoMuzzleFlash(muzzleWorldPos, camDir, muzzleObj || undefined);
      } else if (isLegendaryPistol) {
        this.vfx.spawnVenomMuzzleFlash(muzzleWorldPos, camDir, muzzleObj || undefined);
      } else if (isLegendaryShotgun) {
        this.vfx.spawnFrostMuzzleFlash(muzzleWorldPos, camDir, muzzleObj || undefined);
      } else if (isLegendaryRocket) {
        this.vfx.spawnSingularityMuzzleFlash(muzzleWorldPos, camDir, muzzleObj || undefined);
      } else {
        this.vfx.spawnMuzzleFlash(
          muzzleWorldPos,
          camDir,
          cfg.colorNum,
          muzzleObj || undefined,
          muzzleIntensity
        );
      }

      if (this.muzzleLight) {
        this.muzzleLight.color.setHex(
          isLegendarySniper
            ? 0x06b6d4
            : isLegendaryRifle
              ? 0xf97316
              : isLegendaryPistol
                ? 0x10b981
                : isLegendaryShotgun
                  ? 0x38bdf8
                  : isLegendaryRocket
                    ? 0x8b5cf6
                    : 0xea580c
        );
        this.muzzleLight.intensity = isLegendarySniper
          ? 2.6
          : isLegendaryRocket
            ? 2.75
            : isLegendaryShotgun
              ? 2.55
              : isLegendaryRifle
                ? 2.35
                : isLegendaryPistol
                  ? 2.1
                  : 1.9 * muzzleIntensity;
        this.muzzleLightTimer = isLegendarySniper
          ? 0.14
          : isLegendaryRocket
            ? 0.16
            : isLegendaryShotgun
              ? 0.135
              : isLegendaryRifle
                ? 0.115
                : isLegendaryPistol
                  ? 0.11
                  : 0.105;
      }
    }

    if (cfg.isProjectile) {
      // Fire physical rocket projectile (with Cosmic Singularity Warhead when legendary skin equipped)
      this.vfx.spawnRocket(
        muzzleWorldPos,
        camDir,
        cfg.bulletSpeed,
        'player',
        this.playerColor,
        cfg.damage,
        isLegendaryRocket
      );
      this.callbacks.onStatsUpdate({ ...this.stats });
      return;
    }

    // [Bug #10] Di mode team/sector_domination/ctf, hanya tembak bot musuh (abaikan rekan tim 'ally')
    const isTeamMode =
      this.gameMode === 'team' ||
      this.gameMode === 'sector_domination' ||
      this.gameMode === 'ctf';
    const bots = this.botManager
      .getBots()
      .filter((b) => b.isAlive && !(isTeamMode && b.team === 'ally'));
    const candidateMeshes: THREE.Mesh[] = [];
    bots.forEach((b) => candidateMeshes.push(...b.rig.hitMeshes));

    // [Bug #5] Gunakan array khusus mapMeshes agar peluru tidak mengenai tracer, partikel, atau ragdoll
    const raycaster = new THREE.Raycaster();
    const envMeshes = this.mapMeshes;
    const vehicleMeshes = this.vehicleManager ? this.vehicleManager.getHitMeshes() : [];

    let didHitAny = false;
    let didHeadshotAny = false;

    for (let p = 0; p < cfg.pelletCount; p++) {
      // Calculate spread angle
      const spreadAngle = this.isAimingDownSights ? cfg.spread * 0.4 : cfg.spread;
      const rayDir = camDir.clone().add(
        new THREE.Vector3(
          (Math.random() - 0.5) * spreadAngle,
          (Math.random() - 0.5) * spreadAngle,
          (Math.random() - 0.5) * spreadAngle
        )
      ).normalize();

      raycaster.set(this.camera.position, rayDir);
      raycaster.far = cfg.range;

      // Check hit against bots, cars, and environment
      const botHits = raycaster.intersectObjects(candidateMeshes, false);
      const vehicleHits =
        vehicleMeshes.length > 0 ? raycaster.intersectObjects(vehicleMeshes, false) : [];
      const envHits = raycaster.intersectObjects(envMeshes, false);

      const closestBotHit = botHits[0];
      const closestVehicleHit = vehicleHits[0];
      const closestEnvHit = envHits[0];

      const botDist = closestBotHit ? closestBotHit.distance : Infinity;
      const carDist = closestVehicleHit ? closestVehicleHit.distance : Infinity;
      const envDist = closestEnvHit ? closestEnvHit.distance : Infinity;

      let hitPoint = this.camera.position.clone().addScaledVector(rayDir, cfg.range);

      if (closestBotHit && botDist <= carDist && botDist <= envDist) {
        // Hit Bot!
        hitPoint = closestBotHit.point;
        didHitAny = true;

        const hitMesh = closestBotHit.object as THREE.Mesh;
        const isHeadshot = hitMesh.userData.hitType === 'head';
        if (isHeadshot) didHeadshotAny = true;

        const brWep =
          this.gameMode === 'battle_royale'
            ? this.brBackpack.weapons[this.brBackpack.activeWeaponIndex]
            : undefined;
        const baseDmg = cfg.damage * (brWep?.damageMultiplier ?? 1);
        const damage = Math.round(isHeadshot ? baseDmg * 2.5 : baseDmg);

        // Find target bot
        const hitBot = bots.find((b) => b.rig.hitMeshes.includes(hitMesh));
        if (hitBot) {
          this.applyDamageToBot(hitBot, damage, isHeadshot, rayDir, 'player', this.activeWeapon);
        }

        const hitNormal = closestBotHit.face ? closestBotHit.face.normal : new THREE.Vector3(0, 1, 0);
        // Particle impact burst + fiery spark pop
        this.vfx.spawnImpact(
          hitPoint,
          hitNormal,
          isLegendarySniper
            ? 0xfbbf24
            : isLegendaryShotgun
              ? 0x38bdf8
              : hitBot
                ? WEAPON_CONFIGS[this.activeWeapon].colorNum
                : 0xffffff,
          isLegendarySniper ? 14 : isLegendaryShotgun ? 11 : 9
        );
        this.vfx.spawnImpact(
          hitPoint,
          hitNormal,
          isLegendarySniper ? 0x00f5ff : isLegendaryShotgun ? 0x818cf8 : 0xfbbf24,
          isLegendarySniper ? 8 : isLegendaryShotgun ? 7 : 5
        );

        // 3D Damage Indicator text
        if (this.settings.showDamageNumbers) {
          this.vfx.addDamageIndicator(damage, isHeadshot, hitPoint, this.camera);
        }
      } else if (closestVehicleHit && carDist <= envDist) {
        // Hit Explosive Car!
        hitPoint = closestVehicleHit.point;
        didHitAny = true;
        const carNormal = closestVehicleHit.face ? closestVehicleHit.face.normal : new THREE.Vector3(0, 1, 0);
        this.vfx.spawnImpact(hitPoint, carNormal, 0xff7700, 10);
        this.vfx.spawnRisingEmber(hitPoint);

        const carId = closestVehicleHit.object.userData.vehicleId as string | undefined;
        if (carId && this.vehicleManager) {
          const explodedCar = this.vehicleManager.damageCar(carId, cfg.damage, 'player');
          if (explodedCar) {
            this.handleCarExplosion(explodedCar, 'player');
          }
        }
      } else if (closestEnvHit) {
        // Hit Wall or floor
        hitPoint = closestEnvHit.point;
        const wallColor = (closestEnvHit.object as THREE.Mesh).material instanceof THREE.MeshLambertMaterial
          ? ((closestEnvHit.object as THREE.Mesh).material as THREE.MeshLambertMaterial).color.getHex()
          : cfg.colorNum;

        this.vfx.spawnImpact(
          hitPoint,
          closestEnvHit.face ? closestEnvHit.face.normal : new THREE.Vector3(0, 1, 0),
          isLegendarySniper
            ? 0xfbbf24
            : isLegendaryRifle
              ? 0xf97316
              : isLegendaryPistol
                ? 0x84cc16
                : isLegendaryShotgun
                  ? 0x38bdf8
                  : wallColor,
          isLegendarySniper ? 10 : isLegendaryShotgun ? 8 : isLegendaryRifle ? 8 : isLegendaryPistol ? 7 : 5
        );
        if (isLegendarySniper) {
          this.vfx.spawnImpact(
            hitPoint,
            closestEnvHit.face ? closestEnvHit.face.normal : new THREE.Vector3(0, 1, 0),
            0x00f5ff,
            6
          );
        } else if (isLegendaryRifle) {
          this.vfx.spawnImpact(
            hitPoint,
            closestEnvHit.face ? closestEnvHit.face.normal : new THREE.Vector3(0, 1, 0),
            0xdc2626,
            4
          );
        } else if (isLegendaryPistol) {
          this.vfx.spawnImpact(
            hitPoint,
            closestEnvHit.face ? closestEnvHit.face.normal : new THREE.Vector3(0, 1, 0),
            0xa855f7,
            4
          );
        } else if (isLegendaryShotgun) {
          this.vfx.spawnImpact(
            hitPoint,
            closestEnvHit.face ? closestEnvHit.face.normal : new THREE.Vector3(0, 1, 0),
            0x818cf8,
            5
          );
        }
      }

      // Spawn colorful bullet trail (railgun / inferno dragon / toxic venom / cryo frost pellets)
      if (isLegendarySniper) {
        this.vfx.spawnLegendaryTracer(muzzleWorldPos, hitPoint);
      } else if (isLegendaryRifle) {
        this.vfx.spawnInfernoTracer(muzzleWorldPos, hitPoint);
      } else if (isLegendaryPistol) {
        this.vfx.spawnVenomTracer(muzzleWorldPos, hitPoint);
      } else if (isLegendaryShotgun) {
        this.vfx.spawnFrostTracer(muzzleWorldPos, hitPoint, p % 3 === 0);
      } else {
        this.vfx.spawnBulletTracer(muzzleWorldPos, hitPoint, cfg.colorNum);
      }
    }

    if (didHitAny) {
      this.stats.shotsHit++;
      if (didHeadshotAny) this.stats.headshots++;

      soundEngine.playHit(didHeadshotAny);
      this.callbacks.onHitMarker({
        active: true,
        isHeadshot: didHeadshotAny,
        time: Date.now(),
      });
    }

    this.callbacks.onStatsUpdate({ ...this.stats });
  }

  /**
   * [Bug #7 & #10] Applies damage to a bot, crediting either 'player' or an attacker bot
   */
  private applyDamageToBot(
    bot: BotEntity,
    damage: number,
    isHeadshot: boolean,
    hitDirection: THREE.Vector3,
    attacker: 'player' | BotEntity = 'player',
    weaponUsed?: WeaponType
  ): void {
    if (!bot.isAlive || this.isMatchOver || damage <= 0) return;

    // Battle Royale armor absorbs 65% of damage
    if (this.gameMode === 'battle_royale' && (bot.armor || 0) > 0) {
      const absorbed = Math.min(bot.armor || 0, damage * 0.65);
      bot.armor = Math.max(0, (bot.armor || 0) - absorbed);
      damage = Math.max(0, damage - absorbed);
    }

    bot.health -= damage;
    bot.hitFlinchTimer = 0.28;
    if (
      bot.isGrounded &&
      (isHeadshot ||
        weaponUsed === 'shotgun' ||
        weaponUsed === 'sniper' ||
        weaponUsed === 'rocket')
    ) {
      bot.velocity.y = Math.max(bot.velocity.y, 6.2);
      bot.isGrounded = false;
    }
    if (attacker === 'player') {
      this.stats.damageDealt += damage;
    }

    if (bot.health <= 0) {
      bot.health = 0;
      bot.isAlive = false;
      bot.rig.root.visible = false;
      bot.respawnTimer = this.gameMode === 'battle_royale' ? 999999 : 3.2;

      if (attacker === 'player') {
        this.stats.kills++;
        this.stats.score += isHeadshot ? 150 : 100;
        const wep = weaponUsed || this.activeWeapon;
        const usedLegendaryAwp = wep === 'sniper' && this.hasLegendaryAwp;
        const usedLegendaryRifle = wep === 'rifle' && this.hasLegendaryRifle;
        const usedLegendaryPistol = wep === 'pistol' && this.hasLegendaryPistol;
        const usedLegendaryShotgun = wep === 'shotgun' && this.hasLegendaryShotgun;
        const usedLegendaryRocket = wep === 'rocket' && this.hasLegendaryRocket;
        if (usedLegendaryAwp) {
          soundEngine.playLegendaryKill();
          this.vfx.spawnLegendaryKillPillar(bot.position);
        } else if (usedLegendaryRifle) {
          soundEngine.playLegendaryRifleKill();
          this.vfx.spawnInfernoKillBurst(bot.position);
        } else if (usedLegendaryPistol) {
          soundEngine.playLegendaryPistolKill();
          this.vfx.spawnVenomKillBurst(bot.position);
        } else if (usedLegendaryShotgun) {
          soundEngine.playLegendaryShotgunKill();
          this.vfx.spawnFrostKillBurst(bot.position);
        } else if (usedLegendaryRocket) {
          soundEngine.playLegendaryRocketKill();
          this.vfx.spawnSingularityKillBurst(bot.position);
        } else {
          soundEngine.playKill();
        }
      } else {
        // [Bug #7 & #9] Kredit kill untuk bot penyerang tanpa menyentuh stats pemain
        attacker.kills++;
      }

      // Drop CTF flag if carrier was eliminated
      this.ctfManager?.onCarrierEliminated(bot.id);

      // Update Team Deathmatch Red vs Blue scoreboard
      if (this.gameMode === 'team') {
        const scoringTeam: FlagTeam =
          attacker === 'player'
            ? this.flagTeam
            : attacker.flagTeam || (bot.team === 'ally' ? (this.flagTeam === 'red' ? 'blue' : 'red') : this.flagTeam);
        this.teamScores[scoringTeam]++;
        this.callbacks.onTeamScoreUpdate?.({
          redScore: this.teamScores.red,
          blueScore: this.teamScores.blue,
          targetKills: this.teamTargetKills,
          timeRemaining: Math.max(0, Math.ceil(this.matchTimeRemaining)),
          playerTeam: this.flagTeam,
        });
      }

      // Launch tumbling geometric ragdoll pieces
      const ragdoll = createEliminationRagdoll(
        bot.rig.root,
        bot.color,
        hitDirection.clone().multiplyScalar(12)
      );
      ragdoll.forEach((r) => {
        this.scene.add(r.mesh);
        this.activeRagdolls.push(r);
      });

      // KillFeed entry
      this.callbacks.onKillFeed({
        id: Math.random().toString(),
        killerName: attacker === 'player' ? 'You' : attacker.name,
        killerColor: attacker === 'player' ? this.playerColor : attacker.color,
        victimName: bot.name,
        victimColor: bot.color,
        weapon: weaponUsed || (attacker === 'player' ? this.activeWeapon : attacker.weapon),
        isHeadshot,
        timestamp: Date.now(),
      });

      if (this.gameMode === 'battle_royale') {
        const aliveBots = this.botManager.getBots().filter((b) => b.isAlive).length;
        this.brLastElimination = {
          id: `${Date.now()}_${bot.id}`,
          victimName: bot.name,
          victimIsBot: true,
          killerName: attacker === 'player' ? 'You' : attacker.name,
          killerIsBot: attacker !== 'player',
          cause: weaponUsed === 'rocket' ? 'grenade' : 'weapon',
          timestamp: Date.now(),
        };
        this.callbacks.onBattleRoyaleUpdate?.(this.getBattleRoyaleState());
        if (aliveBots === 0 && this.isPlayerAlive) {
          this.brPlacement = 1;
          this.endMatch(true);
        }
      } else if (
        this.gameMode === 'team' &&
        (this.teamScores.red >= this.teamTargetKills || this.teamScores.blue >= this.teamTargetKills)
      ) {
        const winner: FlagTeam = this.teamScores.red >= this.teamTargetKills ? 'red' : 'blue';
        this.endMatch(winner === this.flagTeam);
      } else if (
        this.gameMode !== 'sector_domination' &&
        this.gameMode !== 'ctf' &&
        this.gameMode !== 'team' &&
        attacker === 'player' &&
        this.stats.kills >= this.targetKills
      ) {
        this.endMatch(true);
      }
    }
  }

  /**
   * Triggers a massive fiery car explosion that launches nearby characters sky-high
   * with dramatic airborne knockback animation and chain-reacts adjacent cars.
   */
  private handleCarExplosion(
    car: ExplosiveCar,
    shooterId: 'player' | string,
    visited: Set<string> = new Set()
  ): void {
    if (visited.has(car.id)) return;
    visited.add(car.id);

    soundEngine.playCarExplosion();
    this.vfx.spawnCarExplosion(car.position);
    this.blastShakeTimer = Math.max(this.blastShakeTimer, 0.52);

    const blastOrigin = new THREE.Vector3(car.position.x, car.position.y + 0.9, car.position.z);
    const blastRadius = 11.5;
    const bots = this.botManager.getBots();
    const attackerBot = shooterId !== 'player' ? bots.find((b) => b.id === shooterId) : undefined;
    const isTeamBased =
      this.gameMode === 'team' ||
      this.gameMode === 'sector_domination' ||
      this.gameMode === 'ctf';

    // 1. Launch & damage nearby Player
    if (this.isPlayerAlive && !this.sectorManager?.isPrepPhase() && !this.sectorManager?.isRoundOver()) {
      const playerCenter = new THREE.Vector3(this.playerPos.x, this.playerPos.y + 0.9, this.playerPos.z);
      const dist = blastOrigin.distanceTo(playerCenter);
      if (dist <= blastRadius) {
        const falloff = Math.max(0, 1 - dist / blastRadius);
        const pushDir = playerCenter.clone().sub(blastOrigin);
        pushDir.y = 0;
        if (pushDir.lengthSq() > 1e-4) pushDir.normalize();
        else pushDir.set(Math.random() - 0.5, 0, Math.random() - 0.5).normalize();

        const horizPower = 5.5 + falloff * 14.5;
        this.playerVel.x = pushDir.x * horizPower;
        this.playerVel.z = pushDir.z * horizPower;
        this.playerVel.y = Math.max(this.playerVel.y, 15.5 + falloff * 6.5);
        this.isGrounded = false;
        this.playerLaunchTimer = 0.85;
        this.recoilPitch += 0.28 * (0.4 + falloff * 0.6);
        this.recoilRoll += (Math.random() > 0.5 ? 1 : -1) * 0.16;

        const rawDmg = Math.round(90 * falloff);
        const dmg = shooterId === 'player' ? Math.min(58, Math.round(rawDmg * 0.65)) : rawDmg;
        if (dmg > 0) {
          this.applyDamageToPlayer(
            dmg,
            attackerBot ? attackerBot.name : 'Car Explosion',
            attackerBot ? attackerBot.color : 'orange',
            'rocket',
            attackerBot
          );
        }
      }
    }

    // 2. Launch & damage nearby Bots sky-high with arms-up flailing animation
    let hitAnyEnemyBot = false;
    bots.forEach((b) => {
      if (!b.isAlive) return;
      const botCenter = new THREE.Vector3(b.position.x, b.position.y + 0.9, b.position.z);
      const dist = blastOrigin.distanceTo(botCenter);
      if (dist <= blastRadius) {
        const falloff = Math.max(0, 1 - dist / blastRadius);
        const pushDir = botCenter.clone().sub(blastOrigin);
        pushDir.y = 0;
        if (pushDir.lengthSq() > 1e-4) pushDir.normalize();
        else pushDir.set(Math.random() - 0.5, 0, Math.random() - 0.5).normalize();

        const horizPower = 5.5 + falloff * 14.0;
        b.velocity.x = pushDir.x * horizPower;
        b.velocity.z = pushDir.z * horizPower;
        b.velocity.y = 14.5 + falloff * 7.5;
        b.isGrounded = false;
        b.launchTimer = 1.25;
        b.hitFlinchTimer = 0.45;

        const friendlyFire =
          isTeamBased &&
          ((shooterId === 'player' && b.team === 'ally') ||
            (attackerBot && b.team === attackerBot.team));
        if (!friendlyFire) {
          const dmg = Math.round(115 * falloff);
          if (dmg > 0) {
            const impactDir = pushDir.clone().add(new THREE.Vector3(0, 0.85, 0)).normalize();
            this.applyDamageToBot(
              b,
              dmg,
              false,
              impactDir,
              shooterId === 'player' ? 'player' : attackerBot || 'player',
              'rocket'
            );
            if (shooterId === 'player') {
              hitAnyEnemyBot = true;
              if (this.settings.showDamageNumbers) {
                this.vfx.addDamageIndicator(dmg, false, botCenter, this.camera);
              }
            }
          }
        }
      }
    });

    if (hitAnyEnemyBot) {
      this.callbacks.onHitMarker({
        active: true,
        isHeadshot: false,
        time: Date.now(),
      });
      this.callbacks.onStatsUpdate({ ...this.stats });
    }

    // 3. Chain-reaction explosions to adjacent cars!
    if (this.vehicleManager) {
      const chainExploded = this.vehicleManager.damageCarsInRadius(
        blastOrigin,
        9.5,
        95,
        shooterId
      );
      chainExploded.forEach((otherCar) => {
        this.handleCarExplosion(otherCar, shooterId, visited);
      });
    }
  }

  /**
   * [Bug #5, #7, #10] Handles bot shooting at player or opposing bots (in team mode)
   */
  private handleBotFire = (bot: BotEntity, aimDir: THREE.Vector3): void => {
    if (
      this.isPaused ||
      this.isMatchOver ||
      this.sectorManager?.isPrepPhase() ||
      this.sectorManager?.isRoundOver()
    ) {
      return;
    }

    const cfg = WEAPON_CONFIGS[bot.weapon];
    const botMuzzle = bot.position.clone().add(new THREE.Vector3(0, 1.4, 0));

    this.vfx.spawnMuzzleFlash(botMuzzle, aimDir, cfg.colorNum, undefined, 1.15);

    if (cfg.isProjectile) {
      this.vfx.spawnRocket(
        botMuzzle,
        aimDir,
        cfg.bulletSpeed * 0.9,
        bot.id,
        bot.color,
        cfg.damage * 0.55
      );
      return;
    }

    // [Bug #5] Raycast terhadap blok peta terlebih dahulu agar tembakan bot terhalang dinding
    const ray = new THREE.Raycaster(botMuzzle, aimDir, 0.1, cfg.range);
    const envHits = ray.intersectObjects(this.mapMeshes, false);
    const wallHit = envHits[0];
    const maxHitDist = wallHit ? Math.min(cfg.range, wallHit.distance) : cfg.range;

    let hitPoint = wallHit ? wallHit.point.clone() : botMuzzle.clone().addScaledVector(aimDir, cfg.range);
    let closestTargetDist = maxHitDist;
    let hitTargetType: 'none' | 'player' | 'bot' | 'car' = 'none';
    let hitEnemyBot: BotEntity | null = null;
    let hitEnemyBotHeadshot = false;
    let hitCarId: string | undefined;
    let hitCarNormal: THREE.Vector3 | undefined;

    if (this.vehicleManager) {
      const carMeshes = this.vehicleManager.getHitMeshes();
      if (carMeshes.length > 0) {
        const carHits = ray.intersectObjects(carMeshes, false);
        const closestCarHit = carHits[0];
        if (closestCarHit && closestCarHit.distance < closestTargetDist) {
          closestTargetDist = closestCarHit.distance;
          hitTargetType = 'car';
          hitPoint = closestCarHit.point.clone();
          hitCarId = closestCarHit.object.userData.vehicleId as string | undefined;
          hitCarNormal = closestCarHit.face ? closestCarHit.face.normal : new THREE.Vector3(0, 1, 0);
        }
      }
    }

    const isTeamBased =
      this.gameMode === 'team' ||
      this.gameMode === 'sector_domination' ||
      this.gameMode === 'ctf';

    // Cek hit ke pemain hanya jika bot adalah musuh dan spawn protection habis
    const canHitPlayer =
      this.isPlayerAlive &&
      this.playerSpawnProtectionTimer <= 0 &&
      !(isTeamBased && bot.team === 'ally');
    if (canHitPlayer) {
      const playerCenter = this.playerPos.clone().add(new THREE.Vector3(0, this.currentEyeHeight * 0.65, 0));
      const toPlayer = playerCenter.clone().sub(botMuzzle);
      const distToPlayer = toPlayer.length();
      const forwardDot = toPlayer.dot(aimDir);
      const rayDist = ray.ray.distanceToPoint(playerCenter);

      if (forwardDot > 0 && rayDist < 0.65 && distToPlayer < closestTargetDist) {
        closestTargetDist = distToPlayer;
        hitTargetType = 'player';
        hitPoint = playerCenter;
      }
    }

    // [Bug #10] Di mode team, sector_domination, FFA, sniper_duel, maupun battle_royale, bot dapat menembak dan mengeliminasi bot lawan
    if (
      isTeamBased ||
      this.gameMode === 'ffa' ||
      this.gameMode === 'sniper_duel' ||
      this.gameMode === 'battle_royale'
    ) {
      const enemyBots = this.botManager
        .getBots()
        .filter(
          (other) =>
            other.isAlive &&
            other.id !== bot.id &&
            (!isTeamBased || other.team !== bot.team)
        );
      const enemyMeshes: THREE.Mesh[] = [];
      enemyBots.forEach((eb) => enemyMeshes.push(...eb.rig.hitMeshes));

      if (enemyMeshes.length > 0) {
        const botHits = ray.intersectObjects(enemyMeshes, false);
        const closestBotHit = botHits[0];
        if (closestBotHit && closestBotHit.distance < closestTargetDist) {
          closestTargetDist = closestBotHit.distance;
          hitTargetType = 'bot';
          hitPoint = closestBotHit.point.clone();
          const hitMesh = closestBotHit.object as THREE.Mesh;
          hitEnemyBotHeadshot = hitMesh.userData.hitType === 'head';
          hitEnemyBot = enemyBots.find((eb) => eb.rig.hitMeshes.includes(hitMesh)) || null;
        }
      }
    }

    if (hitTargetType === 'player') {
      this.applyDamageToPlayer(
        Math.round(cfg.damage * 0.45),
        bot.name,
        bot.color,
        bot.weapon,
        bot
      );
    } else if (hitTargetType === 'bot' && hitEnemyBot) {
      const baseDmg = Math.round(cfg.damage * 0.65);
      const dmg = hitEnemyBotHeadshot ? Math.round(baseDmg * 1.8) : baseDmg;
      this.applyDamageToBot(hitEnemyBot, dmg, hitEnemyBotHeadshot, aimDir, bot, bot.weapon);
    } else if (hitTargetType === 'car' && hitCarId && this.vehicleManager) {
      this.vfx.spawnImpact(hitPoint, hitCarNormal || new THREE.Vector3(0, 1, 0), 0xff7700, 7);
      const explodedCar = this.vehicleManager.damageCar(hitCarId, Math.round(cfg.damage * 0.55), bot.id);
      if (explodedCar) {
        this.handleCarExplosion(explodedCar, bot.id);
      }
    }

    this.vfx.spawnBulletTracer(botMuzzle, hitPoint, cfg.colorNum);
  };

  /**
   * Applies damage to player
   */
  private applyDamageToPlayer(
    damage: number,
    attackerName: string,
    attackerColor: CharacterColor,
    weapon: WeaponType,
    attackerBot?: BotEntity
  ): void {
    if (!this.isPlayerAlive || this.isMatchOver || damage <= 0) return;
    if (attackerBot && this.playerSpawnProtectionTimer > 0) return;

    // Battle Royale armor absorbs 65% of incoming combat damage (zone bypasses armor)
    if (this.gameMode === 'battle_royale' && attackerName !== 'Safe Zone' && this.brArmor > 0) {
      const absorbed = Math.min(this.brArmor, damage * 0.65);
      this.brArmor = Math.max(0, this.brArmor - absorbed);
      damage = Math.max(0, damage - absorbed);
    }

    this.playerHealth -= damage;
    soundEngine.playPlayerHurt();

    // Camera punch flinch
    this.recoilPitch += 0.08;
    this.recoilYaw += (Math.random() - 0.5) * 0.1;

    if (this.playerHealth <= 0) {
      this.playerHealth = 0;
      this.isPlayerAlive = false;
      this.deathTimer = 3.0;
      this.isAimingDownSights = false;
      this.callbacks.onAdsChange?.(false);
      this.isMouseDown = false;
      this.isMobileFiring = false;
      this.killerInfo = { name: attackerName, color: attackerColor, weapon };
      this.stats.deaths++;

      soundEngine.playPlayerDeath();

      if (attackerBot) {
        attackerBot.kills++;
      }

      this.ctfManager?.onCarrierEliminated('player');

      if (this.gameMode === 'team' && attackerBot) {
        const enemySide: FlagTeam = this.flagTeam === 'red' ? 'blue' : 'red';
        this.teamScores[enemySide]++;
        this.callbacks.onTeamScoreUpdate?.({
          redScore: this.teamScores.red,
          blueScore: this.teamScores.blue,
          targetKills: this.teamTargetKills,
          timeRemaining: Math.max(0, Math.ceil(this.matchTimeRemaining)),
          playerTeam: this.flagTeam,
        });
        if (this.teamScores[enemySide] >= this.teamTargetKills) {
          this.endMatch(false);
        }
      }

      // Tumbling player ragdoll
      const ragdoll = createEliminationRagdoll(
        this.camera,
        this.playerColor,
        new THREE.Vector3(0, 6, 0)
      );
      ragdoll.forEach((r) => {
        this.scene.add(r.mesh);
        this.activeRagdolls.push(r);
      });

      this.callbacks.onKillFeed({
        id: Math.random().toString(),
        killerName: attackerName,
        killerColor: attackerColor,
        victimName: 'You',
        victimColor: this.playerColor,
        weapon,
        isHeadshot: false,
        timestamp: Date.now(),
      });

      this.callbacks.onDeathStateUpdate?.(
        true,
        Math.ceil(this.deathTimer),
        attackerName,
        attackerColor,
        weapon
      );
    }

    if (this.gameMode === 'battle_royale' && !this.isPlayerAlive) {
      const aliveBots = this.botManager.getBots().filter((b) => b.isAlive).length;
      this.brPlacement = Math.min(this.brTotalPlayers, aliveBots + 1);
      this.brKillerName = attackerName;
      this.brLastElimination = {
        id: `${Date.now()}_player_elim`,
        victimName: 'You',
        victimIsBot: false,
        killerName: attackerName,
        killerIsBot: attackerName !== 'Safe Zone',
        cause: attackerName === 'Safe Zone' ? 'zone' : 'weapon',
        timestamp: Date.now(),
      };
      this.callbacks.onHealthUpdate(0, this.playerMaxHealth);
      this.callbacks.onStatsUpdate({ ...this.stats });
      this.callbacks.onBattleRoyaleUpdate?.(this.getBattleRoyaleState());
      this.endMatch(false);
      return;
    }

    this.callbacks.onHealthUpdate(this.playerHealth, this.playerMaxHealth);
    this.callbacks.onStatsUpdate({ ...this.stats });
  }

  private respawnPlayer(): void {
    const spawn = this.getPlayerBaseSpawn();

    this.playerPos.set(spawn[0], spawn[1] + 0.05, spawn[2]);
    this.playerVel.set(0, 0, 0);
    if (
      this.gameMode === 'sector_domination' ||
      this.gameMode === 'ctf' ||
      this.gameMode === 'team' ||
      this.currentMapId === 'highrise'
    ) {
      this.playerYaw = this.getInitialSpawnYaw();
    }
    this.playerPitch = 0;
    this.playerHealth = 100;
    this.isPlayerAlive = true;
    this.isCrouching = false;
    this.currentEyeHeight = 1.55;
    this.deathTimer = 0;
    this.killerInfo = null;
    this.playerSpawnProtectionTimer = 2.0;

    // Reset camera position and orientation cleanly
    this.camera.position.set(this.playerPos.x, this.playerPos.y + 1.55, this.playerPos.z);
    const euler = new THREE.Euler(this.playerPitch, this.playerYaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(euler);

    // Restore weapon rig
    this.weaponRig.visible = true;
    this.weaponRig.position.set(0.24, -0.22, -0.45);
    this.weaponRig.rotation.set(0.04, 0.13, -0.09);

    this.callbacks.onHealthUpdate(this.playerHealth, this.playerMaxHealth);
    this.callbacks.onDeathStateUpdate?.(false, 0, '', 'cyan', 'rifle');
    this.callbacks.onCrouchChange?.(false);
  }

  /**
   * [Bug #3] Pastikan endMatch hanya dieksekusi sekali per match
   */
  private endMatch(victory: boolean): void {
    if (this.isMatchOver || this.isDestroyed) return;
    this.isMatchOver = true;
    this.isMouseDown = false;
    this.isMobileFiring = false;
    this.isAimingDownSights = false;
    this.callbacks.onAdsChange?.(false);
    this.keys = {};
    if (this.respawnTimeoutId !== null) {
      clearTimeout(this.respawnTimeoutId);
      this.respawnTimeoutId = null;
    }
    this.callbacks.onMatchEnd(victory, { ...this.stats });
    if (this.gameMode === 'battle_royale') {
      this.callbacks.onBattleRoyaleEnd?.({
        victory,
        placement: victory ? 1 : this.brPlacement,
        totalPlayers: this.brTotalPlayers,
        realPlayerCount: 1,
        botCount: 9,
        eliminations: this.stats.kills,
        damageDealt: Math.round(this.stats.damageDealt),
        survivalTime: Math.round(this.brMatchTimer),
        killerName: victory ? null : this.brKillerName,
        botDifficulty: this.brBotDifficulty,
      });
    }
  }

  /**
   * Main Animation Loop using safe requestAnimationFrame (respects fpsLimit & software WebGL cap)
   */
  private startLoop(): void {
    let lastRenderTime = 0;
    this.fpsSampleStart = performance.now();
    this.fpsSampleFrames = 0;

    const tick = (now: number) => {
      if (this.isDestroyed) return;
      this.frameId = requestAnimationFrame(tick);

      if (this.isContextLost) return;

      const targetFps = this.isSoftwareGl ? 20 : this.settings.fpsLimit ?? 60;
      const minInterval = targetFps >= 90 && this.settings.vsync !== false ? 0 : 1000 / targetFps;
      if (minInterval > 0 && now - lastRenderTime < minInterval - 1.2) {
        return;
      }
      lastRenderTime = now;

      this.fpsSampleFrames++;
      const elapsedFpsMs = now - this.fpsSampleStart;
      if (elapsedFpsMs >= 450) {
        const measuredFps = Math.round((this.fpsSampleFrames * 1000) / elapsedFpsMs);
        this.callbacks.onFpsUpdate?.(measuredFps);
        this.fpsSampleFrames = 0;
        this.fpsSampleStart = now;
      }

      const rawDelta = this.clock.getDelta();
      const delta = Math.min(rawDelta, 0.1); // Cap delta to prevent tunneling

      // [Bug #3 & #4] Lewati update gameplay saat paused atau match berakhir, tetapi tetap render
      if (!this.isPaused && !this.isMatchOver) {
        this.update(delta);
      }

      try {
        if (!this.renderer.getContext().isContextLost()) {
          this.renderer.render(this.scene, this.camera);
        }
      } catch {
        // Ignore transient WebGL frame errors
      }
    };

    this.frameId = requestAnimationFrame(tick);
  }

  /**
   * Per-frame game updates: movement, bots, viewmodel kinematics, ragdolls, timers
   */
  private update(delta: number): void {
    if (this.isPaused || this.isMatchOver) return;

    // 1. Timers
    if (this.fireTimer > 0) this.fireTimer -= delta;
    if (this.playerSpawnProtectionTimer > 0) this.playerSpawnProtectionTimer -= delta;
    if (this.playerLaunchTimer > 0) this.playerLaunchTimer = Math.max(0, this.playerLaunchTimer - delta);
    if (this.blastShakeTimer > 0) this.blastShakeTimer = Math.max(0, this.blastShakeTimer - delta);
    if (this.muzzleLight && this.muzzleLightTimer > 0) {
      this.muzzleLightTimer -= delta;
      if (this.muzzleLightTimer <= 0) {
        this.muzzleLight.intensity = 0;
      } else {
        this.muzzleLight.intensity = THREE.MathUtils.damp(this.muzzleLight.intensity, 0, 26, delta);
      }
    }

    if (this.isReloading) {
      this.reloadTimer -= delta;
      const cfg = WEAPON_CONFIGS[this.activeWeapon];
      const activeBrWep =
        this.gameMode === 'battle_royale'
          ? this.brBackpack.weapons[this.brBackpack.activeWeaponIndex]
          : undefined;
      const reloadDur = cfg.reloadTime * (activeBrWep?.reloadMultiplier ?? 1);
      const reloadProgress = Math.max(0, Math.min(1, 1 - (this.reloadTimer / reloadDur)));
      if (this.reloadTimer <= 0) {
        this.isReloading = false;
        if (this.gameMode === 'battle_royale') {
          const needed = cfg.magSize - this.currentAmmo[this.activeWeapon];
          const reserve = this.brBackpack.ammoReserve[this.activeWeapon] || 0;
          const load = Math.min(needed, reserve);
          this.currentAmmo[this.activeWeapon] += load;
          this.brBackpack.ammoReserve[this.activeWeapon] = reserve - load;
          this.callbacks.onAmmoUpdate(this.currentAmmo[this.activeWeapon], cfg.magSize, false, 1);
        } else {
          this.currentAmmo[this.activeWeapon] = cfg.magSize;
          this.callbacks.onAmmoUpdate(cfg.magSize, cfg.magSize, false, 1);
        }
      } else {
        this.callbacks.onAmmoUpdate(
          this.currentAmmo[this.activeWeapon],
          cfg.magSize,
          true,
          reloadProgress
        );
      }
    }

    // Fire check: desktop mouse supports auto weapons while mobile touch firing supports all weapons
    if (
      (this.isMouseDown && WEAPON_CONFIGS[this.activeWeapon].isAutomatic) ||
      this.isMobileFiring
    ) {
      this.tryShoot();
    }

    // Match Timer (Sector Domination, CTF & Battle Royale use their own dedicated round/zone managers)
    if (
      this.gameMode !== 'sector_domination' &&
      this.gameMode !== 'ctf' &&
      this.gameMode !== 'battle_royale'
    ) {
      this.matchTimeRemaining -= delta;
      if (this.gameMode === 'team') {
        this.teamHudTimer += delta;
        if (this.teamHudTimer >= 0.25) {
          this.teamHudTimer = 0;
          this.callbacks.onTeamScoreUpdate?.({
            redScore: this.teamScores.red,
            blueScore: this.teamScores.blue,
            targetKills: this.teamTargetKills,
            timeRemaining: Math.max(0, Math.ceil(this.matchTimeRemaining)),
            playerTeam: this.flagTeam,
          });
        }
      }
      if (this.matchTimeRemaining <= 0) {
        this.matchTimeRemaining = 0;
        if (this.gameMode === 'team') {
          const winner: FlagTeam | 'tie' =
            this.teamScores.red > this.teamScores.blue
              ? 'red'
              : this.teamScores.blue > this.teamScores.red
                ? 'blue'
                : 'tie';
          this.endMatch(winner === 'tie' ? true : winner === this.flagTeam);
        } else {
          // [Bug #9] Saat waktu habis, menang hanya bila kill pemain tertinggi dibanding semua bot
          const maxBotKills = this.botManager
            .getBots()
            .reduce((max, b) => Math.max(max, b.kills), 0);
          this.endMatch(this.stats.kills > maxBotKills);
        }
        return;
      }
    }

    // 2. Player Movement Input & Viewmodel Kinematics (or BR Plane / Skydive / Parachute Drop)
    if (this.gameMode === 'battle_royale' && this.brDropPhase !== 'grounded') {
      this.updateBRDropPhase(delta);
    } else if (this.isPlayerAlive) {
      const moveVec = new THREE.Vector3();
      const forward = new THREE.Vector3(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
      const right = new THREE.Vector3(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw));

      // Desktop custom movement bindings (+ arrow key fallback)
      const kb = this.getKeyBindings();
      if (this.keys[kb.forward] || this.keys['ArrowUp']) moveVec.add(forward);
      if (this.keys[kb.backward] || this.keys['ArrowDown']) moveVec.sub(forward);
      if (this.keys[kb.left] || this.keys['ArrowLeft']) moveVec.sub(right);
      if (this.keys[kb.right] || this.keys['ArrowRight']) moveVec.add(right);

      // Mobile Virtual Joystick movement
      if (Math.hypot(this.mobileMove.x, this.mobileMove.y) > 0.05) {
        moveVec.addScaledVector(right, this.mobileMove.x);
        moveVec.addScaledVector(forward, -this.mobileMove.y);
      }

      // Mobile Touch Look Delta
      if (this.mobileLook.x !== 0 || this.mobileLook.y !== 0) {
        this.mouseDeltaX += this.mobileLook.x * 2.2;
        this.mouseDeltaY += this.mobileLook.y * 2.2;
        const sensScale = this.getLookSensitivityMultiplier();
        const touchSens = this.settings.touchSensitivity * 0.003 * sensScale;
        const yMultiplier = (this.settings.invertY ? -1 : 1) * (this.settings.verticalSensitivity ?? 1.0);
        this.playerYaw -= this.mobileLook.x * touchSens;
        this.playerPitch -= this.mobileLook.y * touchSens * yMultiplier;
        this.playerPitch = Math.max(-Math.PI / 2.1, Math.min(Math.PI / 2.1, this.playerPitch));
        this.mobileLook.x = 0;
        this.mobileLook.y = 0;
      }

      // Smart Android / Touch Auto-Aim magnetic camera tracking
      if (this.isTouchDevice && (this.settings.mobileAutoAim ?? true)) {
        const lock = this.findAutoAimTarget();
        if (lock) {
          const toTarget = lock.aimPoint.clone().sub(this.camera.position);
          const horiz = Math.hypot(toTarget.x, toTarget.z);
          const desiredYaw = Math.atan2(-toTarget.x, -toTarget.z);
          const desiredPitch = Math.atan2(toTarget.y, Math.max(0.01, horiz));

          let yawDiff = desiredYaw - this.playerYaw;
          while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
          while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
          const pitchDiff = desiredPitch - this.playerPitch;

          const pullRate = this.isMobileFiring || this.isAimingDownSights ? 11.5 : 6.5;
          const factor = Math.min(1, pullRate * delta);
          this.playerYaw += yawDiff * factor;
          this.playerPitch = Math.max(
            -Math.PI / 2.1,
            Math.min(Math.PI / 2.1, this.playerPitch + pitchDiff * factor)
          );
          if (!this.lastAutoAimLocked) {
            this.lastAutoAimLocked = true;
            this.callbacks.onAutoAimLock?.(true);
          }
        } else if (this.lastAutoAimLocked) {
          this.lastAutoAimLocked = false;
          this.callbacks.onAutoAimLock?.(false);
        }
      } else if (this.lastAutoAimLocked) {
        this.lastAutoAimLocked = false;
        this.callbacks.onAutoAimLock?.(false);
      }

      if (moveVec.lengthSq() > 0) {
        moveVec.normalize();
      }

      const mustStayCrouched =
        !this.isCrouching &&
        this.currentEyeHeight < 1.45 &&
        !this.physics.canStandUp(this.playerPos, 0.34, 1.75);
      const effectiveCrouch = this.isCrouching || mustStayCrouched;
      const entityHeight = effectiveCrouch ? 1.15 : 1.75;
      const targetEyeHeight = effectiveCrouch ? 0.95 : 1.55;
      this.currentEyeHeight = THREE.MathUtils.damp(this.currentEyeHeight, targetEyeHeight, 12, delta);

      const isSprinting =
        !effectiveCrouch && (this.keys[kb.sprint] || this.keys['ShiftRight']);
      const targetSpeed = this.isAimingDownSights
        ? 4.8
        : effectiveCrouch
          ? 4.4
          : isSprinting
            ? 11.0
            : 8.0;

      // Calculate strafe input for dynamic camera roll (-1 left, +1 right)
      let strafeInput = 0;
      if (this.keys[kb.left] || this.keys['ArrowLeft']) strafeInput -= 1;
      if (this.keys[kb.right] || this.keys['ArrowRight']) strafeInput += 1;
      if (Math.abs(this.mobileMove.x) > 0.05) strafeInput += this.mobileMove.x;

      this.currentStrafeFactor = THREE.MathUtils.damp(this.currentStrafeFactor, strafeInput, 10, delta);

      // Friction / acceleration interpolation (preserve blast knockback momentum while launched)
      if (this.playerLaunchTimer > 0) {
        const airDrag = Math.max(0, 1 - delta * 1.1);
        this.playerVel.x *= airDrag;
        this.playerVel.z *= airDrag;
      } else {
        this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, moveVec.x * targetSpeed, 12, delta);
        this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, moveVec.z * targetSpeed, 12, delta);
      }

      // Jump
      if (this.keys[kb.jump] && this.isGrounded) {
        this.isCrouching = false;
        this.playerVel.y = 10.5;
        this.isGrounded = false;
        soundEngine.playJump();
      }

      // Physics integration & collision resolution
      const physRes = this.physics.moveEntity(
        this.playerPos,
        this.playerVel,
        0.35,
        entityHeight,
        delta,
        28
      );

      this.playerPos.copy(physRes.newPosition);
      this.playerVel.copy(physRes.newVelocity);
      this.isGrounded = physRes.isGrounded;
      if (this.isGrounded && this.playerLaunchTimer > 0 && this.playerLaunchTimer < 0.55) {
        this.playerLaunchTimer = 0;
      }

      // Chasm / Jurang fall elimination
      if (this.abyssFloorY < 0 && this.playerPos.y < -12) {
        this.applyDamageToPlayer(999, 'Abyss Chasm', 'cyan', 'sniper');
      }

      // Jump Pad Trigger
      if (physRes.jumpPadHit) {
        this.playerVel.y = physRes.jumpPadHit.jumpPower || 20;
        soundEngine.playJumpPad();
      }

      // Sync Camera Position
      this.camera.position.set(
        this.playerPos.x,
        this.playerPos.y + this.currentEyeHeight,
        this.playerPos.z
      );

      // Dynamic Camera Strafe Roll & Turn Banking ("Miring")
      const tiltScale = this.settings.cameraTiltAmount ?? 1.0;
      const targetCameraRoll = (this.currentStrafeFactor * 0.054 - this.mouseDeltaX * 0.00035) * tiltScale;
      this.cameraRoll = THREE.MathUtils.damp(this.cameraRoll, targetCameraRoll, 10, delta);

      // Camera orientation (Yaw + Pitch + Dynamic Roll + Recoil + Blast Shake)
      const shakePower = this.blastShakeTimer > 0 ? Math.min(1, this.blastShakeTimer / 0.5) * 0.095 : 0;
      const shakeX = shakePower > 0 ? (Math.random() - 0.5) * shakePower * 2 : 0;
      const shakeY = shakePower > 0 ? (Math.random() - 0.5) * shakePower * 2 : 0;
      const shakeZ = shakePower > 0 ? (Math.random() - 0.5) * shakePower * 1.4 : 0;
      const euler = new THREE.Euler(
        this.playerPitch + this.recoilPitch + shakeX,
        this.playerYaw + this.recoilYaw + shakeY,
        this.cameraRoll + this.recoilRoll + shakeZ,
        'YXZ'
      );
      this.camera.quaternion.setFromEuler(euler);

      // Damping recoil back to center
      this.recoilPitch = THREE.MathUtils.damp(this.recoilPitch, 0, 16, delta);
      this.recoilYaw = THREE.MathUtils.damp(this.recoilYaw, 0, 16, delta);
      this.recoilZ = THREE.MathUtils.damp(this.recoilZ, 0, 14, delta);
      this.recoilRoll = THREE.MathUtils.damp(this.recoilRoll, 0, 16, delta);

      // Weapon Sway from mouse look & touch look
      const maxSway = 0.18;
      const targetSwayYaw = THREE.MathUtils.clamp(-this.mouseDeltaX * 0.0016, -maxSway, maxSway);
      const targetSwayPitch = THREE.MathUtils.clamp(-this.mouseDeltaY * 0.0016, -maxSway, maxSway);
      const targetSwayRoll = THREE.MathUtils.clamp(this.mouseDeltaX * 0.0022, -maxSway, maxSway);

      this.weaponSwayYaw = THREE.MathUtils.damp(this.weaponSwayYaw, targetSwayYaw, 12, delta);
      this.weaponSwayPitch = THREE.MathUtils.damp(this.weaponSwayPitch, targetSwayPitch, 12, delta);
      this.weaponSwayRoll = THREE.MathUtils.damp(this.weaponSwayRoll, targetSwayRoll, 12, delta);

      this.mouseDeltaX = THREE.MathUtils.damp(this.mouseDeltaX, 0, 15, delta);
      this.mouseDeltaY = THREE.MathUtils.damp(this.mouseDeltaY, 0, 15, delta);

      // Viewmodel Weapon Bobbing & Tilting
      const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
      if (horizSpeed > 0.5 && this.isGrounded) {
        this.weaponBobTime += delta * horizSpeed * 1.5;
      }

      const bobX = Math.cos(this.weaponBobTime) * 0.016;
      const bobY = Math.abs(Math.sin(this.weaponBobTime)) * 0.02;
      const bobRoll = Math.sin(this.weaponBobTime) * 0.045; // Organic walking tilt
      const bobPitch = Math.cos(this.weaponBobTime * 2) * 0.022;

      // 4-Phase Procedural Reload Kinematics
      let reloadOffsetX = 0;
      let reloadOffsetY = 0;
      let reloadOffsetZ = 0;
      let reloadRotX = 0;
      let reloadRotY = 0;
      let reloadRotZ = 0;

      if (this.isReloading) {
        const cfg = WEAPON_CONFIGS[this.activeWeapon];
        const progress = Math.max(0, Math.min(1, 1 - (this.reloadTimer / cfg.reloadTime)));

        if (progress < 0.28) {
          // Phase 1: Lower weapon & cant sideways to eject magazine
          const t = progress / 0.28;
          const ease = Math.sin(t * (Math.PI / 2));
          reloadOffsetY = -0.22 * ease;
          reloadOffsetZ = 0.08 * ease;
          reloadRotZ = 0.28 * ease;
          reloadRotX = 0.16 * ease;
          reloadOffsetX = -0.04 * ease;
        } else if (progress < 0.65) {
          // Phase 2: Mag insert slap upward bump
          const t = (progress - 0.28) / 0.37;
          const bump = Math.sin(t * Math.PI);
          reloadOffsetY = -0.22 + bump * 0.05;
          reloadOffsetZ = 0.08 - bump * 0.03;
          reloadRotZ = 0.28 - bump * 0.12;
          reloadRotX = 0.16 + bump * 0.08;
          reloadOffsetX = -0.04;
        } else {
          // Phase 3: Cocking / charging handle rack & return to ready stance
          const t = (progress - 0.65) / 0.35;
          const rack = Math.sin(t * Math.PI);
          const returnEase = 1 - t;
          reloadOffsetY = -0.22 * returnEase;
          reloadOffsetZ = 0.08 * returnEase + rack * 0.04;
          reloadRotZ = 0.28 * returnEase;
          reloadRotX = 0.16 * returnEase + rack * 0.06;
          reloadOffsetX = -0.04 * returnEase;
        }
      }

      // Live transforming animation & shifting aura light for Legendary weapons
      this.legendaryElapsed += delta;
      const holdingLegendaryAwp = this.activeWeapon === 'sniper' && this.hasLegendaryAwp;
      const holdingLegendaryRifle = this.activeWeapon === 'rifle' && this.hasLegendaryRifle;
      const holdingLegendaryPistol = this.activeWeapon === 'pistol' && this.hasLegendaryPistol;
      const holdingLegendaryShotgun = this.activeWeapon === 'shotgun' && this.hasLegendaryShotgun;
      const holdingLegendaryRocket = this.activeWeapon === 'rocket' && this.hasLegendaryRocket;
      const targetOverdrive = holdingLegendaryAwp
        ? this.isAimingDownSights
          ? 0.85
          : 0.36 + Math.sin(this.legendaryElapsed * 2.2) * 0.14
        : 0;
      this.legendaryOverdrive = THREE.MathUtils.damp(
        this.legendaryOverdrive,
        targetOverdrive,
        3.2,
        delta
      );
      const targetRifleHeat = holdingLegendaryRifle
        ? this.isAimingDownSights
          ? 0.55
          : 0.18 + Math.sin(this.legendaryElapsed * 2.6) * 0.08
        : 0;
      this.rifleHeat = THREE.MathUtils.damp(this.rifleHeat, targetRifleHeat, 2.2, delta);
      const targetPistolVenom = holdingLegendaryPistol
        ? this.isAimingDownSights
          ? 0.62
          : 0.22 + Math.sin(this.legendaryElapsed * 3.0) * 0.09
        : 0;
      this.pistolVenom = THREE.MathUtils.damp(this.pistolVenom, targetPistolVenom, 2.8, delta);
      this.pistolSlideKick = THREE.MathUtils.damp(this.pistolSlideKick, 0, 14, delta);

      const targetShotgunFrost = holdingLegendaryShotgun
        ? this.isAimingDownSights
          ? 0.68
          : 0.26 + Math.sin(this.legendaryElapsed * 2.4) * 0.1
        : 0;
      this.shotgunFrost = THREE.MathUtils.damp(this.shotgunFrost, targetShotgunFrost, 2.6, delta);
      this.shotgunPumpPulse = THREE.MathUtils.damp(this.shotgunPumpPulse, 0, 7.5, delta);

      const targetRocketCharge = holdingLegendaryRocket
        ? this.isAimingDownSights
          ? 0.72
          : 0.28 + Math.sin(this.legendaryElapsed * 2.2) * 0.11
        : 0;
      this.rocketCharge = THREE.MathUtils.damp(this.rocketCharge, targetRocketCharge, 2.4, delta);
      this.rocketFirePulse = THREE.MathUtils.damp(this.rocketFirePulse, 0, 4.5, delta);

      if (holdingLegendaryAwp) {
        const cfg = WEAPON_CONFIGS.sniper;
        const rProg = this.isReloading
          ? Math.max(0, Math.min(1, 1 - this.reloadTimer / cfg.reloadTime))
          : 0;
        updateLegendaryAwpAnimation(
          this.weaponModels.sniper,
          this.legendaryElapsed,
          delta,
          this.legendaryOverdrive,
          rProg,
          this.isReloading
        );
        if (this.legendaryAuraLight) {
          const ph = (this.legendaryElapsed * 1.1) % 3;
          const r = ph < 1 ? ph * 0.96 : ph < 2 ? 0.96 - (ph - 1) * 0.11 : 0.85 * (1 - (ph - 2));
          const g = ph < 1 ? 0.72 - ph * 0.1 : ph < 2 ? 0.62 - (ph - 1) * 0.35 : 0.27 + (ph - 2) * 0.45;
          const b = ph < 1 ? 0.83 - ph * 0.79 : ph < 2 ? 0.04 + (ph - 1) * 0.9 : 0.94;
          this.legendaryAuraLight.color.setRGB(r, g, b);
          this.legendaryAuraLight.intensity = 1.0 + this.legendaryOverdrive * 1.25;
        }
      } else if (holdingLegendaryRifle) {
        const cfg = WEAPON_CONFIGS.rifle;
        const rProg = this.isReloading
          ? Math.max(0, Math.min(1, 1 - this.reloadTimer / cfg.reloadTime))
          : 0;
        updateLegendaryRifleAnimation(
          this.weaponModels.rifle,
          this.legendaryElapsed,
          delta,
          this.rifleHeat,
          rProg,
          this.isReloading
        );
        if (this.legendaryAuraLight) {
          const flicker = 0.5 + 0.5 * Math.sin(this.legendaryElapsed * 9.5);
          this.legendaryAuraLight.color.setRGB(
            0.92 + flicker * 0.08,
            0.22 + flicker * 0.36,
            0.05 + flicker * 0.06
          );
          this.legendaryAuraLight.intensity = 0.95 + this.rifleHeat * 1.25;
        }
      } else if (holdingLegendaryPistol) {
        const cfg = WEAPON_CONFIGS.pistol;
        const rProg = this.isReloading
          ? Math.max(0, Math.min(1, 1 - this.reloadTimer / cfg.reloadTime))
          : 0;
        updateLegendaryPistolAnimation(
          this.weaponModels.pistol,
          this.legendaryElapsed,
          delta,
          this.pistolVenom,
          rProg,
          this.isReloading,
          this.pistolSlideKick
        );
        if (this.legendaryAuraLight) {
          const pulse = 0.5 + 0.5 * Math.sin(this.legendaryElapsed * 5.2);
          this.legendaryAuraLight.color.setRGB(
            0.06 + pulse * 0.45,
            0.78 + pulse * 0.14,
            0.35 + (1 - pulse) * 0.5
          );
          this.legendaryAuraLight.intensity = 0.85 + this.pistolVenom * 1.15;
        }
      } else if (holdingLegendaryShotgun) {
        const cfg = WEAPON_CONFIGS.shotgun;
        const rProg = this.isReloading
          ? Math.max(0, Math.min(1, 1 - this.reloadTimer / cfg.reloadTime))
          : 0;
        updateLegendaryShotgunAnimation(
          this.weaponModels.shotgun,
          this.legendaryElapsed,
          delta,
          this.shotgunFrost,
          rProg,
          this.isReloading,
          this.shotgunPumpPulse
        );
        if (this.legendaryAuraLight) {
          const pulse = 0.5 + 0.5 * Math.sin(this.legendaryElapsed * 4.4);
          this.legendaryAuraLight.color.setRGB(
            0.08 + pulse * 0.35,
            0.56 + pulse * 0.32,
            0.88 + (1 - pulse) * 0.12
          );
          this.legendaryAuraLight.intensity = 0.95 + this.shotgunFrost * 1.25;
        }
      } else if (holdingLegendaryRocket) {
        const cfg = WEAPON_CONFIGS.rocket;
        const rProg = this.isReloading
          ? Math.max(0, Math.min(1, 1 - this.reloadTimer / cfg.reloadTime))
          : 0;
        updateLegendaryRocketAnimation(
          this.weaponModels.rocket,
          this.legendaryElapsed,
          delta,
          this.rocketCharge,
          rProg,
          this.isReloading,
          this.rocketFirePulse
        );
        if (this.legendaryAuraLight) {
          const pulse = 0.5 + 0.5 * Math.sin(this.legendaryElapsed * 4.8);
          this.legendaryAuraLight.color.setRGB(
            0.54 + pulse * 0.41,
            0.22 + (1 - pulse) * 0.14,
            0.96 - pulse * 0.58
          );
          this.legendaryAuraLight.intensity = 1.05 + this.rocketCharge * 1.3;
        }
      } else if (this.legendaryAuraLight) {
        this.legendaryAuraLight.intensity = 0;
      }

      // Hide 3D sniper viewmodel while 8x scope overlay is active so optic/barrel never blocks the lens
      const isSniperScoped =
        this.isAimingDownSights && this.activeWeapon === 'sniper' && !this.isReloading;
      this.weaponRig.visible = !isSniperScoped;

      // Weapon Position
      const targetRigPos = this.isAimingDownSights
        ? new THREE.Vector3(0, -0.155, -0.32 + this.recoilZ) // Centered for ADS
        : new THREE.Vector3(
            0.23 + bobX + reloadOffsetX,
            -0.22 - bobY + reloadOffsetY,
            -0.44 + this.recoilZ + reloadOffsetZ
          );

      this.weaponRig.position.lerp(targetRigPos, 16 * delta);

      // Weapon Rotation (Authentic canted/tilted weapon holding angle + reload kinematics)
      let targetRotX = 0.04 + this.weaponSwayPitch - this.recoilPitch * 1.2 + bobPitch + reloadRotX;
      let targetRotY = 0.13 + this.weaponSwayYaw + reloadRotY;
      let targetRotZ =
        -0.09 +
        this.weaponSwayRoll +
        this.currentStrafeFactor * 0.09 +
        bobRoll +
        this.recoilRoll +
        reloadRotZ;

      if (this.isAimingDownSights) {
        targetRotX = 0;
        targetRotY = 0;
        targetRotZ = 0;
      }

      this.weaponRig.rotation.x = THREE.MathUtils.damp(this.weaponRig.rotation.x, targetRotX, 16, delta);
      this.weaponRig.rotation.y = THREE.MathUtils.damp(this.weaponRig.rotation.y, targetRotY, 16, delta);
      this.weaponRig.rotation.z = THREE.MathUtils.damp(this.weaponRig.rotation.z, targetRotZ, 16, delta);

      // Smooth FOV interpolation for ADS
      const targetFov = this.isAimingDownSights
        ? WEAPON_CONFIGS[this.activeWeapon].zoomFov
        : this.settings.fov;
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 14, delta);
      this.camera.updateProjectionMatrix();
    } else {
      // Animated death camera collapse & respawn countdown
      this.deathTimer -= delta;

      // Death camera collapse:
      // Player collapses onto the floor, camera drops to floor level (~0.22m) and rolls onto side/shoulder
      const targetDeathCamY = this.playerPos.y + 0.22;
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetDeathCamY, 6, delta);
      this.playerPitch = THREE.MathUtils.damp(this.playerPitch, -0.38, 4, delta);
      this.cameraRoll = THREE.MathUtils.damp(this.cameraRoll, 0.75, 4.5, delta);

      const euler = new THREE.Euler(this.playerPitch, this.playerYaw, this.cameraRoll, 'YXZ');
      this.camera.quaternion.setFromEuler(euler);

      // Weapon rig drops out of hands and hides
      this.weaponRig.position.y = THREE.MathUtils.damp(this.weaponRig.position.y, -1.2, 8, delta);
      if (this.weaponRig.position.y < -0.85) {
        this.weaponRig.visible = false;
      }

      // Notify HUD with countdown
      const countdownSecs = Math.max(0, Math.ceil(this.deathTimer));
      if (this.killerInfo) {
        this.callbacks.onDeathStateUpdate?.(
          true,
          countdownSecs,
          this.killerInfo.name,
          this.killerInfo.color,
          this.killerInfo.weapon
        );
      }

      // Once countdown finishes, respawn
      if (this.deathTimer <= 0) {
        this.respawnPlayer();
      }
    }

    // 3. Update Bots (berikan waktu perlindungan spawn agar pemain sempat bersiap)
    const isPrepPhase = this.sectorManager?.isPrepPhase() ?? false;
    const isRoundOver = this.sectorManager?.isRoundOver() ?? false;
    const ctfContext = this.ctfManager
      ? (() => {
          const st = this.ctfManager.getState();
          return {
            redFlag: st.flags.red,
            blueFlag: st.flags.blue,
            redBasePos: this.ctfManager.getBasePosition('red'),
            blueBasePos: this.ctfManager.getBasePosition('blue'),
          };
        })()
      : undefined;

    let brBotContext;
    if (this.gameMode === 'battle_royale' && this.brZoneManager) {
      this.brMatchTimer += delta;
      this.brZoneManager.update(delta);
      this.brLootManager?.update(delta, this.playerPos.x, this.playerPos.z);
      this.updateBRGrenades(delta);

      // Safe zone damage to player
      if (this.isPlayerAlive && this.brZoneManager.isOutside(this.playerPos.x, this.playerPos.z)) {
        this.brZoneDmgAccum += this.brZoneManager.damagePerSecond * delta;
        if (this.brZoneDmgAccum >= 1) {
          const tickDmg = Math.floor(this.brZoneDmgAccum);
          this.brZoneDmgAccum -= tickDmg;
          this.applyDamageToPlayer(tickDmg, 'Safe Zone', 'cyan', 'rifle');
        }
      } else {
        this.brZoneDmgAccum = 0;
      }

      // Medkit healing progress
      if (this.brIsHealing && this.isPlayerAlive) {
        this.brHealTimer -= delta;
        if (this.brHealTimer <= 0) {
          this.brIsHealing = false;
          if (this.brBackpack.medkits > 0) {
            this.brBackpack.medkits -= 1;
            this.playerHealth = Math.min(this.playerMaxHealth, this.playerHealth + 60);
            this.callbacks.onHealthUpdate(this.playerHealth, this.playerMaxHealth);
            soundEngine.playReload();
          }
        }
      }

      // Auto-pickup ammo/consumables & auto-equip first weapon when walking right onto it
      if (this.brDropPhase === 'grounded' && this.isPlayerAlive && this.brLootManager) {
        this.brAutoLootTimer += delta;
        if (this.brAutoLootTimer >= 0.14) {
          this.brAutoLootTimer = 0;
          const nearAuto = this.brLootManager.findNearestLoot(
            this.playerPos.x,
            this.playerPos.y,
            this.playerPos.z,
            2.35
          );
          if (nearAuto && !nearAuto.isContainer) {
            const shouldAuto =
              !isWeaponCategory(nearAuto.category) || this.brBackpack.weapons.length === 0;
            if (shouldAuto) {
              this.pickupNearbyLoot();
            }
          }
        }
      }

      this.brHudTimer += delta;
      if (this.brHudTimer >= 0.16) {
        this.brHudTimer = 0;
        this.callbacks.onBattleRoyaleUpdate?.(this.getBattleRoyaleState());
      }

      brBotContext = {
        centerX: this.brZoneManager.centerX,
        centerZ: this.brZoneManager.centerZ,
        radius: this.brZoneManager.radius,
        nextCenterX: this.brZoneManager.nextCenterX,
        nextCenterZ: this.brZoneManager.nextCenterZ,
        difficulty: this.brBotDifficulty,
        zoneDps: this.brZoneManager.damagePerSecond,
        planePos: this.brDropPlane?.active ? this.brDropPlane.position : undefined,
        planeProgress: this.brDropPlane ? this.brDropPlane.progress : 1,
        onNearestLootPos: (x: number, z: number, weaponsOnly = false) => {
          if (!this.brLootManager) return null;
          let bestPos: THREE.Vector3 | null = null;
          let bestDistSq = weaponsOnly ? 140 * 140 : 40 * 40;
          for (const item of this.brLootManager.items) {
            if (item.pickedUp) continue;
            if (weaponsOnly && !isWeaponCategory(item.category)) continue;
            const dx = item.position[0] - x;
            const dz = item.position[2] - z;
            const dSq = dx * dx + dz * dz;
            if (dSq < bestDistSq) {
              bestDistSq = dSq;
              bestPos = new THREE.Vector3(item.position[0], item.position[1], item.position[2]);
            }
          }
          return bestPos;
        },
        onTryLoot: (bot: BotEntity) => {
          const near = this.brLootManager?.findNearestLoot(
            bot.position.x,
            bot.position.y,
            bot.position.z,
            2.9
          );
          if (!near) return;
          const picked = this.brLootManager?.pickupItem(near.id);
          if (!picked) return;
          if (isWeaponCategory(picked.category) && picked.weaponType) {
            bot.weapon = picked.weaponType;
            bot.hasWeapon = true;
            bot.weaponRarity = picked.rarity;
            bot.damageMultiplier = LOOT_RARITIES[picked.rarity].damageMultiplier;
          } else if (picked.category === 'armor') {
            bot.armor = Math.min(100, (bot.armor || 0) + 50);
          } else if (picked.category === 'medkit') {
            bot.medkits = Math.min(3, (bot.medkits || 0) + 1);
          }
        },
        onZoneDamage: (bot: BotEntity, amount: number) => {
          bot.health -= amount;
          if (bot.health <= 0 && bot.isAlive) {
            bot.health = 0;
            bot.isAlive = false;
            bot.rig.root.visible = false;
            this.brLastElimination = {
              id: `${Date.now()}_zone_${bot.id}`,
              victimName: bot.name,
              victimIsBot: true,
              killerName: 'Safe Zone',
              killerIsBot: false,
              cause: 'zone',
              timestamp: Date.now(),
            };
            const aliveBots = this.botManager.getBots().filter((b) => b.isAlive).length;
            this.callbacks.onBattleRoyaleUpdate?.(this.getBattleRoyaleState());
            if (aliveBots === 0 && this.isPlayerAlive) {
              this.brPlacement = 1;
              this.endMatch(true);
            }
          }
        },
      };
    }

    this.botManager.update(
      delta,
      this.playerPos,
      this.isPlayerAlive && this.playerSpawnProtectionTimer <= 0 && !isPrepPhase && !isRoundOver,
      this.handleBotFire,
      this.sectorManager
        ? {
            isPrepPhase,
            sectors: this.sectorManager.getSectorsSnapshot(),
          }
        : undefined,
      ctfContext,
      brBotContext
    );

    // 4. [Bug #6] Update Visual Effects & Rocket collisions (against map blocks + bots + player)
    const bots = this.botManager.getBots();
    const rocketTargets: RocketTarget[] = [
      { id: 'player', position: this.playerPos, isAlive: this.isPlayerAlive },
      ...bots.map((b) => ({ id: b.id, position: b.position, isAlive: b.isAlive })),
    ];

    const vfxUpdate = this.vfx.update(delta, this.physics, rocketTargets);
    const isTeamBased =
      this.gameMode === 'team' ||
      this.gameMode === 'sector_domination' ||
      this.gameMode === 'ctf';

    vfxUpdate.rocketHits.forEach((hit) => {
      if (hit.isLegendarySingularity) {
        soundEngine.playLegendaryRocketExplosion();
        this.blastShakeTimer = Math.max(this.blastShakeTimer, 0.52);
      } else {
        soundEngine.playExplosion();
        this.blastShakeTimer = Math.max(this.blastShakeTimer, 0.34);
      }

      const isPlayerRocket = hit.shooterId === 'player';
      const attackerBot = !isPlayerRocket
        ? bots.find((b) => b.id === hit.shooterId)
        : undefined;

      // Rocket blast can detonate nearby explosive cars!
      if (this.vehicleManager) {
        const explodedCars = this.vehicleManager.damageCarsInRadius(
          hit.position,
          8.5,
          hit.damage * 1.25,
          hit.shooterId
        );
        explodedCars.forEach((c) => this.handleCarExplosion(c, hit.shooterId));
      }

      // [Bug #7] Splash damage & upward blast launch on player
      const playerCenter = this.playerPos.clone().add(new THREE.Vector3(0, 0.9, 0));
      const distToPlayer = Math.min(
        hit.position.distanceTo(this.playerPos),
        hit.position.distanceTo(playerCenter)
      );
      if (this.isPlayerAlive && distToPlayer < 6.8 && !isPrepPhase && !isRoundOver) {
        const falloff = 1 - distToPlayer / 6.8;
        const pushDir = playerCenter.clone().sub(hit.position);
        pushDir.y = 0;
        if (pushDir.lengthSq() > 1e-4) pushDir.normalize();
        else pushDir.set(0, 0, 1);
        this.playerVel.x = pushDir.x * (4 + falloff * 10);
        this.playerVel.z = pushDir.z * (4 + falloff * 10);
        this.playerVel.y = Math.max(this.playerVel.y, 11.5 + falloff * 5.5);
        this.isGrounded = false;
        this.playerLaunchTimer = Math.max(this.playerLaunchTimer, 0.58);

        const isFriendlyBotRocket = isTeamBased && attackerBot?.team === 'ally';
        if (!isFriendlyBotRocket) {
          let splashDmg = Math.round(hit.damage * falloff);
          if (isPlayerRocket) {
            splashDmg = Math.min(35, Math.round(splashDmg * 0.35));
          }
          if (splashDmg > 0) {
            this.applyDamageToPlayer(
              splashDmg,
              attackerBot ? attackerBot.name : 'Self Rocket',
              attackerBot ? attackerBot.color : this.playerColor,
              'rocket',
              attackerBot
            );
          }
        }
      }

      // [Bug #7 & #10] Splash damage on bots dengan kredit kill sesuai shooterId
      let playerRocketHitBot = false;
      bots.forEach((b) => {
        if (!b.isAlive || isPrepPhase || isRoundOver) return;
        // Di mode team/sector_domination, abaikan rekan satu tim
        if (isTeamBased) {
          if (isPlayerRocket && b.team === 'ally') return;
          if (attackerBot && b.team === attackerBot.team) return;
        } else if (attackerBot && b.id === attackerBot.id) {
          // Bot di FFA tidak melukai diri sendiri dengan splash roketnya
          return;
        }

        const botCenter = b.position.clone().add(new THREE.Vector3(0, 0.9, 0));
        const dist = Math.min(hit.position.distanceTo(b.position), hit.position.distanceTo(botCenter));
        if (dist < 6.8) {
          const falloff = 1 - dist / 6.8;
          const splashDmg = Math.round(hit.damage * falloff);
          if (splashDmg <= 0) return;

          const dir = b.position.clone().sub(hit.position);
          if (dir.lengthSq() > 1e-6) dir.normalize();
          else dir.set(0, 1, 0);

          // Launch bot upward from rocket blast!
          b.velocity.x = dir.x * (4 + falloff * 11);
          b.velocity.z = dir.z * (4 + falloff * 11);
          b.velocity.y = 11.5 + falloff * 6.5;
          b.isGrounded = false;
          b.launchTimer = Math.max(b.launchTimer, 0.95);
          b.hitFlinchTimer = Math.max(b.hitFlinchTimer, 0.35);

          if (isPlayerRocket) {
            playerRocketHitBot = true;
            this.applyDamageToBot(b, splashDmg, false, dir, 'player', 'rocket');
            if (this.settings.showDamageNumbers) {
              this.vfx.addDamageIndicator(splashDmg, false, botCenter, this.camera);
            }
          } else if (attackerBot) {
            // Roket bot tidak pernah menambah stats pemain
            this.applyDamageToBot(b, splashDmg, false, dir, attackerBot, 'rocket');
          }
        }
      });

      if (isPlayerRocket && playerRocketHitBot) {
        this.stats.shotsHit++;
        soundEngine.playHit(false);
        this.callbacks.onHitMarker({
          active: true,
          isHeadshot: false,
          time: Date.now(),
        });
        this.callbacks.onStatsUpdate({ ...this.stats });
      }
    });

    // 4a-ii. Update explosive burning cars (wreck flames, smoke plumes, hood warning fire & respawn)
    this.vehicleManager?.update(
      delta,
      (pos) => this.vfx.spawnSmokePuff(pos),
      (pos) => this.vfx.spawnRisingEmber(pos)
    );

    // 4b. Sector Domination Objective & Round Timer Update
    if (this.sectorManager) {
      const sectorRes = this.sectorManager.update(
        delta,
        this.playerPos,
        this.isPlayerAlive,
        bots.map((b) => ({
          position: b.position,
          isAlive: b.isAlive,
          team: b.dominationTeam || 'defenders',
        })),
        (burstPos, colorNum) => {
          this.vfx.spawnImpact(burstPos, new THREE.Vector3(0, 1, 0), colorNum, 16);
        }
      );

      if (sectorRes.phaseJustBecameActive) {
        this.playerSpawnProtectionTimer = 0;
      }

      if (sectorRes.roundEndedWinner) {
        this.isMouseDown = false;
        this.isMobileFiring = false;
        this.isAimingDownSights = false;
        this.keys = {};
        this.exitPointerLock();
      }

      if (sectorRes.shouldNotifyHud || sectorRes.roundEndedWinner) {
        this.callbacks.onSectorDominationUpdate?.(this.sectorManager.getState());
      }
    }

    // 4b-ii. Capture The Flag Objective & Timer Update
    if (this.ctfManager) {
      const participants = [
        {
          id: 'player',
          name: 'You',
          team: this.flagTeam,
          position: this.playerPos,
          isAlive: this.isPlayerAlive,
        },
        ...bots.map((b) => ({
          id: b.id,
          name: b.name,
          team: b.flagTeam || (b.team === 'ally' ? this.flagTeam : this.flagTeam === 'red' ? 'blue' : 'red'),
          position: b.position,
          isAlive: b.isAlive,
        })),
      ];

      const ctfRes = this.ctfManager.update(delta, participants, (team, burstPos) => {
        this.vfx.spawnImpact(
          burstPos,
          new THREE.Vector3(0, 1, 0),
          team === 'red' ? 0xef4444 : 0x3b82f6,
          18
        );
      });

      if (ctfRes.shouldNotifyHud || ctfRes.matchEndedVictory !== null) {
        this.callbacks.onCTFUpdate?.(this.ctfManager.getState());
      }
      if (ctfRes.matchEndedVictory !== null) {
        this.endMatch(ctfRes.matchEndedVictory);
        return;
      }
    }

    // 4c. Throttled Minimap Radar Sync (~12.5 Hz)
    this.minimapSyncTimer += delta;
    if (this.minimapSyncTimer >= 0.08) {
      this.minimapSyncTimer = 0;
      this.callbacks.onMinimapUpdate?.(this.getMinimapSnapshot());
    }

    const currentDamageCount = this.vfx.damageIndicators.length;
    if (currentDamageCount > 0 || this.lastDamageIndicatorCount > 0) {
      this.callbacks.onDamageIndicatorsUpdate([...this.vfx.damageIndicators]);
      this.lastDamageIndicatorCount = currentDamageCount;
    }

    // 5. Update Tumbling Ragdoll Limbs
    for (let i = this.activeRagdolls.length - 1; i >= 0; i--) {
      const rag = this.activeRagdolls[i];
      rag.life -= delta;
      rag.velocity.y -= 24 * delta; // Gravity

      rag.mesh.position.addScaledVector(rag.velocity, delta);
      rag.mesh.rotation.x += rag.angularVelocity.x * delta;
      rag.mesh.rotation.y += rag.angularVelocity.y * delta;
      rag.mesh.rotation.z += rag.angularVelocity.z * delta;

      // Bounce off floor (or deep abyss floor on chasm maps)
      const ragFloorY = this.abyssFloorY < 0 ? -59.5 : 0.1;
      if (rag.mesh.position.y < ragFloorY) {
        rag.mesh.position.y = ragFloorY;
        rag.velocity.y *= -0.35;
        rag.velocity.x *= 0.7;
        rag.velocity.z *= 0.7;
      }

      // Fade out near end of life
      if (rag.life <= 0.8) {
        const alpha = Math.max(0, rag.life / 0.8);
        rag.mesh.scale.set(alpha, alpha, alpha);
      }

      if (rag.life <= 0) {
        this.scene.remove(rag.mesh);
        this.activeRagdolls.splice(i, 1);

        // [Bug #8] Dispose geometri ragdoll dan material jika tidak dipakai part ragdoll aktif lain
        rag.mesh.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.geometry.dispose();
            const mat = child.material;
            if (mat && !Array.isArray(mat)) {
              const stillUsed = this.activeRagdolls.some(
                (other) => other.mesh instanceof THREE.Mesh && other.mesh.material === mat
              );
              if (!stillUsed) {
                mat.dispose();
              }
            }
          }
        });
      }
    }
  }

  public destroy(): void {
    this.isDestroyed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    if (this.respawnTimeoutId !== null) {
      clearTimeout(this.respawnTimeoutId);
      this.respawnTimeoutId = null;
    }

    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('touchstart', this.handleTouchActivity);
    this.renderer.domElement.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('wheel', this.handleWheel);
    window.removeEventListener('resize', this.handleResize);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    document.removeEventListener('pointerlockerror', this.handlePointerLockError);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.exitPointerLock();

    // [Bug #8] Bersihkan semua ragdoll, VFX (termasuk geometri/material shared), bot, sektor, mesh peta, dan weapon rig
    this.clearRagdolls();
    this.vfx.dispose();
    this.botManager.clear();
    if (this.vehicleManager) {
      this.vehicleManager.clear();
      this.vehicleManager = null;
    }
    if (this.sectorManager) {
      this.sectorManager.dispose();
      this.sectorManager = null;
    }
    if (this.ctfManager) {
      this.ctfManager.dispose();
      this.ctfManager = null;
    }
    if (this.brLootManager) {
      this.brLootManager.dispose();
      this.brLootManager = null;
    }
    if (this.brZoneManager) {
      this.brZoneManager.dispose();
      this.brZoneManager = null;
    }
    if (this.brDropPlane) {
      this.brDropPlane.dispose();
      this.brDropPlane = null;
    }
    this.clearBRPlayerParachute();
    this.clearBRGrenades();

    for (const mesh of [...this.mapMeshes, ...this.decorativeMeshes]) {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else if (mesh.material) {
        mesh.material.dispose();
      }
    }
    this.mapMeshes = [];
    this.decorativeMeshes = [];

    const disposedWeaponMats = new Set<THREE.Material>();
    this.weaponRig.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => {
            if (!disposedWeaponMats.has(m)) {
              m.dispose();
              disposedWeaponMats.add(m);
            }
          });
        } else if (child.material && !disposedWeaponMats.has(child.material)) {
          child.material.dispose();
          disposedWeaponMats.add(child.material);
        }
      }
    });
    this.camera.remove(this.weaponRig);
    this.weaponModels = {};

    if (this.envTexture) {
      this.scene.environment = null;
      this.envTexture.dispose();
      this.envTexture = null;
    }

    this.renderer.dispose();
  }
}
