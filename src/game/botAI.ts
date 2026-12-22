import * as THREE from 'three';
import {
  BotDifficulty,
  CharacterColor,
  CTFFlagInfo,
  DominationTeam,
  FlagTeam,
  LootRarity,
  SectorHUDInfo,
  WeaponType,
} from '../types/game';
import { CharacterRig, createCharacterRig, updateCharacterAnimation } from './character';
import { createParachuteCanopy, disposeParachuteCanopy } from './battleRoyaleDrop';
import { PhysicsEngine } from './physics';
import { WEAPON_CONFIGS } from './weapons';

export type BotState = 'patrol' | 'chase' | 'attack' | 'flee' | 'objective';
export type BotTeam = 'ally' | 'enemy';

export interface BotEntity {
  id: string;
  name: string;
  color: CharacterColor;
  team: BotTeam; // Relative to player ('ally' or 'enemy')
  dominationTeam?: DominationTeam; // Explicit team for Sector Domination ('invaders' | 'defenders')
  flagTeam?: FlagTeam; // Explicit team for TDM / CTF ('red' | 'blue')
  assignedSectorIndex: number; // 0 for A, 1 for B
  kills: number;
  rig: CharacterRig;
  weapon: WeaponType;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  yaw: number;
  pitch: number;
  health: number;
  maxHealth: number;
  isAlive: boolean;
  state: BotState;
  targetPos: THREE.Vector3 | null;
  targetEntityId: string | null;
  fireCooldown: number;
  stateTimer: number;
  strafeDir: number;
  strafeTimer: number;
  isGrounded: boolean;
  animTime: number;
  respawnTimer: number;
  hitFlinchTimer: number;
  launchTimer: number;
  // Battle Royale properties
  armor?: number;
  medkits?: number;
  weaponRarity?: LootRarity;
  damageMultiplier?: number;
  aiScanTimer?: number;
  cachedTarget?: { id: string; pos: THREE.Vector3; dist: number } | null;
  hasWeapon?: boolean;
  brDropState?: 'plane' | 'freefall' | 'parachute' | 'grounded';
  brDropProgress?: number;
  brGlideDir?: THREE.Vector3;
  parachuteMesh?: THREE.Group | null;
}

export interface DominationSpawnOptions {
  playerTeam: DominationTeam;
  playerFlagTeam?: FlagTeam;
  invadersSpawns: [number, number, number][];
  defendersSpawns: [number, number, number][];
}

export interface SectorBotContext {
  isPrepPhase: boolean;
  sectors: SectorHUDInfo[];
}

export interface CTFBotContext {
  redFlag: CTFFlagInfo;
  blueFlag: CTFFlagInfo;
  redBasePos: THREE.Vector3;
  blueBasePos: THREE.Vector3;
}

export interface BattleRoyaleBotContext {
  centerX: number;
  centerZ: number;
  radius: number;
  nextCenterX: number;
  nextCenterZ: number;
  difficulty: BotDifficulty;
  onTryLoot?: (bot: BotEntity) => void;
  onNearestLootPos?: (x: number, z: number, weaponsOnly?: boolean) => THREE.Vector3 | null;
  onZoneDamage?: (bot: BotEntity, amount: number) => void;
  zoneDps: number;
  planePos?: THREE.Vector3;
  planeProgress?: number;
}

const BOT_NAMES = [
  'Viper', 'Prism', 'Echo', 'Apex', 'Nova',
  'Pulse', 'Vector', 'Kinetix', 'Volt', 'Axiom',
  'Nexus', 'Cipher', 'Blaze', 'Titan', 'Zenith'
];

export class BotManager {
  private bots: BotEntity[] = [];
  private scene: THREE.Scene;
  private physics: PhysicsEngine;
  private waypoints: THREE.Vector3[] = [];
  private invadersSpawns: THREE.Vector3[] = [];
  private defendersSpawns: THREE.Vector3[] = [];
  private gameMode: string = 'ffa';

  constructor(scene: THREE.Scene, physics: PhysicsEngine) {
    this.scene = scene;
    this.physics = physics;
  }

  public setWaypoints(points: [number, number, number][]): void {
    this.waypoints = points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  }

  public spawnBots(
    count: number,
    playerColor: CharacterColor,
    gameMode: string,
    dominationOptions?: DominationSpawnOptions
  ): BotEntity[] {
    this.clear();
    this.gameMode = gameMode;
    const availableColors: CharacterColor[] = ['red', 'blue', 'green', 'yellow', 'purple', 'orange', 'cyan'];
    const botWeapons: WeaponType[] = ['rifle', 'pistol', 'shotgun', 'sniper', 'rifle', 'rocket'];

    if (dominationOptions) {
      this.invadersSpawns = dominationOptions.invadersSpawns.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
      this.defendersSpawns = dominationOptions.defendersSpawns.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    } else {
      this.invadersSpawns = [];
      this.defendersSpawns = [];
    }

    const halfCount = Math.floor(count / 2);

    for (let i = 0; i < count; i++) {
      let color: CharacterColor;
      let team: BotTeam = 'enemy';
      let dominationTeam: DominationTeam | undefined;
      let flagTeam: FlagTeam | undefined;
      let spawnPos: THREE.Vector3;
      let prefix = '';

      if (gameMode === 'sector_domination' && dominationOptions) {
        // 4v4 balanced teams: 3 bots on player's team + 4 bots on enemy team (if count=7)
        const allyCount = Math.floor(count / 2);
        const isPlayerAlly = i < allyCount;
        dominationTeam = isPlayerAlly
          ? dominationOptions.playerTeam
          : dominationOptions.playerTeam === 'invaders'
            ? 'defenders'
            : 'invaders';

        team = isPlayerAlly ? 'ally' : 'enemy';
        color = dominationTeam === 'invaders' ? 'red' : 'blue';
        prefix = dominationTeam === 'invaders' ? '[INV] ' : '[DEF] ';

        const teamSpawns = dominationTeam === 'invaders' ? this.invadersSpawns : this.defendersSpawns;
        const idx = i % Math.max(1, teamSpawns.length);
        spawnPos = teamSpawns[idx]?.clone() || new THREE.Vector3((i - count / 2) * 4, 0.2, 0);
      } else if (gameMode === 'ctf') {
        const allyCount = Math.floor(count / 2);
        const isPlayerAlly = i < allyCount;
        const playerSide: FlagTeam = dominationOptions?.playerFlagTeam || (playerColor === 'blue' ? 'blue' : 'red');
        flagTeam = isPlayerAlly ? playerSide : playerSide === 'red' ? 'blue' : 'red';
        team = isPlayerAlly ? 'ally' : 'enemy';
        color = flagTeam;
        prefix = flagTeam === 'red' ? '[RED] ' : '[BLUE] ';

        const teamSpawns = flagTeam === 'red' ? this.invadersSpawns : this.defendersSpawns;
        if (teamSpawns.length > 0) {
          spawnPos = teamSpawns[i % teamSpawns.length].clone();
        } else {
          const spawnIdx = (i + 1) % Math.max(1, this.waypoints.length);
          spawnPos = this.waypoints[spawnIdx]?.clone() || new THREE.Vector3((i - count / 2) * 6, 0.2, 0);
        }
      } else if (gameMode === 'team') {
        const playerSide: FlagTeam = dominationOptions?.playerFlagTeam || (playerColor === 'blue' ? 'blue' : 'red');
        if (i < halfCount) {
          team = 'ally';
          flagTeam = playerSide;
          color = playerSide;
          prefix = playerSide === 'red' ? '[RED] ' : '[BLUE] ';
        } else {
          team = 'enemy';
          flagTeam = playerSide === 'red' ? 'blue' : 'red';
          color = flagTeam;
          prefix = flagTeam === 'red' ? '[RED] ' : '[BLUE] ';
        }
        const teamSpawns = flagTeam === 'red' ? this.invadersSpawns : this.defendersSpawns;
        if (teamSpawns.length > 0) {
          spawnPos = teamSpawns[i % teamSpawns.length].clone();
        } else {
          const spawnIdx = (i + 1) % Math.max(1, this.waypoints.length);
          spawnPos = this.waypoints[spawnIdx]?.clone() || new THREE.Vector3((i - count / 2) * 6, 0.2, 0);
        }
      } else {
        team = 'enemy';
        const otherColors = availableColors.filter((c) => c !== playerColor);
        color = otherColors[i % otherColors.length];
        const spawnIdx = (i + 1) % Math.max(1, this.waypoints.length);
        spawnPos = this.waypoints[spawnIdx]?.clone() || new THREE.Vector3((i - count / 2) * 6, 0.2, 0);
      }

      const rig = createCharacterRig(color);
      const name = `${prefix}${BOT_NAMES[i % BOT_NAMES.length]}`;
      const weapon: WeaponType =
        gameMode === 'sniper_duel'
          ? 'sniper'
          : gameMode === 'battle_royale'
            ? 'pistol'
            : botWeapons[i % botWeapons.length];

      rig.root.position.copy(spawnPos);
      this.scene.add(rig.root);

      const bot: BotEntity = {
        id: `bot_${i}_${Date.now()}`,
        name,
        color,
        team,
        dominationTeam,
        flagTeam,
        assignedSectorIndex: i % 2,
        kills: 0,
        rig,
        weapon,
        position: spawnPos.clone(),
        velocity: new THREE.Vector3(),
        yaw: Math.random() * Math.PI * 2,
        pitch: 0,
        health: 100,
        maxHealth: 100,
        isAlive: true,
        state: 'patrol',
        targetPos: null,
        targetEntityId: null,
        fireCooldown: 1.2 + Math.random() * 1.2,
        stateTimer: Math.random() * 2.5,
        strafeDir: Math.random() > 0.5 ? 1 : -1,
        strafeTimer: 1.5,
        isGrounded: true,
        animTime: Math.random() * 10,
        respawnTimer: 0,
        hitFlinchTimer: 0,
        launchTimer: 0,
        armor: gameMode === 'battle_royale' ? 0 : undefined,
        medkits: gameMode === 'battle_royale' ? 0 : undefined,
        weaponRarity: gameMode === 'battle_royale' ? 'common' : undefined,
        damageMultiplier: 1.0,
        aiScanTimer: Math.random() * 0.25,
        cachedTarget: null,
        hasWeapon: gameMode !== 'battle_royale',
        brDropState: gameMode === 'battle_royale' ? 'plane' : 'grounded',
        brDropProgress: gameMode === 'battle_royale' ? 0.1 + (i / Math.max(1, count)) * 0.65 : 0,
        brGlideDir: new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).normalize(),
        parachuteMesh: null,
      };
      if (gameMode === 'battle_royale') {
        rig.root.visible = false; // Hidden inside cargo airplane until bot jumps!
      }

      this.bots.push(bot);
    }

    return this.bots;
  }

  public getBots(): BotEntity[] {
    return this.bots;
  }

  /**
   * Reset all bots back to their team bases at the start of a new Sector Domination round
   */
  public resetBotsForRound(): void {
    this.bots.forEach((bot, i) => {
      const pool =
        this.gameMode === 'sector_domination'
          ? bot.dominationTeam === 'invaders'
            ? this.invadersSpawns
            : this.defendersSpawns
          : this.waypoints;
      const pos = pool[i % Math.max(1, pool.length)]?.clone() || new THREE.Vector3(0, 0.2, 0);
      bot.position.copy(pos);
      bot.velocity.set(0, 0, 0);
      bot.health = bot.maxHealth;
      bot.isAlive = true;
      bot.rig.root.visible = true;
      bot.rig.root.position.copy(pos);
      bot.state = 'patrol';
      bot.targetPos = null;
      bot.targetEntityId = null;
      bot.respawnTimer = 0;
      bot.hitFlinchTimer = 0;
      bot.launchTimer = 0;
      bot.fireCooldown = 1.0 + Math.random() * 0.8;
    });
  }

  private findBestTarget(
    bot: BotEntity,
    playerPosition: THREE.Vector3,
    canTargetPlayer: boolean
  ): { id: string; pos: THREE.Vector3; dist: number } | null {
    const eyeOrigin = bot.position.clone().add(new THREE.Vector3(0, 1.5, 0));
    let bestTarget: { id: string; pos: THREE.Vector3; dist: number } | null = null;
    let bestDist = this.gameMode === 'sniper_duel' ? 140 : 65;

    if (
      this.gameMode === 'team' ||
      this.gameMode === 'sector_domination' ||
      this.gameMode === 'ctf'
    ) {
      if (bot.team === 'enemy' && canTargetPlayer) {
        const distToPlayer = bot.position.distanceTo(playerPosition);
        if (distToPlayer < bestDist) {
          const targetEye = playerPosition.clone().add(new THREE.Vector3(0, 1.5, 0));
          if (this.physics.hasLineOfSight(eyeOrigin, targetEye)) {
            bestDist = distToPlayer;
            bestTarget = { id: 'player', pos: playerPosition.clone(), dist: distToPlayer };
          }
        }
      }

      for (const other of this.bots) {
        if (!other.isAlive || other.id === bot.id || other.team === bot.team) continue;
        const dist = bot.position.distanceTo(other.position);
        if (dist < bestDist) {
          const targetEye = other.position.clone().add(new THREE.Vector3(0, 1.5, 0));
          if (this.physics.hasLineOfSight(eyeOrigin, targetEye)) {
            bestDist = dist;
            bestTarget = { id: other.id, pos: other.position.clone(), dist };
          }
        }
      }

      return bestTarget;
    }

    if (
      this.gameMode === 'ffa' ||
      this.gameMode === 'sniper_duel' ||
      this.gameMode === 'battle_royale'
    ) {
      if (canTargetPlayer) {
        const distToPlayer = bot.position.distanceTo(playerPosition);
        if (distToPlayer < bestDist) {
          const targetEye = playerPosition.clone().add(new THREE.Vector3(0, 1.5, 0));
          if (this.physics.hasLineOfSight(eyeOrigin, targetEye)) {
            bestDist = distToPlayer;
            bestTarget = { id: 'player', pos: playerPosition.clone(), dist: distToPlayer };
          }
        }
      }

      for (const other of this.bots) {
        if (!other.isAlive || other.id === bot.id) continue;
        const dist = bot.position.distanceTo(other.position);
        if (dist < bestDist) {
          const targetEye = other.position.clone().add(new THREE.Vector3(0, 1.5, 0));
          if (this.physics.hasLineOfSight(eyeOrigin, targetEye)) {
            bestDist = dist;
            bestTarget = { id: other.id, pos: other.position.clone(), dist };
          }
        }
      }

      return bestTarget;
    }

    // Mode Survival
    if (canTargetPlayer) {
      const distToPlayer = bot.position.distanceTo(playerPosition);
      if (distToPlayer < bestDist) {
        const targetEye = playerPosition.clone().add(new THREE.Vector3(0, 1.5, 0));
        if (this.physics.hasLineOfSight(eyeOrigin, targetEye)) {
          return { id: 'player', pos: playerPosition.clone(), dist: distToPlayer };
        }
      }
    }

    return null;
  }

  private pickObjectivePosition(bot: BotEntity, sectors: SectorHUDInfo[]): THREE.Vector3 | null {
    if (!sectors || sectors.length === 0) return null;

    let chosen = sectors[bot.assignedSectorIndex % sectors.length];

    if (bot.dominationTeam === 'invaders') {
      // If a sector is already captured by Invaders, half the Invaders stay/defend it; others push
      const captured = sectors.find((s) => s.owner === 'invaders');
      if (captured) {
        chosen = bot.assignedSectorIndex === 0 ? captured : sectors.find((s) => s.id !== captured.id) || captured;
      }
    } else if (bot.dominationTeam === 'defenders') {
      // Defenders rush to any sector currently being captured, held by Invaders, or contested
      const threatened = sectors.find(
        (s) => s.owner === 'invaders' || s.status === 'capturing' || s.status === 'contested'
      );
      if (threatened) {
        chosen = threatened;
      }
    }

    const offsetAngle = (bot.assignedSectorIndex === 0 ? 0.8 : -0.8) + (parseInt(bot.id.slice(4, 5), 10) || 0) * 0.7;
    const r = Math.min(2.6, chosen.radius * 0.45);
    return new THREE.Vector3(
      chosen.position[0] + Math.cos(offsetAngle) * r,
      chosen.position[1],
      chosen.position[2] + Math.sin(offsetAngle) * r
    );
  }

  private pickCTFObjectivePosition(bot: BotEntity, ctx: CTFBotContext): THREE.Vector3 {
    const team: FlagTeam = bot.flagTeam || 'red';
    const ownFlag = team === 'red' ? ctx.redFlag : ctx.blueFlag;
    const enemyFlag = team === 'red' ? ctx.blueFlag : ctx.redFlag;
    const ownBase = team === 'red' ? ctx.redBasePos : ctx.blueBasePos;

    // 1. If this bot is carrying enemy flag -> sprint home to score!
    if (enemyFlag.status === 'carried' && enemyFlag.carrierId === bot.id) {
      return ownBase.clone();
    }
    // 2. If own flag is dropped -> recover it
    if (ownFlag.status === 'dropped') {
      return new THREE.Vector3(...ownFlag.position);
    }
    // 3. If enemy flag is available (at base or dropped) -> grab it!
    if (enemyFlag.status !== 'carried') {
      return new THREE.Vector3(...enemyFlag.position);
    }
    // 4. Otherwise defend own base / hunt enemy carrier
    return new THREE.Vector3(...ownFlag.position);
  }

  public update(
    delta: number,
    playerPosition: THREE.Vector3,
    canTargetPlayer: boolean,
    onBotFire: (bot: BotEntity, aimDir: THREE.Vector3) => void,
    sectorContext?: SectorBotContext,
    ctfContext?: CTFBotContext,
    brContext?: BattleRoyaleBotContext
  ): void {
    const isPrep = Boolean(sectorContext?.isPrepPhase);
    const isBR = this.gameMode === 'battle_royale';

    for (const bot of this.bots) {
      if (!bot.isAlive) {
        if (!isPrep && !isBR) {
          bot.respawnTimer -= delta;
          if (bot.respawnTimer <= 0) {
            this.respawnBot(bot);
          }
        }
        continue;
      }

      bot.animTime += delta;
      bot.fireCooldown -= delta;
      bot.stateTimer -= delta;
      bot.strafeTimer -= delta;
      if (bot.hitFlinchTimer > 0) bot.hitFlinchTimer = Math.max(0, bot.hitFlinchTimer - delta);
      if (bot.launchTimer > 0) bot.launchTimer = Math.max(0, bot.launchTimer - delta);

      if (bot.strafeTimer <= 0) {
        bot.strafeDir = Math.random() > 0.5 ? 1 : -1;
        bot.strafeTimer = 1.0 + Math.random() * 1.5;
      }

      // During 10s prep phase in Sector Domination, bots stay ready at their team base
      if (isPrep) {
        bot.velocity.x = 0;
        bot.velocity.z = 0;
        const physRes = this.physics.moveEntity(bot.position, bot.velocity, 0.35, 1.75, delta, 28);
        bot.position.copy(physRes.newPosition);
        bot.velocity.copy(physRes.newVelocity);
        bot.isGrounded = physRes.isGrounded;
        bot.rig.root.position.copy(bot.position);
        bot.rig.root.rotation.y = bot.yaw;
        updateCharacterAnimation(bot.rig, 0, bot.isGrounded, 0, bot.animTime);
        continue;
      }

      // Battle Royale airplane / freefall / parachute drop animation for bots
      if (isBR && brContext && bot.brDropState && bot.brDropState !== 'grounded') {
        if (bot.brDropState === 'plane') {
          bot.rig.root.visible = false;
          const pProg = brContext.planeProgress ?? 0;
          if (brContext.planePos && pProg >= (bot.brDropProgress ?? 0.2)) {
            bot.brDropState = 'freefall';
            bot.position.set(
              brContext.planePos.x + (Math.random() - 0.5) * 3,
              brContext.planePos.y - 3.5,
              brContext.planePos.z + (Math.random() - 0.5) * 3
            );
            // Glide toward a random POI near the safe zone
            const angle = Math.random() * Math.PI * 2;
            const r = 18 + Math.random() * 58;
            const goalX = brContext.nextCenterX + Math.cos(angle) * r;
            const goalZ = brContext.nextCenterZ + Math.sin(angle) * r;
            bot.brGlideDir = new THREE.Vector3(goalX - bot.position.x, 0, goalZ - bot.position.z).normalize();
            bot.velocity.set(bot.brGlideDir.x * 16, -15, bot.brGlideDir.z * 16);
            bot.rig.root.visible = true;
            bot.rig.root.position.copy(bot.position);
          }
          continue;
        }

        if (bot.brDropState === 'freefall') {
          bot.velocity.x = (bot.brGlideDir?.x ?? 0) * 15;
          bot.velocity.z = (bot.brGlideDir?.z ?? 0) * 15;
          bot.velocity.y = -18;
          bot.position.addScaledVector(bot.velocity, delta);
          bot.position.x = THREE.MathUtils.clamp(bot.position.x, -98, 98);
          bot.position.z = THREE.MathUtils.clamp(bot.position.z, -98, 98);
          bot.rig.root.position.copy(bot.position);
          bot.rig.root.rotation.y = Math.atan2(-bot.velocity.x, -bot.velocity.z);
          updateCharacterAnimation(bot.rig, 0, false, 0, bot.animTime, 0, true);

          if (bot.position.y <= 30) {
            bot.brDropState = 'parachute';
            const canopyColors = [0xfacc15, 0x38bdf8, 0xf97316, 0x22c55e, 0xec4899, 0xa855f7];
            const colorHex = canopyColors[Math.floor(Math.random() * canopyColors.length)];
            const canopy = createParachuteCanopy(colorHex);
            bot.rig.root.add(canopy);
            bot.parachuteMesh = canopy;
          }
          continue;
        }

        if (bot.brDropState === 'parachute') {
          bot.velocity.x = (bot.brGlideDir?.x ?? 0) * 9.5;
          bot.velocity.z = (bot.brGlideDir?.z ?? 0) * 9.5;
          bot.velocity.y = -6.8;
          bot.position.addScaledVector(bot.velocity, delta);
          bot.position.x = THREE.MathUtils.clamp(bot.position.x, -98, 98);
          bot.position.z = THREE.MathUtils.clamp(bot.position.z, -98, 98);
          bot.rig.root.position.copy(bot.position);
          bot.rig.root.rotation.z = Math.sin(bot.animTime * 2.5) * 0.1;
          updateCharacterAnimation(bot.rig, 0, false, 0, bot.animTime, 0, false);

          // Check ground landing
          if (bot.position.y <= 0.35) {
            bot.position.y = 0.25;
            bot.velocity.set(0, 0, 0);
            bot.rig.root.rotation.z = 0;
            bot.brDropState = 'grounded';
            if (bot.parachuteMesh) {
              bot.rig.root.remove(bot.parachuteMesh);
              disposeParachuteCanopy(bot.parachuteMesh);
              bot.parachuteMesh = null;
            }
          }
          continue;
        }
      }

      // Battle Royale safe zone damage + looting + self-heal
      let mustMoveToZone = false;
      if (isBR && brContext) {
        const dx = bot.position.x - brContext.centerX;
        const dz = bot.position.z - brContext.centerZ;
        const distFromCenter = Math.hypot(dx, dz);
        if (distFromCenter > brContext.radius) {
          mustMoveToZone = true;
          brContext.onZoneDamage?.(bot, brContext.zoneDps * delta);
          if (!bot.isAlive) continue;
        } else if (distFromCenter > brContext.radius * 0.8) {
          mustMoveToZone = true;
        }

        brContext.onTryLoot?.(bot);

        // Bots use medkit when injured and out of immediate close combat
        if (bot.health < 45 && (bot.medkits || 0) > 0 && Math.random() < delta * 0.35) {
          bot.medkits = (bot.medkits || 1) - 1;
          bot.health = Math.min(bot.maxHealth, bot.health + 55);
        }
      }

      // Throttled LOS target scans in BR mode for smooth Android 60 FPS
      let activeTarget: { id: string; pos: THREE.Vector3; dist: number } | null = null;
      if (isBR) {
        bot.aiScanTimer = (bot.aiScanTimer ?? 0) - delta;
        if (bot.aiScanTimer <= 0) {
          bot.cachedTarget = this.findBestTarget(bot, playerPosition, canTargetPlayer);
          bot.aiScanTimer = 0.22 + Math.random() * 0.1;
        }
        activeTarget = bot.cachedTarget ?? null;
      } else {
        activeTarget = this.findBestTarget(bot, playerPosition, canTargetPlayer);
      }
      const hasLOS = activeTarget !== null;
      const distToTarget = activeTarget ? activeTarget.dist : Infinity;

      const isCarryingEnemyFlag =
        this.gameMode === 'ctf' &&
        Boolean(ctfContext) &&
        ((bot.flagTeam === 'red' && ctfContext!.blueFlag.carrierId === bot.id) ||
          (bot.flagTeam === 'blue' && ctfContext!.redFlag.carrierId === bot.id));

      const botCanShoot = !isBR || Boolean(bot.hasWeapon);

      // State transitions
      if (isBR && brContext && mustMoveToZone) {
        bot.state = 'objective';
        bot.targetPos = new THREE.Vector3(brContext.nextCenterX, 0.4, brContext.nextCenterZ);
      } else if (isBR && brContext && !botCanShoot) {
        // Unarmed BR bots MUST hunt for a weapon first!
        const lootPos = brContext.onNearestLootPos?.(bot.position.x, bot.position.z, true);
        if (lootPos) {
          bot.state = 'objective';
          bot.targetPos = lootPos;
        } else if (bot.stateTimer <= 0) {
          bot.state = 'patrol';
          const angle = Math.random() * Math.PI * 2;
          const r = Math.random() * Math.max(10, brContext.radius * 0.65);
          bot.targetPos = new THREE.Vector3(
            brContext.centerX + Math.cos(angle) * r,
            0.4,
            brContext.centerZ + Math.sin(angle) * r
          );
          bot.stateTimer = 2.5 + Math.random() * 2.0;
        }
      } else if (isCarryingEnemyFlag && ctfContext) {
        bot.state = 'objective';
        bot.targetPos = this.pickCTFObjectivePosition(bot, ctfContext);
      } else if (
        bot.health < 22 &&
        hasLOS &&
        distToTarget < 14 &&
        activeTarget &&
        this.gameMode !== 'sector_domination' &&
        this.gameMode !== 'ctf'
      ) {
        bot.state = 'flee';
        bot.targetPos = activeTarget.pos.clone();
      } else if (hasLOS && activeTarget && botCanShoot) {
        bot.state = 'attack';
        bot.targetEntityId = activeTarget.id;
        bot.targetPos = activeTarget.pos.clone();
      } else if (isBR && brContext && bot.weapon === 'pistol' && brContext.onNearestLootPos) {
        const lootPos = brContext.onNearestLootPos(bot.position.x, bot.position.z, false);
        if (lootPos) {
          bot.state = 'objective';
          bot.targetPos = lootPos;
        } else if (bot.stateTimer <= 0) {
          bot.state = 'patrol';
          const angle = Math.random() * Math.PI * 2;
          const r = Math.random() * Math.max(8, brContext.radius * 0.72);
          bot.targetPos = new THREE.Vector3(
            brContext.centerX + Math.cos(angle) * r,
            0.4,
            brContext.centerZ + Math.sin(angle) * r
          );
          bot.stateTimer = 3.5 + Math.random() * 3.0;
        }
      } else if (this.gameMode === 'sector_domination' && sectorContext) {
        bot.state = 'objective';
        if (bot.stateTimer <= 0 || !bot.targetPos) {
          bot.targetPos = this.pickObjectivePosition(bot, sectorContext.sectors);
          bot.stateTimer = 1.6 + Math.random() * 1.2;
        }
      } else if (this.gameMode === 'ctf' && ctfContext) {
        bot.state = 'objective';
        if (bot.stateTimer <= 0 || !bot.targetPos) {
          bot.targetPos = this.pickCTFObjectivePosition(bot, ctfContext);
          bot.stateTimer = 0.9 + Math.random() * 0.7;
        }
      } else if (bot.state === 'attack' && !hasLOS) {
        bot.state = 'chase';
        if (this.gameMode === 'survival' && canTargetPlayer) {
          bot.targetPos = playerPosition.clone();
        }
        bot.stateTimer = 4.0;
      } else if (bot.stateTimer <= 0) {
        bot.state = 'patrol';
        if (isBR && brContext) {
          const angle = Math.random() * Math.PI * 2;
          const r = Math.random() * Math.max(8, brContext.radius * 0.75);
          bot.targetPos = new THREE.Vector3(
            brContext.centerX + Math.cos(angle) * r,
            0.4,
            brContext.centerZ + Math.sin(angle) * r
          );
        } else if (this.waypoints.length > 0) {
          const wp = this.waypoints[Math.floor(Math.random() * this.waypoints.length)];
          bot.targetPos = wp.clone().add(new THREE.Vector3((Math.random() - 0.5) * 6, 0, (Math.random() - 0.5) * 6));
        }
        bot.stateTimer = 4.0 + Math.random() * 4.0;
      }

      const moveDir = new THREE.Vector3();
      const lookTarget = new THREE.Vector3();

      if (bot.state === 'attack' && activeTarget) {
        lookTarget.copy(activeTarget.pos).add(new THREE.Vector3(0, 1.4, 0));

        const aimVector = lookTarget.clone().sub(bot.position.clone().add(new THREE.Vector3(0, 1.5, 0))).normalize();
        const targetYaw = Math.atan2(-aimVector.x, -aimVector.z);
        const targetPitch = Math.asin(THREE.MathUtils.clamp(aimVector.y, -0.99, 0.99));

        bot.yaw = THREE.MathUtils.damp(bot.yaw, targetYaw, 10, delta);
        bot.pitch = THREE.MathUtils.damp(bot.pitch, targetPitch, 8, delta);

        const forward = new THREE.Vector3(-Math.sin(bot.yaw), 0, -Math.cos(bot.yaw));
        const right = new THREE.Vector3(Math.cos(bot.yaw), 0, -Math.sin(bot.yaw));

        let forwardWeight = 0;
        if (distToTarget > 18) forwardWeight = 0.7;
        else if (distToTarget < 8) forwardWeight = -0.5;

        moveDir.addScaledVector(forward, forwardWeight);
        moveDir.addScaledVector(right, bot.strafeDir * 0.9);

        if (botCanShoot && bot.fireCooldown <= 0 && bot.launchTimer <= 0) {
          const cfg = WEAPON_CONFIGS[bot.weapon];
          const diff = isBR && brContext ? brContext.difficulty : 'normal';
          const rateFactor = diff === 'easy' ? 3.2 : diff === 'hard' ? 1.8 : 2.4;
          const spreadFactor = diff === 'easy' ? 0.085 : diff === 'hard' ? 0.028 : 0.048;

          bot.fireCooldown = (1 / cfg.fireRate) * rateFactor + 0.25 + Math.random() * 0.35;

          const spread = cfg.spread * 3.0 + spreadFactor;
          const spreadAim = aimVector.clone().add(new THREE.Vector3(
            (Math.random() - 0.5) * spread,
            (Math.random() - 0.5) * spread,
            (Math.random() - 0.5) * spread
          )).normalize();

          onBotFire(bot, spreadAim);
        }
      } else if (bot.state === 'objective' && bot.targetPos) {
        const toObj = bot.targetPos.clone().sub(bot.position);
        toObj.y = 0;
        const dist = toObj.length();
        if (dist > 2.2) {
          moveDir.copy(toObj.normalize());
          bot.yaw = THREE.MathUtils.damp(bot.yaw, Math.atan2(-moveDir.x, -moveDir.z), 7, delta);
        } else {
          // Inside sector zone: strafe & scan perimeter
          const right = new THREE.Vector3(Math.cos(bot.yaw), 0, -Math.sin(bot.yaw));
          moveDir.addScaledVector(right, bot.strafeDir * 0.55);
          bot.yaw += bot.strafeDir * delta * 0.9;
        }
      } else if (bot.state === 'chase' && bot.targetPos) {
        lookTarget.copy(bot.targetPos);
        const toTarget = bot.targetPos.clone().sub(bot.position);
        toTarget.y = 0;
        if (toTarget.length() > 2) {
          moveDir.copy(toTarget.normalize());
          bot.yaw = THREE.MathUtils.damp(bot.yaw, Math.atan2(-moveDir.x, -moveDir.z), 6, delta);
        }
      } else if (bot.state === 'patrol' && bot.targetPos) {
        const toWp = bot.targetPos.clone().sub(bot.position);
        toWp.y = 0;
        if (toWp.length() > 3) {
          moveDir.copy(toWp.normalize());
          bot.yaw = THREE.MathUtils.damp(bot.yaw, Math.atan2(-moveDir.x, -moveDir.z), 4, delta);
        }
      } else if (bot.state === 'flee' && bot.targetPos) {
        const away = bot.position.clone().sub(bot.targetPos);
        away.y = 0;
        if (away.lengthSq() > 0.001) {
          moveDir.copy(away.normalize());
          bot.yaw = THREE.MathUtils.damp(bot.yaw, Math.atan2(-moveDir.x, -moveDir.z), 8, delta);
        }
      }

      const moveSpeed = bot.state === 'flee' ? 8.0 : bot.state === 'objective' ? 6.8 : 6.2;
      if (bot.launchTimer > 0) {
        // Preserve explosion knockback trajectory with light air drag
        const airDrag = Math.max(0, 1 - delta * 1.15);
        bot.velocity.x *= airDrag;
        bot.velocity.z *= airDrag;
      } else {
        bot.velocity.x = moveDir.x * moveSpeed;
        bot.velocity.z = moveDir.z * moveSpeed;

        if (bot.isGrounded && Math.random() < 0.008) {
          bot.velocity.y = 9.5;
        }
      }

      const physRes = this.physics.moveEntity(
        bot.position,
        bot.velocity,
        0.35,
        1.75,
        delta,
        28
      );

      bot.position.copy(physRes.newPosition);
      bot.velocity.copy(physRes.newVelocity);
      bot.isGrounded = physRes.isGrounded;
      if (bot.isGrounded && bot.launchTimer > 0 && bot.launchTimer < 0.75) {
        bot.launchTimer = 0;
      }

      if (bot.position.y < -12) {
        bot.isAlive = false;
        bot.rig.root.visible = false;
        bot.respawnTimer = 2.5;
        continue;
      }

      if (physRes.jumpPadHit) {
        bot.velocity.y = physRes.jumpPadHit.jumpPower || 18;
      }

      bot.rig.root.position.copy(bot.position);
      bot.rig.root.rotation.y = bot.yaw;

      const horizSpeed = Math.hypot(bot.velocity.x, bot.velocity.z);
      const hitFlinch = Math.min(1, bot.hitFlinchTimer / 0.26);
      updateCharacterAnimation(
        bot.rig,
        horizSpeed,
        bot.isGrounded,
        bot.pitch,
        bot.animTime,
        hitFlinch,
        bot.launchTimer > 0
      );
    }
  }

  public respawnBot(bot: BotEntity): void {
    const pool =
      this.gameMode === 'sector_domination'
        ? bot.dominationTeam === 'invaders'
          ? this.invadersSpawns
          : this.defendersSpawns
        : (this.gameMode === 'ctf' || this.gameMode === 'team') &&
            (this.invadersSpawns.length > 0 || this.defendersSpawns.length > 0)
          ? bot.flagTeam === 'red'
            ? this.invadersSpawns
            : this.defendersSpawns
          : this.waypoints;
    const spawnIdx = Math.floor(Math.random() * Math.max(1, pool.length));
    const pos = pool[spawnIdx]?.clone() || new THREE.Vector3(0, 0.2, 0);

    bot.position.copy(pos);
    bot.velocity.set(0, 0, 0);
    bot.health = bot.maxHealth;
    bot.isAlive = true;
    bot.rig.root.visible = true;
    bot.rig.root.position.copy(pos);
    bot.state =
      this.gameMode === 'sector_domination' || this.gameMode === 'ctf'
        ? 'objective'
        : 'patrol';
    bot.stateTimer = 1.2;
    bot.hitFlinchTimer = 0;
    bot.launchTimer = 0;
    bot.fireCooldown = 1.0 + Math.random() * 1.0;
  }

  public clear(): void {
    for (const bot of this.bots) {
      if (bot.parachuteMesh) {
        bot.rig.root.remove(bot.parachuteMesh);
        disposeParachuteCanopy(bot.parachuteMesh);
        bot.parachuteMesh = null;
      }
      this.scene.remove(bot.rig.root);
      const disposedMats = new Set<THREE.Material>();
      bot.rig.root.traverse((child) => {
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
    this.bots = [];
  }
}
