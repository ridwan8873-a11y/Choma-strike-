import * as THREE from 'three';
import { SafeZoneState } from '../types/game';

interface ZonePhaseConfig {
  waitSeconds: number;
  shrinkSeconds: number;
  targetRadius: number;
  damagePerSecond: number;
}

const ZONE_PHASES: ZonePhaseConfig[] = [
  { waitSeconds: 28, shrinkSeconds: 25, targetRadius: 72, damagePerSecond: 2 },
  { waitSeconds: 22, shrinkSeconds: 22, targetRadius: 46, damagePerSecond: 4 },
  { waitSeconds: 18, shrinkSeconds: 20, targetRadius: 26, damagePerSecond: 7 },
  { waitSeconds: 15, shrinkSeconds: 18, targetRadius: 12, damagePerSecond: 11 },
  { waitSeconds: 10, shrinkSeconds: 16, targetRadius: 0, damagePerSecond: 16 },
];

/**
 * Dynamic Battle Royale shrinking safe zone synchronized with match timer.
 * Renders a crisp low-poly translucent storm dome cylinder and next-zone guide ring.
 */
export class BattleRoyaleZoneManager {
  public phase = 0; // 0..ZONE_PHASES.length - 1
  public centerX = 0;
  public centerZ = 0;
  public radius = 115;

  private startCenterX = 0;
  private startCenterZ = 0;
  private startRadius = 115;

  public nextCenterX = 0;
  public nextCenterZ = 0;
  public nextRadius = 72;

  public isShrinking = false;
  public phaseTimer = ZONE_PHASES[0].waitSeconds;
  public damagePerSecond = ZONE_PHASES[0].damagePerSecond;

  private zoneWallMesh: THREE.Mesh;
  private zoneWallMat: THREE.MeshBasicMaterial;
  private nextRingMesh: THREE.Mesh;
  private nextRingMat: THREE.MeshBasicMaterial;
  private warningTriggeredForPhase = -1;

  constructor(
    private scene: THREE.Scene,
    private onZoneWarning?: (phase: number, isShrinking: boolean) => void
  ) {
    // Translucent cyan-blue/crimson energy cylinder for active safe zone boundary
    const cylGeo = new THREE.CylinderGeometry(1, 1, 56, 40, 1, true);
    this.zoneWallMat = new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.zoneWallMesh = new THREE.Mesh(cylGeo, this.zoneWallMat);
    this.zoneWallMesh.position.y = 26;
    this.scene.add(this.zoneWallMesh);

    // Subtle ground ring showing next target safe zone
    const ringGeo = new THREE.RingGeometry(0.96, 1.0, 48);
    ringGeo.rotateX(-Math.PI / 2);
    this.nextRingMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.nextRingMesh = new THREE.Mesh(ringGeo, this.nextRingMat);
    this.nextRingMesh.position.y = 0.25;
    this.scene.add(this.nextRingMesh);

    this.pickNextCenter();
    this.syncMeshes();
  }

  private pickNextCenter(): void {
    const cfg = ZONE_PHASES[Math.min(this.phase, ZONE_PHASES.length - 1)];
    const maxShift = Math.max(0, (this.radius - cfg.targetRadius) * 0.45);
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.random() * maxShift;
    this.nextCenterX = Math.max(-72, Math.min(72, this.centerX + Math.cos(angle) * dist));
    this.nextCenterZ = Math.max(-72, Math.min(72, this.centerZ + Math.sin(angle) * dist));
    this.nextRadius = cfg.targetRadius;
  }

  public update(dt: number): void {
    const cfg = ZONE_PHASES[Math.min(this.phase, ZONE_PHASES.length - 1)];
    this.damagePerSecond = cfg.damagePerSecond;

    if (!this.isShrinking) {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 5 && this.phaseTimer > 0 && this.warningTriggeredForPhase !== this.phase) {
        this.warningTriggeredForPhase = this.phase;
        this.onZoneWarning?.(this.phase + 1, false);
      }
      if (this.phaseTimer <= 0) {
        this.isShrinking = true;
        this.phaseTimer = cfg.shrinkSeconds;
        this.startCenterX = this.centerX;
        this.startCenterZ = this.centerZ;
        this.startRadius = this.radius;
        this.onZoneWarning?.(this.phase + 1, true);
      }
    } else {
      this.phaseTimer -= dt;
      const progress = Math.min(1, Math.max(0, 1 - this.phaseTimer / cfg.shrinkSeconds));
      this.centerX = this.startCenterX + (this.nextCenterX - this.startCenterX) * progress;
      this.centerZ = this.startCenterZ + (this.nextCenterZ - this.startCenterZ) * progress;
      this.radius = Math.max(0, this.startRadius + (this.nextRadius - this.startRadius) * progress);

      if (this.phaseTimer <= 0) {
        this.centerX = this.nextCenterX;
        this.centerZ = this.nextCenterZ;
        this.radius = this.nextRadius;
        this.isShrinking = false;
        if (this.phase < ZONE_PHASES.length - 1) {
          this.phase += 1;
          this.phaseTimer = ZONE_PHASES[this.phase].waitSeconds;
          this.pickNextCenter();
        } else {
          this.phaseTimer = 0;
        }
      }
    }

    // Shift wall tint toward urgent red during shrink or final phases
    this.zoneWallMat.color.setHex(this.isShrinking || this.phase >= 3 ? 0xef4444 : 0x0ea5e9);
    this.zoneWallMat.opacity = this.isShrinking ? 0.3 : 0.2;
    this.syncMeshes();
  }

  private syncMeshes(): void {
    const safeR = Math.max(0.5, this.radius);
    this.zoneWallMesh.position.set(this.centerX, 26, this.centerZ);
    this.zoneWallMesh.scale.set(safeR, 1, safeR);

    if (this.nextRadius > 0.5) {
      this.nextRingMesh.visible = true;
      this.nextRingMesh.position.set(this.nextCenterX, 0.25, this.nextCenterZ);
      this.nextRingMesh.scale.set(this.nextRadius, 1, this.nextRadius);
    } else {
      this.nextRingMesh.visible = false;
    }
  }

  public isOutside(x: number, z: number): boolean {
    const dx = x - this.centerX;
    const dz = z - this.centerZ;
    return dx * dx + dz * dz > this.radius * this.radius;
  }

  public getState(playerX: number, playerZ: number): SafeZoneState {
    return {
      phase: this.phase + 1,
      maxPhases: ZONE_PHASES.length,
      centerX: this.centerX,
      centerZ: this.centerZ,
      radius: this.radius,
      nextCenterX: this.nextCenterX,
      nextCenterZ: this.nextCenterZ,
      nextRadius: this.nextRadius,
      isShrinking: this.isShrinking,
      countdown: Math.max(0, Math.ceil(this.phaseTimer)),
      damagePerSecond: this.damagePerSecond,
      playerOutsideZone: this.isOutside(playerX, playerZ),
    };
  }

  public dispose(): void {
    this.scene.remove(this.zoneWallMesh);
    this.scene.remove(this.nextRingMesh);
    this.zoneWallMesh.geometry.dispose();
    this.zoneWallMat.dispose();
    this.nextRingMesh.geometry.dispose();
    this.nextRingMat.dispose();
  }
}
