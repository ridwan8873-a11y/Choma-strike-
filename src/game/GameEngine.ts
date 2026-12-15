import * as THREE from 'three';
import { soundEngine } from '../audio/SoundEngine';
import {
  CharacterColor,
  DamageIndicator,
  GameMode,
  GameSettings,
  HitMarkerState,
  KillFeedEntry,
  PlayerStats,
  WeaponType,
} from '../types/game';
import { BotEntity, BotManager } from './botAI';
import { createEliminationRagdoll, RagdollPart } from './character';
import { VisualEffectsSystem } from './effects';
import { MAPS } from './maps';
import { PhysicsEngine } from './physics';
import { createWeaponModel, WEAPON_CONFIGS } from './weapons';

export interface GameEngineCallbacks {
  onStatsUpdate: (stats: PlayerStats) => void;
  onHealthUpdate: (health: number, maxHealth: number) => void;
  onAmmoUpdate: (ammo: number, magSize: number, isReloading: boolean) => void;
  onWeaponChange: (weapon: WeaponType) => void;
  onKillFeed: (entry: KillFeedEntry) => void;
  onHitMarker: (hit: HitMarkerState) => void;
  onMatchEnd: (victory: boolean, stats: PlayerStats) => void;
  onDamageIndicatorsUpdate: (indicators: DamageIndicator[]) => void;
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

  // Subsystems
  private physics: PhysicsEngine;
  private vfx: VisualEffectsSystem;
  private botManager: BotManager;

  // Game Configuration
  private currentMapId: string = 'prism';
  private gameMode: GameMode = 'ffa';
  private playerColor: CharacterColor = 'cyan';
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
  private stats: PlayerStats = {
    kills: 0,
    deaths: 0,
    score: 0,
    damageDealt: 0,
    shotsFired: 0,
    shotsHit: 0,
    headshots: 0,
  };

  // Input State
  private keys: Record<string, boolean> = {};
  private isPointerLocked: boolean = false;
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
    playerColor: CharacterColor = 'cyan'
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.settings = settings;
    this.currentMapId = initialMap;
    this.gameMode = gameMode;
    this.playerColor = playerColor;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      settings.fov,
      container.clientWidth / container.clientHeight,
      0.1,
      400
    );

    // Modern WebGL Renderer with sRGB color pipeline and software WebGL guard
    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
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
    this.startLoop(isSoftwareGl);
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

    map.blocks.forEach((b) => {
      const geo = new THREE.BoxGeometry(b.size[0], b.size[1], b.size[2]);
      const mat = new THREE.MeshLambertMaterial({
        color: b.color,
        flatShading: true,
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(b.position[0], b.position[1], b.position[2]);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      mesh.name = b.name || 'Block';
      mesh.userData = { isJumpPad: b.isJumpPad };

      this.scene.add(mesh);
    });
  }

  /**
   * Builds first-person weapon viewmodel attached directly to camera
   */
  private initWeaponRig(): void {
    this.weaponRig = new THREE.Group();
    this.camera.add(this.weaponRig);
    this.scene.add(this.camera);

    // Build each geometric weapon
    const weaponTypes: WeaponType[] = ['pistol', 'rifle', 'shotgun', 'sniper', 'rocket'];
    weaponTypes.forEach((type) => {
      const model = createWeaponModel(type);
      model.visible = type === this.activeWeapon;
      this.weaponModels[type] = model;
      this.weaponRig.add(model);
    });

    // Default hipfire position
    this.weaponRig.position.set(0.24, -0.22, -0.45);
  }

  private initEventListeners(): void {
    // Keyboard handlers
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    // Mouse handlers
    window.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('wheel', this.handleWheel);

    // Pointer Lock state listener
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);

    // Window resize
    window.addEventListener('resize', this.handleResize);
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.keys[e.code] = true;

    // Number keys for weapon slots
    if (e.code === 'Digit1') this.switchWeapon('rifle');
    if (e.code === 'Digit2') this.switchWeapon('pistol');
    if (e.code === 'Digit3') this.switchWeapon('shotgun');
    if (e.code === 'Digit4') this.switchWeapon('sniper');
    if (e.code === 'Digit5') this.switchWeapon('rocket');

    if (e.code === 'KeyR') {
      this.reload();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (!this.isPointerLocked) {
      this.requestPointerLock();
      return;
    }

    if (e.button === 0) {
      // Left click: Fire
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
    if (!this.isPointerLocked) return;

    this.mouseDeltaX += e.movementX;
    this.mouseDeltaY += e.movementY;

    const sens = this.settings.mouseSensitivity * 0.0022;
    this.playerYaw -= e.movementX * sens;
    const yMultiplier = this.settings.invertY ? -1 : 1;
    this.playerPitch -= e.movementY * sens * yMultiplier;

    // Clamp pitch between straight down and straight up
    this.playerPitch = Math.max(-Math.PI / 2.1, Math.min(Math.PI / 2.1, this.playerPitch));
  };

  private handleWheel = (e: WheelEvent): void => {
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

  private handleResize = (): void => {
    if (!this.container || this.isDestroyed) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  public requestPointerLock(): void {
    try {
      this.renderer.domElement.requestPointerLock();
    } catch {
      // Ignored
    }
  }

  public exitPointerLock(): void {
    if (document.exitPointerLock) {
      document.exitPointerLock();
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
    if (this.activeWeapon === type || this.isReloading) return;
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
    const cfg = WEAPON_CONFIGS[this.activeWeapon];
    if (this.currentAmmo[this.activeWeapon] >= cfg.magSize || this.isReloading) return;

    this.isReloading = true;
    this.reloadTimer = cfg.reloadTime;
    soundEngine.playReload();
    this.callbacks.onAmmoUpdate(this.currentAmmo[this.activeWeapon], cfg.magSize, true);
  }

  public toggleAimDownSights(aiming: boolean): void {
    this.isAimingDownSights = aiming;
  }

  public startMatch(): void {
    const map = MAPS[this.currentMapId] || MAPS.prism;
    const spawn = map.spawnPoints[0] || [0, 1.65, 0];
    this.playerPos.set(spawn[0], spawn[1] + 0.2, spawn[2]);
    this.playerVel.set(0, 0, 0);
    this.playerHealth = 100;
    this.isPlayerAlive = true;
    this.matchTimeRemaining = 300;

    // Reset ammo
    Object.keys(this.currentAmmo).forEach((k) => {
      const w = k as WeaponType;
      this.currentAmmo[w] = WEAPON_CONFIGS[w].magSize;
    });

    // Spawn 8 bots
    this.botManager.spawnBots(8, this.playerColor, this.gameMode);

    this.callbacks.onHealthUpdate(this.playerHealth, this.playerMaxHealth);
    this.callbacks.onAmmoUpdate(
      this.currentAmmo[this.activeWeapon],
      WEAPON_CONFIGS[this.activeWeapon].magSize,
      false
    );
    this.callbacks.onWeaponChange(this.activeWeapon);
    this.callbacks.onStatsUpdate(this.stats);
  }

  /**
   * Player weapon shooting logic
   */
  public tryShoot(): void {
    if (!this.isPlayerAlive || this.fireTimer > 0 || this.isReloading) return;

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

    // Camera ray direction
    const camDir = new THREE.Vector3();
    this.camera.getWorldDirection(camDir);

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
      return;
    }

    // Hitscan Pellets (1 for single-bullet, multiple for shotgun)
    const bots = this.botManager.getBots().filter((b) => b.isAlive);
    const candidateMeshes: THREE.Mesh[] = [];
    bots.forEach((b) => candidateMeshes.push(...b.rig.hitMeshes));

    // Also include map environment meshes for bullet wall impacts
    const raycaster = new THREE.Raycaster();
    const envMeshes = this.scene.children.filter(
      (c) => c instanceof THREE.Mesh && c.name !== 'muzzle'
    ) as THREE.Mesh[];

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
          this.applyDamageToBot(hitBot, damage, isHeadshot, rayDir);
        }

        // Particle impact burst (bot color)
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

    this.callbacks.onStatsUpdate(this.stats);
  }

  /**
   * Applies damage to a bot, checks for elimination and launches tumbling ragdoll
   */
  private applyDamageToBot(
    bot: BotEntity,
    damage: number,
    isHeadshot: boolean,
    hitDirection: THREE.Vector3
  ): void {
    if (!bot.isAlive) return;

    bot.health -= damage;
    this.stats.damageDealt += damage;

    if (bot.health <= 0) {
      bot.health = 0;
      bot.isAlive = false;
      bot.rig.root.visible = false;
      this.stats.kills++;
      this.stats.score += isHeadshot ? 150 : 100;
      bot.respawnTimer = 3.2;

      soundEngine.playKill();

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
        killerName: 'You',
        killerColor: this.playerColor,
        victimName: bot.name,
        victimColor: bot.color,
        weapon: this.activeWeapon,
        isHeadshot,
        timestamp: Date.now(),
      });

      // Win Condition Check
      if (this.stats.kills >= this.targetKills) {
        this.endMatch(true);
      }
    }
  }

  /**
   * Handles incoming bot shooting at player
   */
  private handleBotFire = (bot: BotEntity, aimDir: THREE.Vector3): void => {
    if (!this.isPlayerAlive) return;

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
        cfg.damage * 0.8
      );
      return;
    }

    // Raycast towards player
    const ray = new THREE.Raycaster(botMuzzle, aimDir, 0.1, cfg.range);
    const toPlayer = this.playerPos.clone().sub(botMuzzle);
    const distToPlayer = toPlayer.length();

    // Check hit within cylinder around player
    const rayDist = ray.ray.distanceToPoint(this.playerPos);
    let hitPoint = botMuzzle.clone().addScaledVector(aimDir, cfg.range);

    if (rayDist < 0.65 && distToPlayer < cfg.range) {
      // Hit Player!
      hitPoint = this.playerPos.clone().add(new THREE.Vector3(0, 1.0, 0));
      this.applyDamageToPlayer(Math.round(cfg.damage * 0.7), bot.name, bot.color, bot.weapon);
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
    weapon: WeaponType
  ): void {
    if (!this.isPlayerAlive) return;

    this.playerHealth -= damage;
    soundEngine.playPlayerHurt();

    // Camera punch flinch
    this.recoilPitch += 0.08;
    this.recoilYaw += (Math.random() - 0.5) * 0.1;

    if (this.playerHealth <= 0) {
      this.playerHealth = 0;
      this.isPlayerAlive = false;
      this.stats.deaths++;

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

      // Respawn player after 3s
      setTimeout(() => {
        if (!this.isDestroyed) {
          this.respawnPlayer();
        }
      }, 3000);
    }

    this.callbacks.onHealthUpdate(this.playerHealth, this.playerMaxHealth);
    this.callbacks.onStatsUpdate(this.stats);
  }

  private respawnPlayer(): void {
    const map = MAPS[this.currentMapId] || MAPS.prism;
    const spawnIdx = Math.floor(Math.random() * map.spawnPoints.length);
    const spawn = map.spawnPoints[spawnIdx] || [0, 1.65, 0];

    this.playerPos.set(spawn[0], spawn[1] + 0.2, spawn[2]);
    this.playerVel.set(0, 0, 0);
    this.playerHealth = 100;
    this.isPlayerAlive = true;

    this.callbacks.onHealthUpdate(this.playerHealth, this.playerMaxHealth);
  }

  private endMatch(victory: boolean): void {
    this.callbacks.onMatchEnd(victory, this.stats);
  }

  /**
   * Main Animation Loop (paced with software WebGL guard)
   */
  private startLoop(isSoftwareGl: boolean): void {
    const afterDraw = (cb: () => void) => {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 60);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (this.isDestroyed) return;
      const rawDelta = this.clock.getDelta();
      const delta = Math.min(rawDelta, 0.1); // Cap delta to prevent tunneling

      this.update(delta);
      this.renderer.render(this.scene, this.camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  /**
   * Per-frame game updates: movement, bots, viewmodel kinematics, ragdolls, timers
   */
  private update(delta: number): void {
    // 1. Timers
    if (this.fireTimer > 0) this.fireTimer -= delta;

    if (this.isReloading) {
      this.reloadTimer -= delta;
      if (this.reloadTimer <= 0) {
        this.isReloading = false;
        const cfg = WEAPON_CONFIGS[this.activeWeapon];
        this.currentAmmo[this.activeWeapon] = cfg.magSize;
        this.callbacks.onAmmoUpdate(cfg.magSize, cfg.magSize, false);
      }
    }

    // Auto-fire check for automatic rifles
    if ((this.isMouseDown || this.isMobileFiring) && WEAPON_CONFIGS[this.activeWeapon].isAutomatic) {
      this.tryShoot();
    }

    // Match Timer
    this.matchTimeRemaining -= delta;
    if (this.matchTimeRemaining <= 0) {
      this.matchTimeRemaining = 0;
      this.endMatch(this.stats.kills >= 10);
    }

    // 2. Player Movement Input
    if (this.isPlayerAlive) {
      const moveVec = new THREE.Vector3();
      const forward = new THREE.Vector3(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
      const right = new THREE.Vector3(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw));

      // Desktop WASD
      if (this.keys['KeyW'] || this.keys['ArrowUp']) moveVec.add(forward);
      if (this.keys['KeyS'] || this.keys['ArrowDown']) moveVec.sub(forward);
      if (this.keys['KeyA'] || this.keys['ArrowLeft']) moveVec.sub(right);
      if (this.keys['KeyD'] || this.keys['ArrowRight']) moveVec.add(right);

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

      if (moveVec.lengthSq() > 0) {
        moveVec.normalize();
      }

      const isSprinting = this.keys['ShiftLeft'] || this.keys['ShiftRight'];
      const targetSpeed = this.isAimingDownSights ? 4.8 : isSprinting ? 11.0 : 8.0;

      // Calculate strafe input for dynamic camera roll (-1 left, +1 right)
      let strafeInput = 0;
      if (this.keys['KeyA'] || this.keys['ArrowLeft']) strafeInput -= 1;
      if (this.keys['KeyD'] || this.keys['ArrowRight']) strafeInput += 1;
      if (Math.abs(this.mobileMove.x) > 0.05) strafeInput += this.mobileMove.x;

      this.currentStrafeFactor = THREE.MathUtils.damp(this.currentStrafeFactor, strafeInput, 10, delta);

      // Friction / acceleration interpolation
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, moveVec.x * targetSpeed, 12, delta);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, moveVec.z * targetSpeed, 12, delta);

      // Jump
      if (this.keys['Space'] && this.isGrounded) {
        this.playerVel.y = 10.5;
        this.isGrounded = false;
        soundEngine.playJump();
      }

      // Physics integration & collision resolution
      const physRes = this.physics.moveEntity(
        this.playerPos,
        this.playerVel,
        0.35,
        1.75,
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
        this.playerPos.y + 1.55,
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

      // Weapon Position
      const targetRigPos = this.isAimingDownSights
        ? new THREE.Vector3(0, -0.155, -0.32 + this.recoilZ) // Centered for ADS
        : new THREE.Vector3(0.23 + bobX, -0.22 - bobY, -0.44 + this.recoilZ);

      this.weaponRig.position.lerp(targetRigPos, 14 * delta);

      // Weapon Rotation (Authentic canted/tilted weapon holding angle!)
      // In hipfire:
      // - X: slight pitch up + sway + recoil + bob
      // - Y: canted inward toward center (+0.13 rad / ~7.5 degrees)
      // - Z: tilted inward (-0.09 rad / ~-5.2 degrees) + bank into strafe + roll sway + bob roll
      let targetRotX = 0.04 + this.weaponSwayPitch - this.recoilPitch * 1.2 + bobPitch;
      let targetRotY = 0.13 + this.weaponSwayYaw;
      let targetRotZ = -0.09 + this.weaponSwayRoll + (this.currentStrafeFactor * 0.09) + bobRoll + this.recoilRoll;

      if (this.isAimingDownSights) {
        targetRotX = 0;
        targetRotY = 0;
        targetRotZ = 0;
      }

      this.weaponRig.rotation.x = THREE.MathUtils.damp(this.weaponRig.rotation.x, targetRotX, 14, delta);
      this.weaponRig.rotation.y = THREE.MathUtils.damp(this.weaponRig.rotation.y, targetRotY, 14, delta);
      this.weaponRig.rotation.z = THREE.MathUtils.damp(this.weaponRig.rotation.z, targetRotZ, 14, delta);

      // Smooth FOV interpolation for ADS
      const targetFov = this.isAimingDownSights
        ? WEAPON_CONFIGS[this.activeWeapon].zoomFov
        : this.settings.fov;
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 14, delta);
      this.camera.updateProjectionMatrix();
    }

    // 3. Update Bots
    this.botManager.update(delta, this.playerPos, this.isPlayerAlive, this.handleBotFire);

    // 4. Update Visual Effects & Rocket collisions
    const vfxUpdate = this.vfx.update(delta);
    vfxUpdate.rocketHits.forEach((hit) => {
      soundEngine.playExplosion();

      // Splash damage on player
      const distToPlayer = hit.position.distanceTo(this.playerPos);
      if (distToPlayer < 6.5) {
        const falloff = 1 - distToPlayer / 6.5;
        const splashDmg = Math.round(hit.damage * falloff);
        this.applyDamageToPlayer(splashDmg, 'Rocket Splash', 'orange', 'rocket');
      }

      // Splash damage on bots
      this.botManager.getBots().forEach((b) => {
        if (!b.isAlive) return;
        const dist = hit.position.distanceTo(b.position);
        if (dist < 6.5) {
          const falloff = 1 - dist / 6.5;
          const splashDmg = Math.round(hit.damage * falloff);
          const dir = b.position.clone().sub(hit.position).normalize();
          this.applyDamageToBot(b, splashDmg, false, dir);
        }
      });
    });

    this.callbacks.onDamageIndicatorsUpdate([...this.vfx.damageIndicators]);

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
      }
    }
  }

  public destroy(): void {
    this.isDestroyed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('wheel', this.handleWheel);
    window.removeEventListener('resize', this.handleResize);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);

    this.exitPointerLock();
    this.vfx.clear();
    this.botManager.clear();
    this.renderer.dispose();
  }
}
