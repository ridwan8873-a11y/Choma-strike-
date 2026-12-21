import * as THREE from 'three';
import {
  CharacterColor,
  CTFFlagInfo,
  DominationTeam,
  FlagTeam,
  SectorHUDInfo,
  WeaponType,
} from '../types/game';
import { CharacterRig, createCharacterRig, updateCharacterAnimation } from './character';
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
      const weapon = gameMode === 'sniper_duel' ? 'sniper' : botWeapons[i % botWeapons.length];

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
      };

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

    if (this.gameMode === 'ffa' || this.gameMode === 'sniper_duel') {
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
    ctfContext?: CTFBotContext
  ): void {
    const isPrep = Boolean(sectorContext?.isPrepPhase);

    for (const bot of this.bots) {
      if (!bot.isAlive) {
        if (!isPrep) {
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

      const activeTarget = this.findBestTarget(bot, playerPosition, canTargetPlayer);
      const hasLOS = activeTarget !== null;
      const distToTarget = activeTarget ? activeTarget.dist : Infinity;

      const isCarryingEnemyFlag =
        this.gameMode === 'ctf' &&
        Boolean(ctfContext) &&
        ((bot.flagTeam === 'red' && ctfContext!.blueFlag.carrierId === bot.id) ||
          (bot.flagTeam === 'blue' && ctfContext!.redFlag.carrierId === bot.id));

      // State transitions
      if (isCarryingEnemyFlag && ctfContext) {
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
      } else if (hasLOS && activeTarget) {
        bot.state = 'attack';
        bot.targetEntityId = activeTarget.id;
        bot.targetPos = activeTarget.pos.clone();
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
        if (this.waypoints.length > 0) {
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

        if (bot.fireCooldown <= 0 && bot.launchTimer <= 0) {
          const cfg = WEAPON_CONFIGS[bot.weapon];
          bot.fireCooldown = (1 / cfg.fireRate) * 2.4 + 0.3 + Math.random() * 0.4;

          const spread = cfg.spread * 3.5 + 0.045;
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
