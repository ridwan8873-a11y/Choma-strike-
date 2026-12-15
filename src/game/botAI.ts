import * as THREE from 'three';
import { CharacterColor, CHARACTER_COLORS, WeaponType } from '../types/game';
import { CharacterRig, createCharacterRig, updateCharacterAnimation } from './character';
import { PhysicsEngine } from './physics';
import { WEAPON_CONFIGS } from './weapons';

export type BotState = 'patrol' | 'chase' | 'attack' | 'flee';

export interface BotEntity {
  id: string;
  name: string;
  color: CharacterColor;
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

  constructor(scene: THREE.Scene, physics: PhysicsEngine) {
    this.scene = scene;
    this.physics = physics;
  }

  public setWaypoints(points: [number, number, number][]): void {
    this.waypoints = points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  }

  public spawnBots(count: number, playerColor: CharacterColor, gameMode: string): BotEntity[] {
    this.clear();
    const availableColors: CharacterColor[] = ['red', 'blue', 'green', 'yellow', 'purple', 'orange', 'cyan'];
    const botWeapons: WeaponType[] = ['rifle', 'pistol', 'shotgun', 'sniper', 'rifle', 'rocket'];

    for (let i = 0; i < count; i++) {
      // Pick a distinct color
      let color: CharacterColor;
      if (gameMode === 'team') {
        // Red team vs Blue team
        color = playerColor === 'blue' ? 'red' : 'blue';
      } else {
        const otherColors = availableColors.filter((c) => c !== playerColor);
        color = otherColors[i % otherColors.length];
      }

      const rig = createCharacterRig(color);
      const name = `${BOT_NAMES[i % BOT_NAMES.length]}-${color.toUpperCase().slice(0, 3)}`;
      const weapon = botWeapons[i % botWeapons.length];

      // Spawn at waypoint
      const spawnIdx = i % Math.max(1, this.waypoints.length);
      const spawnPos = this.waypoints[spawnIdx]?.clone() || new THREE.Vector3((i - count / 2) * 6, 1.2, 0);

      rig.root.position.copy(spawnPos);
      this.scene.add(rig.root);

      const bot: BotEntity = {
        id: `bot_${i}_${Date.now()}`,
        name,
        color,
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
        fireCooldown: Math.random() * 0.5,
        stateTimer: Math.random() * 3,
        strafeDir: Math.random() > 0.5 ? 1 : -1,
        strafeTimer: 1.5,
        isGrounded: true,
        animTime: Math.random() * 10,
        respawnTimer: 0,
      };

      this.bots.push(bot);
    }

    return this.bots;
  }

  public getBots(): BotEntity[] {
    return this.bots;
  }

  /**
   * Update all bots AI behavior, movement, aiming, and firing
   */
  public update(
    delta: number,
    playerPosition: THREE.Vector3,
    isPlayerAlive: boolean,
    onBotFire: (bot: BotEntity, aimDir: THREE.Vector3) => void
  ): void {
    for (const bot of this.bots) {
      if (!bot.isAlive) {
        bot.respawnTimer -= delta;
        if (bot.respawnTimer <= 0) {
          this.respawnBot(bot);
        }
        continue;
      }

      bot.animTime += delta;
      bot.fireCooldown -= delta;
      bot.stateTimer -= delta;
      bot.strafeTimer -= delta;

      if (bot.strafeTimer <= 0) {
        bot.strafeDir = Math.random() > 0.5 ? 1 : -1;
        bot.strafeTimer = 1.0 + Math.random() * 1.5;
      }

      const distToPlayer = bot.position.distanceTo(playerPosition);
      const hasLOS = isPlayerAlive && distToPlayer < 65 && this.physics.hasLineOfSight(
        bot.position.clone().add(new THREE.Vector3(0, 1.5, 0)),
        playerPosition.clone().add(new THREE.Vector3(0, 1.5, 0))
      );

      // State transitions
      if (bot.health < 25 && hasLOS && distToPlayer < 18) {
        bot.state = 'flee';
      } else if (hasLOS) {
        bot.state = 'attack';
        bot.targetEntityId = 'player';
      } else if (bot.state === 'attack' && !hasLOS) {
        bot.state = 'chase';
        bot.targetPos = playerPosition.clone();
        bot.stateTimer = 4.0;
      } else if (bot.stateTimer <= 0) {
        bot.state = 'patrol';
        // Pick random waypoint
        if (this.waypoints.length > 0) {
          const wp = this.waypoints[Math.floor(Math.random() * this.waypoints.length)];
          bot.targetPos = wp.clone().add(new THREE.Vector3((Math.random() - 0.5) * 6, 0, (Math.random() - 0.5) * 6));
        }
        bot.stateTimer = 4.0 + Math.random() * 4.0;
      }

      // Movement & Aim direction
      const moveDir = new THREE.Vector3();
      const lookTarget = new THREE.Vector3();

      if (bot.state === 'attack') {
        lookTarget.copy(playerPosition).add(new THREE.Vector3(0, 1.4, 0));

        // Aiming calculations
        const aimVector = lookTarget.clone().sub(bot.position.clone().add(new THREE.Vector3(0, 1.5, 0))).normalize();
        const targetYaw = Math.atan2(-aimVector.x, -aimVector.z);
        const targetPitch = Math.asin(aimVector.y);

        // Smooth aim interpolation
        bot.yaw = THREE.MathUtils.damp(bot.yaw, targetYaw, 10, delta);
        bot.pitch = THREE.MathUtils.damp(bot.pitch, targetPitch, 8, delta);

        // Combat strafing + advance/retreat spacing
        const forward = new THREE.Vector3(-Math.sin(bot.yaw), 0, -Math.cos(bot.yaw));
        const right = new THREE.Vector3(Math.cos(bot.yaw), 0, -Math.sin(bot.yaw));

        // Keep optimal distance around 14m
        let forwardWeight = 0;
        if (distToPlayer > 18) forwardWeight = 0.7;
        else if (distToPlayer < 8) forwardWeight = -0.5;

        moveDir.addScaledVector(forward, forwardWeight);
        moveDir.addScaledVector(right, bot.strafeDir * 0.9);

        // Fire weapon when aimed near player
        if (bot.fireCooldown <= 0 && isPlayerAlive) {
          const cfg = WEAPON_CONFIGS[bot.weapon];
          bot.fireCooldown = 1 / cfg.fireRate + Math.random() * 0.15;

          // Add subtle bot spread inaccuracy
          const spread = cfg.spread * 1.5;
          const spreadAim = aimVector.clone().add(new THREE.Vector3(
            (Math.random() - 0.5) * spread,
            (Math.random() - 0.5) * spread,
            (Math.random() - 0.5) * spread
          )).normalize();

          onBotFire(bot, spreadAim);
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
      } else if (bot.state === 'flee') {
        // Run opposite of player
        const away = bot.position.clone().sub(playerPosition);
        away.y = 0;
        moveDir.copy(away.normalize());
        bot.yaw = THREE.MathUtils.damp(bot.yaw, Math.atan2(-moveDir.x, -moveDir.z), 8, delta);
      }

      // Apply movement speed
      const moveSpeed = bot.state === 'flee' ? 8.5 : 7.0;
      bot.velocity.x = moveDir.x * moveSpeed;
      bot.velocity.z = moveDir.z * moveSpeed;

      // Random bot jumping or jump pad leaping
      if (bot.isGrounded && Math.random() < 0.008) {
        bot.velocity.y = 9.5;
      }

      // Physics integration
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

      // Handle jump pad
      if (physRes.jumpPadHit) {
        bot.velocity.y = physRes.jumpPadHit.jumpPower || 18;
      }

      // Sync 3D Rig transform
      bot.rig.root.position.copy(bot.position);
      bot.rig.root.rotation.y = bot.yaw;

      const horizSpeed = Math.hypot(bot.velocity.x, bot.velocity.z);
      updateCharacterAnimation(bot.rig, horizSpeed, bot.isGrounded, bot.pitch, bot.animTime);
    }
  }

  public respawnBot(bot: BotEntity): void {
    const spawnIdx = Math.floor(Math.random() * Math.max(1, this.waypoints.length));
    const pos = this.waypoints[spawnIdx]?.clone() || new THREE.Vector3(0, 1.2, 0);

    bot.position.copy(pos);
    bot.velocity.set(0, 0, 0);
    bot.health = bot.maxHealth;
    bot.isAlive = true;
    bot.rig.root.visible = true;
    bot.rig.root.position.copy(pos);
    bot.state = 'patrol';
    bot.stateTimer = 2.0;
  }

  public clear(): void {
    for (const bot of this.bots) {
      this.scene.remove(bot.rig.root);
    }
    this.bots = [];
  }
}
