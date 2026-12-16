import * as THREE from 'three';
import { soundEngine } from '../audio/SoundEngine';
import {
  CharacterColor,
  CTFState,
  DamageIndicator,
  DominationTeam,
  FlagTeam,
  GameMode,
  GameSettings,
  HitMarkerState,
  KillFeedEntry,
  MinimapSnapshot,
  PlayerStats,
  SectorDominationState,
  TeamScoreState,
  WeaponType,
} from '../types/game';
import { BotEntity, BotManager } from './botAI';
import { CaptureTheFlagManager } from './captureTheFlag';
import { createEliminationRagdoll, RagdollPart } from './character';
import { DEFAULT_KEY_BINDINGS } from './controlsConfig';
import { RocketTarget, VisualEffectsSystem } from './effects';
import { loadEventState } from './eventSystem';
import { MAPS } from './maps';
import { PhysicsEngine } from './physics';
import { SectorDominationManager } from './sectorDomination';
import { createWeaponModel, WEAPON_CONFIGS } from './weapons';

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
  onAutoAimLock?: (locked: boolean) => void;
  onMinimapUpdate?: (snapshot: MinimapSnapshot) => void;
  onCrouchChange?: (crouching: boolean) => void;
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
  private decorativeMeshes: THREE.Mesh[] = [];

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
  private settings: GameSettings;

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
    dominationTeam: DominationTeam = 'invaders'
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.settings = settings;
    this.currentMapId = initialMap;
    this.gameMode = gameMode;
    this.dominationTeam = dominationTeam;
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
      400
    );

    // Avoid creating & destroying an extra temporary WebGL2 context (can trigger GPU/Chromium crashes on mobile)
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isTouchDevice,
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

    this.renderer.setSize(width, height);
    const maxPixelRatio = this.isSoftwareGl ? 1 : this.isTouchDevice ? 1.5 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPixelRatio));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    // Attach to mount container
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.clock = new THREE.Clock();
    this.physics = new PhysicsEngine();
    this.vfx = new VisualEffectsSystem(this.scene);
    this.botManager = new BotManager(this.scene, this.physics);

    this.initScene();
    this.initWeaponRig();
    this.initEventListeners();
    this.startMatch();
    this.startLoop();
  }

  /**
   * Initializes lighting and builds the colorful geometric 3D map
   */
  private initScene(): void {
    const map = MAPS[this.currentMapId] || MAPS.prism;

    this.scene.background = new THREE.Color(map.skyColor);
    // Subtle horizon fog matching sky color for smooth infinite distance
    this.scene.fog = new THREE.Fog(map.skyColor, 60, 220);

    // Clean, crisp lighting (Hemisphere light for vibrant flat contrast, Directional light for clean shadows)
    const hemiLight = new THREE.HemisphereLight(map.skyColor, map.groundColor, 0.9);
    this.scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(map.sunColor, 1.1);
    dirLight.position.set(30, 60, 25);
    this.scene.add(dirLight);

    // Build procedural 3D map blocks with clean solid colors
    this.physics.setMapBlocks(map.blocks);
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
      mesh.receiveShadow = !b.noCollision;
      mesh.castShadow = !b.noCollision;
      mesh.name = b.name || 'Block';
      mesh.userData = { isJumpPad: b.isJumpPad };

      this.scene.add(mesh);
      // [Bug #5] Hanya blok solid yang masuk ke raycast tembakan (kaca/air ditembus peluru)
      if (b.noCollision) {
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

  /**
   * Builds first-person weapon viewmodel attached directly to camera
   */
  private initWeaponRig(): void {
    this.weaponRig = new THREE.Group();
    this.camera.add(this.weaponRig);
    this.scene.add(this.camera);

    // Build each geometric weapon
    const prismEquipped = loadEventState().equippedPrismSkin;
    const weaponTypes: WeaponType[] = ['pistol', 'rifle', 'shotgun', 'sniper', 'rocket'];
    weaponTypes.forEach((type) => {
      const model = createWeaponModel(type, type === 'rifle' && prismEquipped);
      model.visible = type === this.activeWeapon;
      this.weaponModels[type] = model;
      this.weaponRig.add(model);
    });

    // Default hipfire position
    this.weaponRig.position.set(0.24, -0.22, -0.45);
  }

  private refreshRifleSkin(): void {
    const existing = this.weaponModels.rifle;
    if (!this.weaponRig) return;
    const prismEquipped = loadEventState().equippedPrismSkin;
    if (existing) {
      this.weaponRig.remove(existing);
    }
    const updated = createWeaponModel('rifle', prismEquipped);
    updated.visible = this.activeWeapon === 'rifle';
    this.weaponModels.rifle = updated;
    this.weaponRig.add(updated);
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
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.isMouseDown = false;
    } else if (e.button === 2) {
      this.isAimingDownSights = false;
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

    const sens = this.settings.mouseSensitivity * 0.0022;
    this.playerYaw -= moveX * sens;
    const yMultiplier = this.settings.invertY ? -1 : 1;
    this.playerPitch -= moveY * sens * yMultiplier;

    // Clamp pitch between straight down and straight up
    this.playerPitch = Math.max(-Math.PI / 2.1, Math.min(Math.PI / 2.1, this.playerPitch));
  };

  private handleWheel = (e: WheelEvent): void => {
    if (this.isPaused || this.isMatchOver) return;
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
      this.isAimingDownSights = false;
      this.mobileMove = { x: 0, y: 0 };
      this.mobileLook = { x: 0, y: 0 };
    } else {
      // Kosongkan delta akumulasi selama jeda
      this.clock.getDelta();
    }
  }

  public setSettings(newSettings: GameSettings): void {
    this.settings = newSettings;
    soundEngine.setVolume(newSettings.masterVolume);
    this.camera.fov = this.isAimingDownSights
      ? WEAPON_CONFIGS[this.activeWeapon].zoomFov
      : newSettings.fov;
    this.camera.updateProjectionMatrix();
  }

  public switchWeapon(type: WeaponType): void {
    if (this.activeWeapon === type || this.isReloading || this.isPaused || this.isMatchOver) return;
    this.activeWeapon = type;

    // Show only the selected weapon model
    Object.entries(this.weaponModels).forEach(([wType, model]) => {
      if (model) model.visible = wType === type;
    });

    this.callbacks.onWeaponChange(type);
    this.callbacks.onAmmoUpdate(
      this.currentAmmo[type],
      WEAPON_CONFIGS[type].magSize,
      false
    );
  }

  public reload(): void {
    if (this.isPaused || this.isMatchOver) return;
    const cfg = WEAPON_CONFIGS[this.activeWeapon];
    if (this.currentAmmo[this.activeWeapon] >= cfg.magSize || this.isReloading) return;

    this.isReloading = true;
    this.reloadTimer = cfg.reloadTime;
    this.isAimingDownSights = false; // Drop ADS during reload so reload motion is prominent
    soundEngine.playReload();
    this.callbacks.onAmmoUpdate(this.currentAmmo[this.activeWeapon], cfg.magSize, true, 0);
  }

  public toggleAimDownSights(aiming: boolean): void {
    if (this.isPaused || this.isMatchOver) {
      this.isAimingDownSights = false;
      return;
    }
    this.isAimingDownSights = aiming;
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
    this.matchTimeRemaining = this.gameMode === 'team' ? 180 : 300;
    this.teamScores = { red: 0, blue: 0 };
    this.teamHudTimer = 0;
    this.lastAutoAimLocked = false;
    this.callbacks.onAutoAimLock?.(false);

    // [Bug #3 & #4] Reset flag akhir match & status pause
    this.isMatchOver = false;
    this.isPaused = false;
    this.refreshRifleSkin();

    // [Bug #2] Reset stats, ragdoll, VFX, timer senjata, reload, dan state ADS
    this.stats = createEmptyStats();
    this.clearRagdolls();
    this.vfx.clear();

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

    return {
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
      playerYaw: this.playerYaw,
      entities,
      sectors,
      ctfFlags,
    };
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
      this.sectorManager?.isRoundOver()
    ) {
      return;
    }

    const cfg = WEAPON_CONFIGS[this.activeWeapon];
    if (this.currentAmmo[this.activeWeapon] <= 0) {
      this.reload();
      return;
    }

    this.currentAmmo[this.activeWeapon]--;
    this.fireTimer = 1 / cfg.fireRate;
    this.stats.shotsFired++;
    this.callbacks.onAmmoUpdate(this.currentAmmo[this.activeWeapon], cfg.magSize, false);

    // Procedural sound
    if (this.activeWeapon === 'pistol') soundEngine.playPistol();
    else if (this.activeWeapon === 'rifle') soundEngine.playRifle();
    else if (this.activeWeapon === 'shotgun') soundEngine.playShotgun();
    else if (this.activeWeapon === 'sniper') soundEngine.playSniper();
    else if (this.activeWeapon === 'rocket') {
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

    // Spawn geometric muzzle flash
    this.vfx.spawnMuzzleFlash(muzzleWorldPos, camDir, cfg.colorNum);

    if (cfg.isProjectile) {
      // Fire physical rocket projectile
      this.vfx.spawnRocket(
        muzzleWorldPos,
        camDir,
        cfg.bulletSpeed,
        'player',
        this.playerColor,
        cfg.damage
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

      // Check hit against bots first
      const botHits = raycaster.intersectObjects(candidateMeshes, false);
      const envHits = raycaster.intersectObjects(envMeshes, false);

      const closestBotHit = botHits[0];
      const closestEnvHit = envHits[0];

      let hitPoint = this.camera.position.clone().addScaledVector(rayDir, cfg.range);

      if (
        closestBotHit &&
        (!closestEnvHit || closestBotHit.distance < closestEnvHit.distance)
      ) {
        // Hit Bot!
        hitPoint = closestBotHit.point;
        didHitAny = true;

        const hitMesh = closestBotHit.object as THREE.Mesh;
        const isHeadshot = hitMesh.userData.hitType === 'head';
        if (isHeadshot) didHeadshotAny = true;

        const baseDmg = cfg.damage;
        const damage = isHeadshot ? Math.round(baseDmg * 2.5) : baseDmg;

        // Find target bot
        const hitBot = bots.find((b) => b.rig.hitMeshes.includes(hitMesh));
        if (hitBot) {
          this.applyDamageToBot(hitBot, damage, isHeadshot, rayDir, 'player', this.activeWeapon);
        }

        // Particle impact burst
        this.vfx.spawnImpact(
          hitPoint,
          closestBotHit.face ? closestBotHit.face.normal : new THREE.Vector3(0, 1, 0),
          hitBot ? WEAPON_CONFIGS[this.activeWeapon].colorNum : 0xFFFFFF,
          8
        );

        // 3D Damage Indicator text
        if (this.settings.showDamageNumbers) {
          this.vfx.addDamageIndicator(damage, isHeadshot, hitPoint, this.camera);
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
          wallColor,
          5
        );
      }

      // Spawn colorful bullet trail
      this.vfx.spawnBulletTracer(muzzleWorldPos, hitPoint, cfg.colorNum);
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

    bot.health -= damage;
    if (attacker === 'player') {
      this.stats.damageDealt += damage;
    }

    if (bot.health <= 0) {
      bot.health = 0;
      bot.isAlive = false;
      bot.rig.root.visible = false;
      bot.respawnTimer = 3.2;

      if (attacker === 'player') {
        this.stats.kills++;
        this.stats.score += isHeadshot ? 150 : 100;
        soundEngine.playKill();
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

      if (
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

    this.vfx.spawnMuzzleFlash(botMuzzle, aimDir, cfg.colorNum);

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
    let hitTargetType: 'none' | 'player' | 'bot' = 'none';
    let hitEnemyBot: BotEntity | null = null;
    let hitEnemyBotHeadshot = false;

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

    // [Bug #10] Di mode team, sector_domination, maupun FFA, bot dapat menembak dan mengeliminasi bot lawan
    if (isTeamBased || this.gameMode === 'ffa') {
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
      this.gameMode === 'team'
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
    this.keys = {};
    if (this.respawnTimeoutId !== null) {
      clearTimeout(this.respawnTimeoutId);
      this.respawnTimeoutId = null;
    }
    this.callbacks.onMatchEnd(victory, { ...this.stats });
  }

  /**
   * Main Animation Loop using safe requestAnimationFrame (throttled on software WebGL)
   */
  private startLoop(): void {
    let lastRenderTime = 0;
    const tick = (now: number) => {
      if (this.isDestroyed) return;
      this.frameId = requestAnimationFrame(tick);

      if (this.isContextLost) return;

      // Throttle software WebGL without using risky gl.fenceSync polling
      if (this.isSoftwareGl && now - lastRenderTime < 50) {
        return;
      }
      lastRenderTime = now;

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

    if (this.isReloading) {
      this.reloadTimer -= delta;
      const cfg = WEAPON_CONFIGS[this.activeWeapon];
      const reloadProgress = Math.max(0, Math.min(1, 1 - (this.reloadTimer / cfg.reloadTime)));
      if (this.reloadTimer <= 0) {
        this.isReloading = false;
        this.currentAmmo[this.activeWeapon] = cfg.magSize;
        this.callbacks.onAmmoUpdate(cfg.magSize, cfg.magSize, false, 1);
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

    // Match Timer (Sector Domination & CTF use their own dedicated round/match managers)
    if (this.gameMode !== 'sector_domination' && this.gameMode !== 'ctf') {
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

    // 2. Player Movement Input & Viewmodel Kinematics
    if (this.isPlayerAlive) {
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
        const touchSens = this.settings.touchSensitivity * 0.003;
        this.playerYaw -= this.mobileLook.x * touchSens;
        this.playerPitch -= this.mobileLook.y * touchSens;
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

      // Friction / acceleration interpolation
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, moveVec.x * targetSpeed, 12, delta);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, moveVec.z * targetSpeed, 12, delta);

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

      // Camera orientation (Yaw + Pitch + Dynamic Roll + Recoil)
      const euler = new THREE.Euler(
        this.playerPitch + this.recoilPitch,
        this.playerYaw + this.recoilYaw,
        this.cameraRoll + this.recoilRoll,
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
      ctfContext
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
      soundEngine.playExplosion();

      const isPlayerRocket = hit.shooterId === 'player';
      const attackerBot = !isPlayerRocket
        ? bots.find((b) => b.id === hit.shooterId)
        : undefined;

      // [Bug #7] Splash damage on player menggunakan shooterId
      const playerCenter = this.playerPos.clone().add(new THREE.Vector3(0, 0.9, 0));
      const distToPlayer = Math.min(
        hit.position.distanceTo(this.playerPos),
        hit.position.distanceTo(playerCenter)
      );
      if (this.isPlayerAlive && distToPlayer < 6.5 && !isPrepPhase && !isRoundOver) {
        const isFriendlyBotRocket = isTeamBased && attackerBot?.team === 'ally';
        if (!isFriendlyBotRocket) {
          const falloff = 1 - distToPlayer / 6.5;
          let splashDmg = Math.round(hit.damage * falloff);
          if (isPlayerRocket) {
            // Self-splash disengaja untuk risiko tembakan jarak dekat, dibatasi agar tidak mematikan diri secara berlebihan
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
        if (dist < 6.5) {
          const falloff = 1 - dist / 6.5;
          const splashDmg = Math.round(hit.damage * falloff);
          if (splashDmg <= 0) return;

          const dir = b.position.clone().sub(hit.position);
          if (dir.lengthSq() > 1e-6) dir.normalize();
          else dir.set(0, 1, 0);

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

      // Bounce off floor
      if (rag.mesh.position.y < 0.1) {
        rag.mesh.position.y = 0.1;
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
    if (this.sectorManager) {
      this.sectorManager.dispose();
      this.sectorManager = null;
    }
    if (this.ctfManager) {
      this.ctfManager.dispose();
      this.ctfManager = null;
    }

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

    this.renderer.dispose();
  }
}
