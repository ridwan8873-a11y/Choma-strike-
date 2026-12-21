import * as THREE from 'three';
import { DamageIndicator } from '../types/game';
import { PhysicsEngine } from './physics';
import { WEAPON_CONFIGS } from './weapons';

export interface BulletTracer {
  mesh: THREE.Mesh;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  color: number;
  life: number;
  maxLife: number;
}

interface SharedMaterialHandle {
  material: THREE.Material;
  refs: number;
}

export interface ImpactParticle {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
  initialScale: number;
  matHandle?: SharedMaterialHandle;
}

export interface RocketProjectile {
  mesh: THREE.Group;
  velocity: THREE.Vector3;
  position: THREE.Vector3;
  shooterId: string;
  shooterColor: string;
  damage: number;
  life: number;
  materials: THREE.Material[];
  geometries?: THREE.BufferGeometry[];
  isLegendarySingularity?: boolean;
  trailTimer?: number;
}

export interface ExplosionVisual {
  sphere: THREE.Mesh;
  innerSphere?: THREE.Mesh;
  ring?: THREE.Mesh;
  sphereDisposed: boolean;
  cubes: ImpactParticle[];
  debrisMat: THREE.MeshLambertMaterial;
  extraMats?: THREE.Material[];
  life: number;
  maxLife: number;
  maxScale?: number;
}

export interface MuzzleFlashInstance {
  group: THREE.Group;
  ring?: THREE.Mesh;
  flameCone?: THREE.Mesh;
  mats: THREE.Material[];
  life: number;
  maxLife: number;
  followTarget?: THREE.Object3D;
}

export interface SmokePuff {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
  initialScale: number;
}

export interface RocketTarget {
  id: string;
  position: THREE.Vector3;
  isAlive: boolean;
}

export interface CelestialPillarEffect {
  group: THREE.Group;
  pillar: THREE.Mesh;
  ring: THREE.Mesh;
  ringOuter: THREE.Mesh;
  shards: { mesh: THREE.Mesh; velY: number; rotSpeed: number; radius: number; angle: number }[];
  mats: THREE.Material[];
  life: number;
  maxLife: number;
}

export class VisualEffectsSystem {
  private scene: THREE.Scene;
  private tracers: BulletTracer[] = [];
  private particles: ImpactParticle[] = [];
  private rockets: RocketProjectile[] = [];
  private explosions: ExplosionVisual[] = [];
  private muzzleFlashes: MuzzleFlashInstance[] = [];
  private celestialPillars: CelestialPillarEffect[] = [];
  private smokePuffs: SmokePuff[] = [];
  public damageIndicators: DamageIndicator[] = [];

  // Shared geometric definitions for high performance
  private cubeGeo: THREE.BoxGeometry;
  private tracerGeo: THREE.CylinderGeometry;
  private explosionGeo: THREE.IcosahedronGeometry;

  // [Bug #8] Geometri & material muzzle flash dibuat sekali di constructor lalu dipakai ulang
  private muzzleGeo1: THREE.BoxGeometry;
  private muzzleGeo2: THREE.BoxGeometry;
  private muzzleGeo3: THREE.BoxGeometry;
  private muzzleConeGeo: THREE.ConeGeometry;
  private muzzleRingGeo: THREE.TorusGeometry;
  private smokeGeo: THREE.IcosahedronGeometry;
  private muzzleMaterials: Map<number, THREE.MeshBasicMaterial>;

  // [Bug #8] Geometri roket dibuat sekali di constructor lalu dipakai ulang
  private rocketBodyGeo: THREE.CylinderGeometry;
  private rocketNoseGeo: THREE.ConeGeometry;
  private rocketFin1Geo: THREE.BoxGeometry;
  private rocketFin2Geo: THREE.BoxGeometry;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.cubeGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    this.tracerGeo = new THREE.CylinderGeometry(0.04, 0.04, 1, 6);
    this.tracerGeo.rotateX(Math.PI / 2);
    this.explosionGeo = new THREE.IcosahedronGeometry(1, 1);

    // [Bug #8] Pre-create bold fiery muzzle flash geometries and weapon color materials
    this.muzzleGeo1 = new THREE.BoxGeometry(0.24, 0.24, 0.05);
    this.muzzleGeo2 = new THREE.BoxGeometry(0.42, 0.075, 0.05);
    this.muzzleGeo3 = new THREE.BoxGeometry(0.075, 0.42, 0.05);
    this.muzzleConeGeo = new THREE.ConeGeometry(0.13, 0.56, 7);
    this.muzzleConeGeo.rotateX(Math.PI / 2);
    this.muzzleConeGeo.translate(0, 0, 0.28);
    this.muzzleRingGeo = new THREE.TorusGeometry(0.16, 0.024, 6, 12);
    this.smokeGeo = new THREE.IcosahedronGeometry(0.42, 0);
    this.muzzleMaterials = new Map<number, THREE.MeshBasicMaterial>();
    Object.values(WEAPON_CONFIGS).forEach((cfg) => {
      if (!this.muzzleMaterials.has(cfg.colorNum)) {
        this.muzzleMaterials.set(cfg.colorNum, new THREE.MeshBasicMaterial({ color: cfg.colorNum }));
      }
    });
    [0xffffff, 0xff6600, 0xfef08a, 0xfbbf24, 0x00f5ff, 0xe879f9].forEach((c) => {
      if (!this.muzzleMaterials.has(c)) {
        this.muzzleMaterials.set(c, new THREE.MeshBasicMaterial({ color: c }));
      }
    });

    // [Bug #8] Pre-create rocket geometries
    this.rocketBodyGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.45, 6);
    this.rocketBodyGeo.rotateX(Math.PI / 2);
    this.rocketNoseGeo = new THREE.ConeGeometry(0.08, 0.16, 6);
    this.rocketNoseGeo.rotateX(-Math.PI / 2);
    this.rocketFin1Geo = new THREE.BoxGeometry(0.26, 0.02, 0.12);
    this.rocketFin2Geo = new THREE.BoxGeometry(0.02, 0.26, 0.12);
  }

  /**
   * Spawns a vibrant solid-color bullet tracer beam
   */
  public spawnBulletTracer(from: THREE.Vector3, to: THREE.Vector3, color: number): void {
    const dist = from.distanceTo(to);
    const midPoint = from.clone().add(to).multiplyScalar(0.5);

    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
    });

    const mesh = new THREE.Mesh(this.tracerGeo, mat);
    mesh.position.copy(midPoint);
    mesh.scale.set(1, 1, Math.max(0.2, dist));
    mesh.lookAt(to);

    this.scene.add(mesh);
    this.tracers.push({
      mesh,
      startPos: from.clone(),
      endPos: to.clone(),
      color,
      life: 0.18,
      maxLife: 0.18,
    });
  }

  /**
   * Spawns a punchy, bold fiery muzzle blast:
   * - White-hot inner flame cone shooting out the barrel
   * - Fiery orange-amber outer flame cross
   * - Expanding muzzle shockwave ring
   * - Flying glowing spark embers
   */
  public spawnMuzzleFlash(
    muzzlePos: THREE.Vector3,
    dir: THREE.Vector3,
    color: number,
    followTarget?: THREE.Object3D,
    intensity: number = 1.0
  ): void {
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
    });
    const fireMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
    });
    const outerFlameMat = new THREE.MeshBasicMaterial({
      color: 0xdc2626,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    });
    const accentMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });

    const flashGroup = new THREE.Group();
    const s = intensity;

    // Triple-layered roaring forward flame jet
    const outerJet = new THREE.Mesh(this.muzzleConeGeo, outerFlameMat);
    outerJet.scale.set(1.45 * s, 1.45 * s, 1.8 * s);
    const flameCone = new THREE.Mesh(this.muzzleConeGeo, fireMat);
    flameCone.scale.set(1.18 * s, 1.18 * s, 1.48 * s);
    const innerCone = new THREE.Mesh(this.muzzleConeGeo, coreMat);
    innerCone.scale.set(0.68 * s, 0.68 * s, 1.05 * s);
    flashGroup.add(outerJet, flameCone, innerCone);

    // Bold glowing fiery muzzle cross-blades
    const cross1 = new THREE.Mesh(this.muzzleGeo1, coreMat);
    cross1.scale.setScalar(1.45 * s);
    cross1.rotation.z = Math.PI / 4;
    const cross2 = new THREE.Mesh(this.muzzleGeo2, fireMat);
    cross2.scale.set(1.7 * s, 1.3 * s, 1.0);
    const cross3 = new THREE.Mesh(this.muzzleGeo3, fireMat);
    cross3.scale.set(1.3 * s, 1.7 * s, 1.0);
    const cross4 = new THREE.Mesh(this.muzzleGeo2, accentMat);
    cross4.scale.setScalar(1.35 * s);
    cross4.rotation.z = Math.PI / 4;
    const cross5 = new THREE.Mesh(this.muzzleGeo3, accentMat);
    cross5.scale.setScalar(1.35 * s);
    cross5.rotation.z = Math.PI / 4;
    flashGroup.add(cross1, cross2, cross3, cross4, cross5);

    // Expanding muzzle shockwave ring
    const ring = new THREE.Mesh(this.muzzleRingGeo, fireMat);
    ring.position.z = 0.1;
    ring.scale.setScalar(1.1 * s);
    flashGroup.add(ring);

    flashGroup.position.copy(muzzlePos);
    flashGroup.lookAt(muzzlePos.clone().add(dir));

    this.scene.add(flashGroup);
    this.muzzleFlashes.push({
      group: flashGroup,
      ring,
      flameCone,
      mats: [coreMat, fireMat, outerFlameMat, accentMat],
      life: 0.155,
      maxLife: 0.155,
      followTarget,
    });

    // Flying fiery muzzle sparks & glowing embers shooting outward from barrel
    const sparkCount = Math.max(7, Math.round(8 * intensity));
    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.98,
    });
    const emberMat = new THREE.MeshBasicMaterial({
      color: 0xea580c,
      transparent: true,
      opacity: 0.94,
    });
    const sparkHandle: SharedMaterialHandle = { material: sparkMat, refs: Math.ceil(sparkCount / 2) };
    const emberHandle: SharedMaterialHandle = { material: emberMat, refs: Math.floor(sparkCount / 2) };
    for (let i = 0; i < sparkCount; i++) {
      const isBright = i % 2 === 0;
      const spark = new THREE.Mesh(this.cubeGeo, isBright ? sparkMat : emberMat);
      spark.position.copy(muzzlePos);
      const scale = 0.24 + Math.random() * 0.26;
      spark.scale.set(scale * 0.85, scale * 0.85, scale * 3.2);
      const spread = 6.2;
      const vel = dir
        .clone()
        .multiplyScalar(15 + Math.random() * 14)
        .add(
          new THREE.Vector3(
            (Math.random() - 0.5) * spread,
            (Math.random() - 0.5) * spread + 0.9,
            (Math.random() - 0.5) * spread
          )
        );
      spark.lookAt(muzzlePos.clone().add(vel));
      this.scene.add(spark);
      this.particles.push({
        mesh: spark,
        velocity: vel,
        life: 0.22 + Math.random() * 0.15,
        maxLife: 0.37,
        initialScale: scale,
        matHandle: isBright ? sparkHandle : emberHandle,
      });
    }
  }

  /**
   * Spawns a dramatic luxury gold-cyan twin-core railgun beam with energy rings for the Legendary AWP
   */
  public spawnLegendaryTracer(from: THREE.Vector3, to: THREE.Vector3): void {
    const dist = Math.max(0.2, from.distanceTo(to));
    const midPoint = from.clone().add(to).multiplyScalar(0.5);

    // Outer blazing royal gold/solar energy sheath
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.86,
    });
    const outerMesh = new THREE.Mesh(this.tracerGeo, outerMat);
    outerMesh.position.copy(midPoint);
    outerMesh.scale.set(4.2, 4.2, dist);
    outerMesh.lookAt(to);
    this.scene.add(outerMesh);
    this.tracers.push({
      mesh: outerMesh,
      startPos: from.clone(),
      endPos: to.clone(),
      color: 0xf59e0b,
      life: 0.56,
      maxLife: 0.56,
    });

    // Razor-sharp inner cyan plasma core
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.98,
    });
    const innerMesh = new THREE.Mesh(this.tracerGeo, innerMat);
    innerMesh.position.copy(midPoint);
    innerMesh.scale.set(1.9, 1.9, dist);
    innerMesh.lookAt(to);
    this.scene.add(innerMesh);
    this.tracers.push({
      mesh: innerMesh,
      startPos: from.clone(),
      endPos: to.clone(),
      color: 0x06b6d4,
      life: 0.65,
      maxLife: 0.65,
    });

    // Energy shockwave rings along the shot beam
    const dir = to.clone().sub(from).normalize();
    const ringGeo = new THREE.TorusGeometry(0.36, 0.045, 6, 14);
    const ringCount = Math.min(5, Math.max(2, Math.floor(dist / 10)));
    for (let i = 1; i <= ringCount; i++) {
      const frac = i / (ringCount + 1);
      const rPos = from.clone().addScaledVector(dir, dist * frac);
      const rMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xd946ef : 0x06b6d4,
        transparent: true,
        opacity: 0.96,
      });
      const ring = new THREE.Mesh(ringGeo, rMat);
      ring.position.copy(rPos);
      ring.lookAt(to);
      this.scene.add(ring);

      this.tracers.push({
        mesh: ring,
        startPos: rPos.clone(),
        endPos: to.clone(),
        color: i % 2 === 0 ? 0xe879f9 : 0x00f5ff,
        life: 0.58,
        maxLife: 0.58,
      });
    }
  }

  /**
   * Spawns a royal golden-cyan shockwave burst & plasma flame cone for the Legendary AWP
   */
  public spawnLegendaryMuzzleFlash(
    muzzlePos: THREE.Vector3,
    dir: THREE.Vector3,
    followTarget?: THREE.Object3D
  ): void {
    const group = new THREE.Group();
    const goldMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
    });
    const cyanMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.98,
      side: THREE.DoubleSide,
    });
    const magMat = new THREE.MeshBasicMaterial({
      color: 0xd946ef,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
    });
    const whiteMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.98,
      side: THREE.DoubleSide,
    });

    // Roaring triple-stage celestial dragon-fire cone
    const outerCone = new THREE.Mesh(this.muzzleConeGeo, magMat);
    outerCone.scale.set(2.15, 2.15, 2.5);
    const flameCone = new THREE.Mesh(this.muzzleConeGeo, goldMat);
    flameCone.scale.set(1.75, 1.75, 2.1);
    const innerCone = new THREE.Mesh(this.muzzleConeGeo, whiteMat);
    innerCone.scale.set(1.0, 1.0, 1.65);
    group.add(outerCone, flameCone, innerCone);

    const c1 = new THREE.Mesh(this.muzzleGeo1, whiteMat);
    c1.scale.set(2.6, 2.6, 1.6);
    c1.rotation.z = Math.PI / 4;
    const c2 = new THREE.Mesh(this.muzzleGeo2, cyanMat);
    c2.scale.set(3.2, 1.8, 1.5);
    const c3 = new THREE.Mesh(this.muzzleGeo3, cyanMat);
    c3.scale.set(1.8, 3.2, 1.5);
    const c4 = new THREE.Mesh(this.muzzleGeo2, goldMat);
    c4.scale.set(2.5, 1.5, 1.5);
    c4.rotation.z = Math.PI / 4;
    const c5 = new THREE.Mesh(this.muzzleGeo3, goldMat);
    c5.scale.set(1.5, 2.5, 1.5);
    c5.rotation.z = Math.PI / 4;
    group.add(c1, c2, c3, c4, c5);

    // Twin expanding shockwave rings
    const ring = new THREE.Mesh(this.muzzleRingGeo, cyanMat);
    ring.position.z = 0.14;
    ring.scale.setScalar(1.65);
    const ring2 = new THREE.Mesh(this.muzzleRingGeo, magMat);
    ring2.position.z = 0.34;
    ring2.scale.setScalar(1.1);
    group.add(ring, ring2);

    group.position.copy(muzzlePos);
    group.lookAt(muzzlePos.clone().add(dir));

    this.scene.add(group);
    this.muzzleFlashes.push({
      group,
      ring,
      flameCone,
      mats: [goldMat, cyanMat, magMat, whiteMat],
      life: 0.24,
      maxLife: 0.24,
      followTarget,
    });

    // Shower of royal gold & cyan plasma sparks
    const sparkMatA = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.98,
    });
    const sparkMatB = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.98,
    });
    const handleA: SharedMaterialHandle = { material: sparkMatA, refs: 7 };
    const handleB: SharedMaterialHandle = { material: sparkMatB, refs: 7 };
    for (let i = 0; i < 14; i++) {
      const isA = i % 2 === 0;
      const spark = new THREE.Mesh(this.cubeGeo, isA ? sparkMatA : sparkMatB);
      spark.position.copy(muzzlePos);
      const scale = 0.3 + Math.random() * 0.32;
      spark.scale.set(scale * 0.9, scale * 0.9, scale * 3.4);
      const vel = dir
        .clone()
        .multiplyScalar(18 + Math.random() * 18)
        .add(
          new THREE.Vector3(
            (Math.random() - 0.5) * 10,
            (Math.random() - 0.5) * 10,
            (Math.random() - 0.5) * 10
          )
        );
      spark.lookAt(muzzlePos.clone().add(vel));
      this.scene.add(spark);
      this.particles.push({
        mesh: spark,
        velocity: vel,
        life: 0.28 + Math.random() * 0.2,
        maxLife: 0.48,
        initialScale: scale,
        matHandle: isA ? handleA : handleB,
      });
    }
  }

  /**
   * Spawns the signature Legendary AWP Kill Effect:
   * A soaring golden-cyan celestial light pillar, expanding shockwave rings,
   * and ascending diamond crystal shards!
   */
  public spawnLegendaryKillPillar(position: THREE.Vector3): void {
    const group = new THREE.Group();
    group.position.set(position.x, position.y, position.z);

    const pillarMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    });
    const innerPillarMat = new THREE.MeshBasicMaterial({
      color: 0x00f5ff,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
    });
    const ringOuterMat = new THREE.MeshBasicMaterial({
      color: 0xe879f9,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    const shardMat = new THREE.MeshBasicMaterial({
      color: 0x00f5ff,
      transparent: true,
      opacity: 0.95,
    });

    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.72, 22, 10, 1, true), pillarMat);
    pillar.position.y = 11;
    const innerPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.34, 24, 8, 1, true), innerPillarMat);
    innerPillar.position.y = 12;
    group.add(pillar, innerPillar);

    const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 1.08, 24), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.2;
    group.add(ring);

    const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.08, 6, 16), ringOuterMat);
    ringOuter.rotation.x = Math.PI / 2;
    ringOuter.position.y = 1.0;
    group.add(ringOuter);

    const shardGeo = new THREE.OctahedronGeometry(0.22, 0);
    const shards: CelestialPillarEffect['shards'] = [];
    for (let i = 0; i < 8; i++) {
      const mesh = new THREE.Mesh(shardGeo, shardMat);
      const angle = (i / 8) * Math.PI * 2;
      const radius = 0.75 + Math.random() * 0.55;
      mesh.position.set(Math.cos(angle) * radius, 0.5 + Math.random() * 1.2, Math.sin(angle) * radius);
      mesh.scale.set(0.7, 1.5, 0.7);
      group.add(mesh);
      shards.push({
        mesh,
        velY: 5.5 + Math.random() * 4.5,
        rotSpeed: 4 + Math.random() * 5,
        radius,
        angle,
      });
    }

    this.scene.add(group);
    this.celestialPillars.push({
      group,
      pillar,
      ring,
      ringOuter,
      shards,
      mats: [pillarMat, innerPillarMat, ringMat, ringOuterMat, shardMat],
      life: 1.35,
      maxLife: 1.35,
    });
  }

  /**
   * Spawns a fierce volcanic dragon-breath muzzle blast for PULSE-4 · INFERNO WYRM
   * (strictly NormalBlending with deep crimson, blazing orange & solar gold).
   */
  public spawnInfernoMuzzleFlash(
    muzzlePos: THREE.Vector3,
    dir: THREE.Vector3,
    followTarget?: THREE.Object3D
  ): void {
    const group = new THREE.Group();
    const crimsonMat = new THREE.MeshBasicMaterial({
      color: 0xdc2626,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
    });
    const orangeMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
    });
    const goldMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.98,
      side: THREE.DoubleSide,
    });

    const outerCone = new THREE.Mesh(this.muzzleConeGeo, crimsonMat);
    outerCone.scale.set(1.75, 1.75, 2.25);
    const midCone = new THREE.Mesh(this.muzzleConeGeo, orangeMat);
    midCone.scale.set(1.3, 1.3, 1.78);
    const innerCone = new THREE.Mesh(this.muzzleConeGeo, goldMat);
    innerCone.scale.set(0.76, 0.76, 1.25);
    group.add(outerCone, midCone, innerCone);

    const c1 = new THREE.Mesh(this.muzzleGeo1, goldMat);
    c1.scale.set(1.85, 1.85, 1.2);
    c1.rotation.z = Math.PI / 4;
    const c2 = new THREE.Mesh(this.muzzleGeo2, crimsonMat);
    c2.scale.set(2.35, 1.45, 1.2);
    const c3 = new THREE.Mesh(this.muzzleGeo3, orangeMat);
    c3.scale.set(1.45, 2.35, 1.2);
    group.add(c1, c2, c3);

    const ring = new THREE.Mesh(this.muzzleRingGeo, orangeMat);
    ring.position.z = 0.14;
    ring.scale.setScalar(1.35);
    group.add(ring);

    group.position.copy(muzzlePos);
    group.lookAt(muzzlePos.clone().add(dir));

    this.scene.add(group);
    this.muzzleFlashes.push({
      group,
      ring,
      flameCone: midCone,
      mats: [crimsonMat, orangeMat, goldMat],
      life: 0.165,
      maxLife: 0.165,
      followTarget,
    });

    const sparkMatA = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.98,
    });
    const sparkMatB = new THREE.MeshBasicMaterial({
      color: 0xdc2626,
      transparent: true,
      opacity: 0.96,
    });
    const handleA: SharedMaterialHandle = { material: sparkMatA, refs: 5 };
    const handleB: SharedMaterialHandle = { material: sparkMatB, refs: 5 };
    for (let i = 0; i < 10; i++) {
      const isA = i % 2 === 0;
      const spark = new THREE.Mesh(this.cubeGeo, isA ? sparkMatA : sparkMatB);
      spark.position.copy(muzzlePos);
      const scale = 0.25 + Math.random() * 0.26;
      spark.scale.set(scale * 0.85, scale * 0.85, scale * 3.1);
      const vel = dir
        .clone()
        .multiplyScalar(17 + Math.random() * 14)
        .add(
          new THREE.Vector3(
            (Math.random() - 0.5) * 7.5,
            (Math.random() - 0.5) * 7.5 + 1.0,
            (Math.random() - 0.5) * 7.5
          )
        );
      spark.lookAt(muzzlePos.clone().add(vel));
      this.scene.add(spark);
      this.particles.push({
        mesh: spark,
        velocity: vel,
        life: 0.24 + Math.random() * 0.16,
        maxLife: 0.4,
        initialScale: scale,
        matHandle: isA ? handleA : handleB,
      });
    }
  }

  /**
   * Spawns a molten crimson-orange-gold tracer stream with fiery pulse rings for Inferno Wyrm
   */
  public spawnInfernoTracer(from: THREE.Vector3, to: THREE.Vector3): void {
    const dist = Math.max(0.2, from.distanceTo(to));
    const midPoint = from.clone().add(to).multiplyScalar(0.5);

    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xdc2626,
      transparent: true,
      opacity: 0.88,
    });
    const outerMesh = new THREE.Mesh(this.tracerGeo, outerMat);
    outerMesh.position.copy(midPoint);
    outerMesh.scale.set(2.5, 2.5, dist);
    outerMesh.lookAt(to);
    this.scene.add(outerMesh);
    this.tracers.push({
      mesh: outerMesh,
      startPos: from.clone(),
      endPos: to.clone(),
      color: 0xdc2626,
      life: 0.26,
      maxLife: 0.26,
    });

    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.96,
    });
    const coreMesh = new THREE.Mesh(this.tracerGeo, coreMat);
    coreMesh.position.copy(midPoint);
    coreMesh.scale.set(1.15, 1.15, dist);
    coreMesh.lookAt(to);
    this.scene.add(coreMesh);
    this.tracers.push({
      mesh: coreMesh,
      startPos: from.clone(),
      endPos: to.clone(),
      color: 0xfacc15,
      life: 0.3,
      maxLife: 0.3,
    });

    if (dist > 8) {
      const dir = to.clone().sub(from).normalize();
      const ringGeo = new THREE.TorusGeometry(0.24, 0.032, 6, 12);
      const rPos = from.clone().addScaledVector(dir, dist * 0.42);
      const rMat = new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.94,
      });
      const ring = new THREE.Mesh(ringGeo, rMat);
      ring.position.copy(rPos);
      ring.lookAt(to);
      this.scene.add(ring);
      this.tracers.push({
        mesh: ring,
        startPos: rPos,
        endPos: to.clone(),
        color: 0xf97316,
        life: 0.28,
        maxLife: 0.28,
      });
    }
  }

  /**
   * Spawns a volcanic magma pillar eruption on kill with PULSE-4 · INFERNO WYRM
   */
  public spawnInfernoKillBurst(position: THREE.Vector3): void {
    const group = new THREE.Group();
    group.position.set(position.x, position.y, position.z);

    const pillarMat = new THREE.MeshBasicMaterial({
      color: 0xdc2626,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    });
    const innerPillarMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
    });
    const ringOuterMat = new THREE.MeshBasicMaterial({
      color: 0xb91c1c,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    const shardMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.96,
    });

    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.78, 16, 10, 1, true), pillarMat);
    pillar.position.y = 8;
    const innerPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.36, 17, 8, 1, true), innerPillarMat);
    innerPillar.position.y = 8.5;
    group.add(pillar, innerPillar);

    const ring = new THREE.Mesh(new THREE.RingGeometry(0.65, 1.15, 22), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.2;
    group.add(ring);

    const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.09, 6, 16), ringOuterMat);
    ringOuter.rotation.x = Math.PI / 2;
    ringOuter.position.y = 0.9;
    group.add(ringOuter);

    const shardGeo = new THREE.OctahedronGeometry(0.24, 0);
    const shards: CelestialPillarEffect['shards'] = [];
    for (let i = 0; i < 10; i++) {
      const mesh = new THREE.Mesh(shardGeo, shardMat);
      const angle = (i / 10) * Math.PI * 2;
      const radius = 0.65 + Math.random() * 0.6;
      mesh.position.set(Math.cos(angle) * radius, 0.4 + Math.random() * 1.1, Math.sin(angle) * radius);
      mesh.scale.set(0.85, 1.4, 0.85);
      group.add(mesh);
      shards.push({
        mesh,
        velY: 6.2 + Math.random() * 5.0,
        rotSpeed: 4.5 + Math.random() * 5.5,
        radius,
        angle,
      });
    }

    this.scene.add(group);
    this.celestialPillars.push({
      group,
      pillar,
      ring,
      ringOuter,
      shards,
      mats: [pillarMat, innerPillarMat, ringMat, ringOuterMat, shardMat],
      life: 1.18,
      maxLife: 1.18,
    });
  }

  /**
   * Spawns a crisp toxic-emerald & acid-violet suppressed blast for STINGER · NEON VENOM
   * (strictly NormalBlending for saturated bio-cyber neon contrast).
   */
  public spawnVenomMuzzleFlash(
    muzzlePos: THREE.Vector3,
    dir: THREE.Vector3,
    followTarget?: THREE.Object3D
  ): void {
    const group = new THREE.Group();
    const emeraldMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
    });
    const limeMat = new THREE.MeshBasicMaterial({
      color: 0x84cc16,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
    });
    const violetMat = new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });

    const outerCone = new THREE.Mesh(this.muzzleConeGeo, emeraldMat);
    outerCone.scale.set(1.35, 1.35, 1.95);
    const midCone = new THREE.Mesh(this.muzzleConeGeo, limeMat);
    midCone.scale.set(0.92, 0.92, 1.48);
    const innerCone = new THREE.Mesh(this.muzzleConeGeo, violetMat);
    innerCone.scale.set(0.54, 0.54, 1.05);
    group.add(outerCone, midCone, innerCone);

    const c1 = new THREE.Mesh(this.muzzleGeo1, limeMat);
    c1.scale.set(1.5, 1.5, 1.0);
    c1.rotation.z = Math.PI / 4;
    const c2 = new THREE.Mesh(this.muzzleGeo2, violetMat);
    c2.scale.set(1.9, 0.95, 1.0);
    group.add(c1, c2);

    const ring = new THREE.Mesh(this.muzzleRingGeo, limeMat);
    ring.position.z = 0.14;
    ring.scale.setScalar(1.1);
    group.add(ring);

    group.position.copy(muzzlePos);
    group.lookAt(muzzlePos.clone().add(dir));

    this.scene.add(group);
    this.muzzleFlashes.push({
      group,
      ring,
      flameCone: midCone,
      mats: [emeraldMat, limeMat, violetMat],
      life: 0.14,
      maxLife: 0.14,
      followTarget,
    });

    const sparkMatA = new THREE.MeshBasicMaterial({
      color: 0x84cc16,
      transparent: true,
      opacity: 0.98,
    });
    const sparkMatB = new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: 0.95,
    });
    const handleA: SharedMaterialHandle = { material: sparkMatA, refs: 4 };
    const handleB: SharedMaterialHandle = { material: sparkMatB, refs: 4 };
    for (let i = 0; i < 8; i++) {
      const isA = i % 2 === 0;
      const spark = new THREE.Mesh(this.cubeGeo, isA ? sparkMatA : sparkMatB);
      spark.position.copy(muzzlePos);
      const scale = 0.2 + Math.random() * 0.22;
      spark.scale.set(scale * 0.72, scale * 0.72, scale * 2.8);
      const vel = dir
        .clone()
        .multiplyScalar(18 + Math.random() * 14)
        .add(
          new THREE.Vector3(
            (Math.random() - 0.5) * 6.5,
            (Math.random() - 0.5) * 6.5 + 0.6,
            (Math.random() - 0.5) * 6.5
          )
        );
      spark.lookAt(muzzlePos.clone().add(vel));
      this.scene.add(spark);
      this.particles.push({
        mesh: spark,
        velocity: vel,
        life: 0.22 + Math.random() * 0.14,
        maxLife: 0.36,
        initialScale: scale,
        matHandle: isA ? handleA : handleB,
      });
    }
  }

  /**
   * Spawns a razor-sharp emerald-lime & violet plasma bolt tracer for STINGER · NEON VENOM
   */
  public spawnVenomTracer(from: THREE.Vector3, to: THREE.Vector3): void {
    const dist = Math.max(0.2, from.distanceTo(to));
    const midPoint = from.clone().add(to).multiplyScalar(0.5);

    const outerMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.9,
    });
    const outerMesh = new THREE.Mesh(this.tracerGeo, outerMat);
    outerMesh.position.copy(midPoint);
    outerMesh.scale.set(2.0, 2.0, dist);
    outerMesh.lookAt(to);
    this.scene.add(outerMesh);
    this.tracers.push({
      mesh: outerMesh,
      startPos: from.clone(),
      endPos: to.clone(),
      color: 0x10b981,
      life: 0.22,
      maxLife: 0.22,
    });

    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xa3e635,
      transparent: true,
      opacity: 0.98,
    });
    const coreMesh = new THREE.Mesh(this.tracerGeo, coreMat);
    coreMesh.position.copy(midPoint);
    coreMesh.scale.set(0.95, 0.95, dist);
    coreMesh.lookAt(to);
    this.scene.add(coreMesh);
    this.tracers.push({
      mesh: coreMesh,
      startPos: from.clone(),
      endPos: to.clone(),
      color: 0xa3e635,
      life: 0.26,
      maxLife: 0.26,
    });

    if (dist > 6) {
      const dir = to.clone().sub(from).normalize();
      const ringGeo = new THREE.TorusGeometry(0.18, 0.025, 5, 4);
      const rPos = from.clone().addScaledVector(dir, dist * 0.45);
      const rMat = new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0.94,
      });
      const ring = new THREE.Mesh(ringGeo, rMat);
      ring.position.copy(rPos);
      ring.lookAt(to);
      this.scene.add(ring);
      this.tracers.push({
        mesh: ring,
        startPos: rPos,
        endPos: to.clone(),
        color: 0xa855f7,
        life: 0.24,
        maxLife: 0.24,
      });
    }
  }

  /**
   * Spawns a toxic emerald & violet venom-vortex burst on kill with STINGER · NEON VENOM
   */
  public spawnVenomKillBurst(position: THREE.Vector3): void {
    const group = new THREE.Group();
    group.position.set(position.x, position.y, position.z);

    const pillarMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    });
    const innerPillarMat = new THREE.MeshBasicMaterial({
      color: 0xa3e635,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x84cc16,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
    });
    const ringOuterMat = new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    const shardMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.96,
    });

    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.72, 14, 6, 1, true), pillarMat);
    pillar.position.y = 7;
    const innerPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 15, 6, 1, true), innerPillarMat);
    innerPillar.position.y = 7.5;
    group.add(pillar, innerPillar);

    const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 1.05, 6), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.2;
    group.add(ring);

    const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.08, 5, 4), ringOuterMat);
    ringOuter.rotation.x = Math.PI / 2;
    ringOuter.position.y = 0.85;
    group.add(ringOuter);

    const shardGeo = new THREE.OctahedronGeometry(0.22, 0);
    const shards: CelestialPillarEffect['shards'] = [];
    for (let i = 0; i < 8; i++) {
      const mesh = new THREE.Mesh(shardGeo, shardMat);
      const angle = (i / 8) * Math.PI * 2;
      const radius = 0.6 + Math.random() * 0.55;
      mesh.position.set(Math.cos(angle) * radius, 0.35 + Math.random() * 1.0, Math.sin(angle) * radius);
      mesh.scale.set(0.8, 1.35, 0.8);
      group.add(mesh);
      shards.push({
        mesh,
        velY: 5.5 + Math.random() * 4.5,
        rotSpeed: 5.5 + Math.random() * 5.0,
        radius,
        angle,
      });
    }

    this.scene.add(group);
    this.celestialPillars.push({
      group,
      pillar,
      ring,
      ringOuter,
      shards,
      mats: [pillarMat, innerPillarMat, ringMat, ringOuterMat, shardMat],
      life: 1.08,
      maxLife: 1.08,
    });
  }

  /**
   * Spawns a wide cryogenic diamond-frost muzzle blast for SCATTER-9 · FROSTBORNE LEVIATHAN
   * (strictly NormalBlending for saturated royal sapphire, frost cyan & platinum glow).
   */
  public spawnFrostMuzzleFlash(
    muzzlePos: THREE.Vector3,
    dir: THREE.Vector3,
    followTarget?: THREE.Object3D
  ): void {
    const group = new THREE.Group();
    const sapphireMat = new THREE.MeshBasicMaterial({
      color: 0x0284c7,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
    });
    const frostCyanMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
    });
    const iceWhiteMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
    });

    // Extra-wide scatter frost cone burst
    const outerCone = new THREE.Mesh(this.muzzleConeGeo, sapphireMat);
    outerCone.scale.set(2.35, 2.35, 2.25);
    const midCone = new THREE.Mesh(this.muzzleConeGeo, frostCyanMat);
    midCone.scale.set(1.75, 1.75, 1.8);
    const innerCone = new THREE.Mesh(this.muzzleConeGeo, iceWhiteMat);
    innerCone.scale.set(1.05, 1.05, 1.28);
    group.add(outerCone, midCone, innerCone);

    const c1 = new THREE.Mesh(this.muzzleGeo1, iceWhiteMat);
    c1.scale.set(2.2, 2.2, 1.2);
    c1.rotation.z = Math.PI / 4;
    const c2 = new THREE.Mesh(this.muzzleGeo2, frostCyanMat);
    c2.scale.set(2.75, 1.65, 1.2);
    const c3 = new THREE.Mesh(this.muzzleGeo3, sapphireMat);
    c3.scale.set(1.65, 2.75, 1.2);
    group.add(c1, c2, c3);

    const ring = new THREE.Mesh(this.muzzleRingGeo, frostCyanMat);
    ring.position.z = 0.16;
    ring.scale.setScalar(1.65);
    group.add(ring);

    group.position.copy(muzzlePos);
    group.lookAt(muzzlePos.clone().add(dir));

    this.scene.add(group);
    this.muzzleFlashes.push({
      group,
      ring,
      flameCone: midCone,
      mats: [sapphireMat, frostCyanMat, iceWhiteMat],
      life: 0.19,
      maxLife: 0.19,
      followTarget,
    });

    const shardMatA = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.98,
    });
    const shardMatB = new THREE.MeshBasicMaterial({
      color: 0x818cf8,
      transparent: true,
      opacity: 0.95,
    });
    const handleA: SharedMaterialHandle = { material: shardMatA, refs: 6 };
    const handleB: SharedMaterialHandle = { material: shardMatB, refs: 6 };
    for (let i = 0; i < 12; i++) {
      const isA = i % 2 === 0;
      const spark = new THREE.Mesh(this.cubeGeo, isA ? shardMatA : shardMatB);
      spark.position.copy(muzzlePos);
      const scale = 0.28 + Math.random() * 0.28;
      spark.scale.set(scale * 0.95, scale * 0.95, scale * 3.0);
      const vel = dir
        .clone()
        .multiplyScalar(15 + Math.random() * 14)
        .add(
          new THREE.Vector3(
            (Math.random() - 0.5) * 9.5,
            (Math.random() - 0.5) * 9.5 + 1.0,
            (Math.random() - 0.5) * 9.5
          )
        );
      spark.lookAt(muzzlePos.clone().add(vel));
      this.scene.add(spark);
      this.particles.push({
        mesh: spark,
        velocity: vel,
        life: 0.28 + Math.random() * 0.16,
        maxLife: 0.44,
        initialScale: scale,
        matHandle: isA ? handleA : handleB,
      });
    }
  }

  /**
   * Spawns crystalline ice-shard pellet trails for SCATTER-9 · FROSTBORNE LEVIATHAN
   */
  public spawnFrostTracer(from: THREE.Vector3, to: THREE.Vector3, includeFrostRing: boolean = false): void {
    const dist = Math.max(0.2, from.distanceTo(to));
    const midPoint = from.clone().add(to).multiplyScalar(0.5);

    const outerMat = new THREE.MeshBasicMaterial({
      color: 0x0284c7,
      transparent: true,
      opacity: 0.86,
    });
    const outerMesh = new THREE.Mesh(this.tracerGeo, outerMat);
    outerMesh.position.copy(midPoint);
    outerMesh.scale.set(2.2, 2.2, dist);
    outerMesh.lookAt(to);
    this.scene.add(outerMesh);
    this.tracers.push({
      mesh: outerMesh,
      startPos: from.clone(),
      endPos: to.clone(),
      color: 0x0284c7,
      life: 0.24,
      maxLife: 0.24,
    });

    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.96,
    });
    const coreMesh = new THREE.Mesh(this.tracerGeo, coreMat);
    coreMesh.position.copy(midPoint);
    coreMesh.scale.set(0.95, 0.95, dist);
    coreMesh.lookAt(to);
    this.scene.add(coreMesh);
    this.tracers.push({
      mesh: coreMesh,
      startPos: from.clone(),
      endPos: to.clone(),
      color: 0xbae6fd,
      life: 0.28,
      maxLife: 0.28,
    });

    if (includeFrostRing && dist > 4) {
      const dir = to.clone().sub(from).normalize();
      const ringGeo = new THREE.TorusGeometry(0.32, 0.036, 5, 6);
      const rPos = from.clone().addScaledVector(dir, dist * 0.38);
      const rMat = new THREE.MeshBasicMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.94,
      });
      const ring = new THREE.Mesh(ringGeo, rMat);
      ring.position.copy(rPos);
      ring.lookAt(to);
      this.scene.add(ring);
      this.tracers.push({
        mesh: ring,
        startPos: rPos,
        endPos: to.clone(),
        color: 0x67e8f9,
        life: 0.3,
        maxLife: 0.3,
      });
    }
  }

  /**
   * Spawns a towering Cryo-Shatter Blizzard Nova on kill with SCATTER-9 · FROSTBORNE LEVIATHAN
   */
  public spawnFrostKillBurst(position: THREE.Vector3): void {
    const group = new THREE.Group();
    group.position.set(position.x, position.y, position.z);

    const pillarMat = new THREE.MeshBasicMaterial({
      color: 0x0284c7,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    });
    const innerPillarMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
    });
    const ringOuterMat = new THREE.MeshBasicMaterial({
      color: 0x818cf8,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    const shardMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.96,
    });

    // Jagged glacial crystal ice spire
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.95, 17, 6, 1, true), pillarMat);
    pillar.position.y = 8.5;
    const innerPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.42, 18, 6, 1, true), innerPillarMat);
    innerPillar.position.y = 9.0;
    group.add(pillar, innerPillar);

    const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.35, 6), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.22;
    group.add(ring);

    const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.1, 6, 6), ringOuterMat);
    ringOuter.rotation.x = Math.PI / 2;
    ringOuter.position.y = 1.05;
    group.add(ringOuter);

    const shardGeo = new THREE.OctahedronGeometry(0.28, 0);
    const shards: CelestialPillarEffect['shards'] = [];
    for (let i = 0; i < 12; i++) {
      const mesh = new THREE.Mesh(shardGeo, shardMat);
      const angle = (i / 12) * Math.PI * 2;
      const radius = 0.72 + Math.random() * 0.65;
      mesh.position.set(Math.cos(angle) * radius, 0.45 + Math.random() * 1.2, Math.sin(angle) * radius);
      mesh.scale.set(0.85, 1.65, 0.85);
      group.add(mesh);
      shards.push({
        mesh,
        velY: 6.4 + Math.random() * 5.2,
        rotSpeed: 4.5 + Math.random() * 5.5,
        radius,
        angle,
      });
    }

    this.scene.add(group);
    this.celestialPillars.push({
      group,
      pillar,
      ring,
      ringOuter,
      shards,
      mats: [pillarMat, innerPillarMat, ringMat, ringOuterMat, shardMat],
      life: 1.28,
      maxLife: 1.28,
    });
  }

  /**
   * Spawns a cosmic hyper-violet & supernova-rose muzzle blast for NOVA-X · SINGULARITY ENGINE
   * (strictly NormalBlending so dark void / ultraviolet / rose stay saturated against arena lights).
   */
  public spawnSingularityMuzzleFlash(
    muzzlePos: THREE.Vector3,
    dir: THREE.Vector3,
    followTarget?: THREE.Object3D
  ): void {
    const group = new THREE.Group();
    const violetMat = new THREE.MeshBasicMaterial({
      color: 0x8b5cf6,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
    });
    const roseMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
    });
    const lavenderMat = new THREE.MeshBasicMaterial({
      color: 0xf5d0fe,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
    });

    const outerCone = new THREE.Mesh(this.muzzleConeGeo, violetMat);
    outerCone.scale.set(2.2, 2.2, 2.45);
    const midCone = new THREE.Mesh(this.muzzleConeGeo, roseMat);
    midCone.scale.set(1.55, 1.55, 1.9);
    const innerCone = new THREE.Mesh(this.muzzleConeGeo, lavenderMat);
    innerCone.scale.set(0.95, 0.95, 1.35);
    group.add(outerCone, midCone, innerCone);

    const c1 = new THREE.Mesh(this.muzzleGeo1, lavenderMat);
    c1.scale.set(2.3, 2.3, 1.2);
    c1.rotation.z = Math.PI / 4;
    const c2 = new THREE.Mesh(this.muzzleGeo2, roseMat);
    c2.scale.set(2.8, 1.55, 1.2);
    const c3 = new THREE.Mesh(this.muzzleGeo3, violetMat);
    c3.scale.set(1.55, 2.8, 1.2);
    group.add(c1, c2, c3);

    const ring = new THREE.Mesh(this.muzzleRingGeo, violetMat);
    ring.position.z = 0.16;
    ring.scale.setScalar(1.75);
    group.add(ring);

    group.position.copy(muzzlePos);
    group.lookAt(muzzlePos.clone().add(dir));

    this.scene.add(group);
    this.muzzleFlashes.push({
      group,
      ring,
      flameCone: midCone,
      mats: [violetMat, roseMat, lavenderMat],
      life: 0.22,
      maxLife: 0.22,
      followTarget,
    });

    const sparkMatA = new THREE.MeshBasicMaterial({
      color: 0x8b5cf6,
      transparent: true,
      opacity: 0.98,
    });
    const sparkMatB = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.96,
    });
    const handleA: SharedMaterialHandle = { material: sparkMatA, refs: 7 };
    const handleB: SharedMaterialHandle = { material: sparkMatB, refs: 7 };
    for (let i = 0; i < 14; i++) {
      const isA = i % 2 === 0;
      const spark = new THREE.Mesh(this.cubeGeo, isA ? sparkMatA : sparkMatB);
      spark.position.copy(muzzlePos);
      const scale = 0.3 + Math.random() * 0.28;
      spark.scale.set(scale * 0.9, scale * 0.9, scale * 3.1);
      const vel = dir
        .clone()
        .multiplyScalar(14 + Math.random() * 14)
        .add(
          new THREE.Vector3(
            (Math.random() - 0.5) * 9.0,
            (Math.random() - 0.5) * 9.0 + 1.0,
            (Math.random() - 0.5) * 9.0
          )
        );
      spark.lookAt(muzzlePos.clone().add(vel));
      this.scene.add(spark);
      this.particles.push({
        mesh: spark,
        velocity: vel,
        life: 0.3 + Math.random() * 0.18,
        maxLife: 0.48,
        initialScale: scale,
        matHandle: isA ? handleA : handleB,
      });
    }
  }

  /**
   * Spawns a Black-Hole Implosion -> Supernova Plasma Explosion for NOVA-X · SINGULARITY ENGINE
   */
  public spawnSingularityExplosion(center: THREE.Vector3): void {
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0x8b5cf6,
      transparent: true,
      opacity: 0.9,
    });
    const sphere = new THREE.Mesh(this.explosionGeo, outerMat);
    sphere.position.copy(center);
    sphere.scale.setScalar(0.7);
    this.scene.add(sphere);

    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.96,
    });
    const innerSphere = new THREE.Mesh(this.explosionGeo, innerMat);
    innerSphere.position.copy(center);
    innerSphere.scale.setScalar(0.45);
    this.scene.add(innerSphere);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf5d0fe,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.65, 24), ringMat);
    ring.rotation.x = -Math.PI / 2 + 0.18;
    ring.position.set(center.x, center.y + 0.25, center.z);
    this.scene.add(ring);

    const debris: ImpactParticle[] = [];
    const debrisMat = new THREE.MeshLambertMaterial({ color: 0xf43f5e, flatShading: true });
    for (let i = 0; i < 24; i++) {
      const mesh = new THREE.Mesh(this.cubeGeo, debrisMat);
      mesh.position.copy(center);
      const angle = Math.random() * Math.PI * 2;
      const spd = 6 + Math.random() * 14;
      const vel = new THREE.Vector3(
        Math.cos(angle) * spd,
        7 + Math.random() * 12,
        Math.sin(angle) * spd
      );
      const initS = 0.9 + Math.random() * 0.95;
      mesh.scale.setScalar(initS);
      this.scene.add(mesh);
      debris.push({
        mesh,
        velocity: vel,
        life: 0.85 + Math.random() * 0.4,
        maxLife: 1.25,
        initialScale: initS,
      });
    }

    this.explosions.push({
      sphere,
      innerSphere,
      ring,
      sphereDisposed: false,
      cubes: debris,
      debrisMat,
      extraMats: [innerMat, ringMat],
      life: 0.65,
      maxLife: 0.65,
      maxScale: 7.4,
    });

    // Dark cosmic nebula smoke puffs
    for (let i = 0; i < 5; i++) {
      this.spawnSmokePuff(
        new THREE.Vector3(
          center.x + (Math.random() - 0.5) * 2.0,
          center.y + 0.5 + Math.random() * 1.0,
          center.z + (Math.random() - 0.5) * 2.0
        ),
        1.2 + Math.random() * 0.8
      );
    }
  }

  /**
   * Spawns a towering Cosmic Event-Horizon Kill Pillar on kill with NOVA-X · SINGULARITY ENGINE
   */
  public spawnSingularityKillBurst(position: THREE.Vector3): void {
    const group = new THREE.Group();
    group.position.set(position.x, position.y, position.z);

    const pillarMat = new THREE.MeshBasicMaterial({
      color: 0x0b051e,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
    });
    const innerPillarMat = new THREE.MeshBasicMaterial({
      color: 0x8b5cf6,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
    });
    const ringOuterMat = new THREE.MeshBasicMaterial({
      color: 0xf5d0fe,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
    });
    const shardMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.96,
    });

    // Inverted dark singularity vortex beam with glowing violet outer sheath
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.24, 18, 8, 1, true), pillarMat);
    pillar.position.y = 9;
    const innerPillar = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 0.44, 19, 8, 1, true), innerPillarMat);
    innerPillar.position.y = 9.5;
    group.add(pillar, innerPillar);

    const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.55, 16), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.25;
    group.add(ring);

    const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.11, 6, 16), ringOuterMat);
    ringOuter.rotation.x = Math.PI / 2 + 0.24;
    ringOuter.position.y = 1.2;
    group.add(ringOuter);

    const shardGeo = new THREE.OctahedronGeometry(0.28, 0);
    const shards: CelestialPillarEffect['shards'] = [];
    for (let i = 0; i < 14; i++) {
      const mesh = new THREE.Mesh(shardGeo, shardMat);
      const angle = (i / 14) * Math.PI * 2;
      const radius = 0.8 + Math.random() * 0.65;
      mesh.position.set(Math.cos(angle) * radius, 0.5 + Math.random() * 1.4, Math.sin(angle) * radius);
      mesh.scale.set(0.9, 1.65, 0.9);
      group.add(mesh);
      shards.push({
        mesh,
        velY: 6.8 + Math.random() * 5.2,
        rotSpeed: 5.0 + Math.random() * 6.0,
        radius,
        angle,
      });
    }

    this.scene.add(group);
    this.celestialPillars.push({
      group,
      pillar,
      ring,
      ringOuter,
      shards,
      mats: [pillarMat, innerPillarMat, ringMat, ringOuterMat, shardMat],
      life: 1.38,
      maxLife: 1.38,
    });
  }

  /**
   * Spawns clean bursting solid cubes on impact
   */
  public spawnImpact(position: THREE.Vector3, normal: THREE.Vector3, color: number, count: number = 7): void {
    if (count <= 0) return;
    const mat = new THREE.MeshLambertMaterial({
      color,
      flatShading: true,
    });
    // [Bug #8] Ref-counted material handle so material is disposed when all burst particles finish
    const matHandle: SharedMaterialHandle = { material: mat, refs: count };

    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.cubeGeo, mat);
      mesh.position.copy(position);

      const spread = 4.5;
      const vel = new THREE.Vector3(
        normal.x * 2.5 + (Math.random() - 0.5) * spread,
        normal.y * 2.5 + Math.random() * spread * 0.8 + 1,
        normal.z * 2.5 + (Math.random() - 0.5) * spread
      );

      const s = 0.5 + Math.random() * 0.7;
      mesh.scale.set(s, s, s);

      this.scene.add(mesh);
      this.particles.push({
        mesh,
        velocity: vel,
        life: 0.65 + Math.random() * 0.35,
        maxLife: 1.0,
        initialScale: s,
        matHandle,
      });
    }
  }

  /**
   * Spawns a flying solid-color rocket projectile
   */
  public spawnRocket(
    from: THREE.Vector3,
    direction: THREE.Vector3,
    speed: number,
    shooterId: string,
    shooterColor: string,
    damage: number,
    isLegendarySingularity: boolean = false
  ): void {
    const rocketGroup = new THREE.Group();
    const customGeos: THREE.BufferGeometry[] = [];
    const mats: THREE.Material[] = [];

    if (isLegendarySingularity) {
      const obsidianMat = new THREE.MeshStandardMaterial({
        color: 0x0a071a,
        metalness: 0.86,
        roughness: 0.25,
        flatShading: true,
      });
      const violetMat = new THREE.MeshBasicMaterial({ color: 0x8b5cf6 });
      const roseMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
      const lavenderMat = new THREE.MeshBasicMaterial({ color: 0xf5d0fe });
      mats.push(obsidianMat, violetMat, roseMat, lavenderMat);

      const body = new THREE.Mesh(this.rocketBodyGeo, obsidianMat);
      body.scale.set(1.25, 1.25, 1.25);
      rocketGroup.add(body);

      const nose = new THREE.Mesh(this.rocketNoseGeo, roseMat);
      nose.position.z = 0.36;
      nose.scale.set(1.28, 1.28, 1.28);
      rocketGroup.add(nose);

      const haloGeo = new THREE.TorusGeometry(0.165, 0.024, 6, 12);
      customGeos.push(haloGeo);
      const halo = new THREE.Mesh(haloGeo, lavenderMat);
      halo.position.z = 0.1;
      rocketGroup.add(halo);

      const fin1 = new THREE.Mesh(this.rocketFin1Geo, violetMat);
      fin1.position.z = -0.18;
      fin1.scale.setScalar(1.3);
      const fin2 = new THREE.Mesh(this.rocketFin2Geo, violetMat);
      fin2.position.z = -0.18;
      fin2.scale.setScalar(1.3);
      rocketGroup.add(fin1, fin2);

      // Glowing backblast thruster flame pointing backward (-Z in rocket local lookAt space)
      const tailGeo = new THREE.ConeGeometry(0.12, 0.42, 6);
      tailGeo.rotateX(-Math.PI / 2);
      tailGeo.translate(0, 0, -0.42);
      customGeos.push(tailGeo);
      const tailFlame = new THREE.Mesh(tailGeo, roseMat);
      rocketGroup.add(tailFlame);
    } else {
      const mat = new THREE.MeshLambertMaterial({ color: 0xFF6600, flatShading: true });
      const finMat = new THREE.MeshLambertMaterial({ color: 0xFFD000, flatShading: true });
      mats.push(mat, finMat);

      // Rocket body
      const body = new THREE.Mesh(this.rocketBodyGeo, mat);
      rocketGroup.add(body);

      // Nose cone
      const nose = new THREE.Mesh(this.rocketNoseGeo, finMat);
      nose.position.z = 0.3;
      rocketGroup.add(nose);

      // Fins
      const fin1 = new THREE.Mesh(this.rocketFin1Geo, finMat);
      fin1.position.z = -0.15;
      const fin2 = new THREE.Mesh(this.rocketFin2Geo, finMat);
      fin2.position.z = -0.15;
      rocketGroup.add(fin1, fin2);
    }

    rocketGroup.position.copy(from);
    rocketGroup.lookAt(from.clone().add(direction));

    this.scene.add(rocketGroup);
    this.rockets.push({
      mesh: rocketGroup,
      velocity: direction.clone().multiplyScalar(speed),
      position: from.clone(),
      shooterId,
      shooterColor,
      damage,
      life: 5.0,
      materials: mats,
      geometries: customGeos.length > 0 ? customGeos : undefined,
      isLegendarySingularity,
      trailTimer: 0,
    });
  }

  /**
   * [Bug #8] Helper to remove a rocket and dispose all child mesh materials
   */
  private disposeRocket(rocket: RocketProjectile): void {
    this.scene.remove(rocket.mesh);
    rocket.mesh.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => m.dispose());
        } else if (child.material) {
          child.material.dispose();
        }
      }
    });
    rocket.materials.forEach((m) => m.dispose());
    rocket.geometries?.forEach((g) => g.dispose());
  }

  /**
   * Spawns a solid geometric expanding explosion
   */
  public spawnExplosion(center: THREE.Vector3, color: number = 0xFF6600): void {
    const sphereMat = new THREE.MeshBasicMaterial({
      color,
      wireframe: false,
      transparent: true,
      opacity: 0.9,
    });
    const sphere = new THREE.Mesh(this.explosionGeo, sphereMat);
    sphere.position.copy(center);
    sphere.scale.set(0.5, 0.5, 0.5);
    this.scene.add(sphere);

    // Burst particles
    const debris: ImpactParticle[] = [];
    const debrisMat = new THREE.MeshLambertMaterial({ color: 0xFFCC00, flatShading: true });
    for (let i = 0; i < 18; i++) {
      const mesh = new THREE.Mesh(this.cubeGeo, debrisMat);
      mesh.position.copy(center);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 14,
        Math.random() * 10 + 2,
        (Math.random() - 0.5) * 14
      );
      this.scene.add(mesh);
      debris.push({
        mesh,
        velocity: vel,
        life: 0.8,
        maxLife: 0.8,
        initialScale: 0.8 + Math.random() * 0.6,
      });
    }

    this.explosions.push({
      sphere,
      sphereDisposed: false,
      cubes: debris,
      debrisMat,
      life: 0.45,
      maxLife: 0.45,
      maxScale: 5.5,
    });
  }

  /**
   * Massive fiery vehicle explosion with 3-stage fireball, ground shockwave ring,
   * blazing flying embers, and billowing dark smoke plumes.
   */
  public spawnCarExplosion(center: THREE.Vector3): void {
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xff3300,
      transparent: true,
      opacity: 0.92,
    });
    const sphere = new THREE.Mesh(this.explosionGeo, outerMat);
    sphere.position.set(center.x, center.y + 1.0, center.z);
    sphere.scale.setScalar(0.8);
    this.scene.add(sphere);

    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.98,
    });
    const innerSphere = new THREE.Mesh(this.explosionGeo, innerMat);
    innerSphere.position.set(center.x, center.y + 1.1, center.z);
    innerSphere.scale.setScalar(0.5);
    this.scene.add(innerSphere);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xff9900,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.8, 28), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(center.x, center.y + 0.18, center.z);
    this.scene.add(ring);

    // Flying fiery debris & glowing embers shot upward & outward
    const debris: ImpactParticle[] = [];
    const debrisMat = new THREE.MeshBasicMaterial({ color: 0xff8800 });
    for (let i = 0; i < 28; i++) {
      const mesh = new THREE.Mesh(this.cubeGeo, debrisMat);
      mesh.position.set(center.x, center.y + 0.9, center.z);
      const angle = Math.random() * Math.PI * 2;
      const spd = 6 + Math.random() * 14;
      const vel = new THREE.Vector3(
        Math.cos(angle) * spd,
        9 + Math.random() * 15,
        Math.sin(angle) * spd
      );
      const initS = 1.0 + Math.random() * 1.3;
      mesh.scale.setScalar(initS);
      this.scene.add(mesh);
      debris.push({
        mesh,
        velocity: vel,
        life: 0.9 + Math.random() * 0.55,
        maxLife: 1.45,
        initialScale: initS,
      });
    }

    this.explosions.push({
      sphere,
      innerSphere,
      ring,
      sphereDisposed: false,
      cubes: debris,
      debrisMat: debrisMat as unknown as THREE.MeshLambertMaterial,
      extraMats: [innerMat, ringMat],
      life: 0.85,
      maxLife: 0.85,
      maxScale: 9.2,
    });

    // Billowing dark smoke plumes rising into the sky
    for (let i = 0; i < 10; i++) {
      this.spawnSmokePuff(
        new THREE.Vector3(
          center.x + (Math.random() - 0.5) * 3.0,
          center.y + 1.2 + Math.random() * 1.5,
          center.z + (Math.random() - 0.5) * 3.0
        ),
        1.5 + Math.random() * 1.2
      );
    }
  }

  public spawnSmokePuff(position: THREE.Vector3, scale: number = 1.0): void {
    const mat = new THREE.MeshLambertMaterial({
      color: 0x27272a,
      transparent: true,
      opacity: 0.65,
      flatShading: true,
    });
    const mesh = new THREE.Mesh(this.smokeGeo, mat);
    mesh.position.copy(position);
    mesh.scale.setScalar(scale);
    this.scene.add(mesh);
    this.smokePuffs.push({
      mesh,
      velocity: new THREE.Vector3(
        (Math.random() - 0.5) * 1.8,
        3.2 + Math.random() * 2.5,
        (Math.random() - 0.5) * 1.8
      ),
      life: 1.6 + Math.random() * 0.7,
      maxLife: 2.3,
      initialScale: scale,
    });
  }

  public spawnRisingEmber(position: THREE.Vector3): void {
    const mat = new THREE.MeshBasicMaterial({ color: Math.random() > 0.4 ? 0xff7700 : 0xfef08a });
    const handle: SharedMaterialHandle = { material: mat, refs: 1 };
    const mesh = new THREE.Mesh(this.cubeGeo, mat);
    mesh.position.set(
      position.x + (Math.random() - 0.5) * 1.8,
      position.y,
      position.z + (Math.random() - 0.5) * 2.2
    );
    const s = 0.45 + Math.random() * 0.45;
    mesh.scale.setScalar(s);
    this.scene.add(mesh);
    this.particles.push({
      mesh,
      velocity: new THREE.Vector3(
        (Math.random() - 0.5) * 2.6,
        5.5 + Math.random() * 4.5,
        (Math.random() - 0.5) * 2.6
      ),
      life: 0.65 + Math.random() * 0.4,
      maxLife: 1.05,
      initialScale: s,
      matHandle: handle,
    });
  }

  /**
   * Adds floating damage text indicator
   */
  public addDamageIndicator(damage: number, isHeadshot: boolean, worldPos: THREE.Vector3, camera: THREE.Camera): void {
    // Project 3D point to 2D screen coordinate
    const p = worldPos.clone().project(camera);
    // Convert to percentage
    const x = ((p.x + 1) / 2) * 100;
    const y = ((-p.y + 1) / 2) * 100;

    // Only if within camera view
    if (p.z < 1) {
      this.damageIndicators.push({
        id: Math.random().toString(),
        damage,
        isHeadshot,
        x: x + (Math.random() - 0.5) * 4,
        y: y + (Math.random() - 0.5) * 4,
        color: isHeadshot ? '#EF4444' : '#FACC15',
        opacity: 1,
        life: 1.0,
      });
    }
  }

  /**
   * Per-frame update for all active visual effects
   */
  public update(
    delta: number,
    physics?: PhysicsEngine,
    rocketTargets?: RocketTarget[]
  ): {
    rocketHits: { position: THREE.Vector3; shooterId: string; damage: number; isLegendarySingularity?: boolean }[];
  } {
    const rocketHits: { position: THREE.Vector3; shooterId: string; damage: number; isLegendarySingularity?: boolean }[] = [];

    // 0. Update Muzzle Flashes (smooth flame expansion, fade, and barrel follow)
    const tmpPos = new THREE.Vector3();
    for (let i = this.muzzleFlashes.length - 1; i >= 0; i--) {
      const flash = this.muzzleFlashes[i];
      flash.life -= delta;
      const t = Math.max(0, flash.life / flash.maxLife);

      if (flash.followTarget) {
        flash.followTarget.getWorldPosition(tmpPos);
        flash.group.position.copy(tmpPos);
      }
      if (flash.ring) {
        const ringExpand = 1 + (1 - t) * 2.4;
        flash.ring.scale.set(ringExpand, ringExpand, 1);
      }
      if (flash.flameCone) {
        flash.flameCone.scale.setScalar(0.75 + t * 0.9);
      }
      flash.mats.forEach((m) => {
        (m as THREE.MeshBasicMaterial).opacity = Math.min(1, t * 1.45);
      });

      if (flash.life <= 0) {
        this.scene.remove(flash.group);
        flash.mats.forEach((m) => m.dispose());
        this.muzzleFlashes.splice(i, 1);
      }
    }

    // 1. Update bullet tracers (including expanding rings)
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= delta;
      const progress = Math.max(0, t.life / t.maxLife);
      (t.mesh.material as THREE.MeshBasicMaterial).opacity = progress * 0.9;
      if (t.mesh.geometry instanceof THREE.TorusGeometry) {
        const ringExpand = 1 + (1 - progress) * 2.4;
        t.mesh.scale.set(ringExpand, ringExpand, 1);
      }

      if (t.life <= 0) {
        this.scene.remove(t.mesh);
        if (t.mesh.geometry !== this.tracerGeo) {
          t.mesh.geometry.dispose();
        }
        (t.mesh.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }

    // 2. Update impact debris particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= delta;

      p.velocity.y -= 22 * delta; // Gravity on debris
      p.mesh.position.addScaledVector(p.velocity, delta);

      // Bounce on floor
      if (p.mesh.position.y < 0.1) {
        p.mesh.position.y = 0.1;
        p.velocity.y *= -0.3;
        p.velocity.x *= 0.6;
        p.velocity.z *= 0.6;
      }

      // Rotate and shrink
      p.mesh.rotation.x += 6 * delta;
      p.mesh.rotation.y += 6 * delta;

      const progress = Math.max(0, p.life / p.maxLife);
      const s = p.initialScale * progress;
      p.mesh.scale.set(s, s, s);

      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        // [Bug #8] Dispose impact particle material once all burst particles expire
        if (p.matHandle) {
          p.matHandle.refs--;
          if (p.matHandle.refs <= 0) {
            p.matHandle.material.dispose();
          }
        }
        this.particles.splice(i, 1);
      }
    }

    // 3. [Bug #6] Update rockets with AABB map block and entity collision detection
    const segLine = new THREE.Line3();
    const closestSegPt = new THREE.Vector3();
    const targetBodyPt = new THREE.Vector3();

    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.life -= delta;

      const prevPos = r.mesh.position.clone();
      const nextPos = prevPos.clone().addScaledVector(r.velocity, delta);

      let explosionPos: THREE.Vector3 | null = null;

      // Check map AABB block collision along movement segment
      if (physics) {
        const blockHit = physics.checkSegmentCollision(prevPos, nextPos);
        if (blockHit) {
          explosionPos = blockHit;
        }
      }

      // Check bot/player collision (~0.8 distance), skipping the shooter
      if (rocketTargets && rocketTargets.length > 0) {
        const maxDist = explosionPos ? prevPos.distanceTo(explosionPos) : prevPos.distanceTo(nextPos);
        segLine.set(prevPos, nextPos);

        let bestTargetDistAlong = maxDist;
        for (const target of rocketTargets) {
          if (!target.isAlive || target.id === r.shooterId) continue;

          // Approximate target vertical body segment [pos.y, pos.y + 1.75]
          const midY = THREE.MathUtils.clamp(prevPos.y, target.position.y, target.position.y + 1.75);
          targetBodyPt.set(target.position.x, midY, target.position.z);
          segLine.closestPointToPoint(targetBodyPt, true, closestSegPt);

          const clampedY = THREE.MathUtils.clamp(closestSegPt.y, target.position.y, target.position.y + 1.75);
          targetBodyPt.set(target.position.x, clampedY, target.position.z);

          if (closestSegPt.distanceTo(targetBodyPt) <= 0.8) {
            const distAlong = prevPos.distanceTo(closestSegPt);
            if (distAlong <= bestTargetDistAlong) {
              bestTargetDistAlong = distAlong;
              explosionPos = closestSegPt.clone();
            }
          }
        }
      }

      if (!explosionPos) {
        r.mesh.position.copy(nextPos);
        r.position.copy(nextPos);
        if (r.isLegendarySingularity) {
          r.mesh.rotateZ(delta * 11.5);
          r.trailTimer = (r.trailTimer ?? 0) + delta;
          if (r.trailTimer >= 0.028) {
            r.trailTimer = 0;
            const trailColor = Math.random() > 0.45 ? 0x8b5cf6 : 0xf43f5e;
            const trailMat = new THREE.MeshBasicMaterial({
              color: trailColor,
              transparent: true,
              opacity: 0.92,
            });
            const handle: SharedMaterialHandle = { material: trailMat, refs: 1 };
            const spark = new THREE.Mesh(this.cubeGeo, trailMat);
            spark.position.copy(nextPos).add(
              new THREE.Vector3(
                (Math.random() - 0.5) * 0.16,
                (Math.random() - 0.5) * 0.16,
                (Math.random() - 0.5) * 0.16
              )
            );
            const sc = 0.48 + Math.random() * 0.35;
            spark.scale.setScalar(sc);
            this.scene.add(spark);
            this.particles.push({
              mesh: spark,
              velocity: new THREE.Vector3(
                (Math.random() - 0.5) * 1.4,
                0.6 + Math.random() * 1.2,
                (Math.random() - 0.5) * 1.4
              ),
              life: 0.28 + Math.random() * 0.14,
              maxLife: 0.42,
              initialScale: sc,
              matHandle: handle,
            });
          }
        }
        if (r.mesh.position.y <= 0.2 || r.life <= 0) {
          explosionPos = r.mesh.position.clone();
        }
      }

      if (explosionPos) {
        rocketHits.push({
          position: explosionPos.clone(),
          shooterId: r.shooterId,
          damage: r.damage,
          isLegendarySingularity: r.isLegendarySingularity,
        });
        if (r.isLegendarySingularity) {
          this.spawnSingularityExplosion(explosionPos);
        } else {
          this.spawnExplosion(explosionPos);
        }
        this.disposeRocket(r);
        this.rockets.splice(i, 1);
      }
    }

    // 4. Update explosions
    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const exp = this.explosions[i];
      exp.life -= delta;

      if (exp.life > 0) {
        const progress = 1 - Math.max(0, exp.life / exp.maxLife);
        const maxS = exp.maxScale ?? 5.5;
        const scale = 0.6 + progress * maxS;
        exp.sphere.scale.set(scale, scale, scale);
        (exp.sphere.material as THREE.MeshBasicMaterial).opacity = (1 - progress) * 0.88;

        if (exp.innerSphere) {
          const iScale = 0.4 + progress * (maxS * 0.62);
          exp.innerSphere.scale.set(iScale, iScale, iScale);
          (exp.innerSphere.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - progress * 1.35);
        }
        if (exp.ring) {
          const rScale = 1 + progress * 6.5;
          exp.ring.scale.set(rScale, rScale, 1);
          (exp.ring.material as THREE.MeshBasicMaterial).opacity = (1 - progress) * 0.9;
        }
      } else if (!exp.sphereDisposed) {
        this.scene.remove(exp.sphere);
        (exp.sphere.material as THREE.Material).dispose();
        if (exp.innerSphere) {
          this.scene.remove(exp.innerSphere);
          (exp.innerSphere.material as THREE.Material).dispose();
        }
        if (exp.ring) {
          this.scene.remove(exp.ring);
          exp.ring.geometry.dispose();
          (exp.ring.material as THREE.Material).dispose();
        }
        exp.extraMats?.forEach((m) => m.dispose());
        exp.sphereDisposed = true;
      }

      // Update debris
      for (let j = exp.cubes.length - 1; j >= 0; j--) {
        const c = exp.cubes[j];
        c.life -= delta;
        c.velocity.y -= 20 * delta;
        c.mesh.position.addScaledVector(c.velocity, delta);
        c.mesh.rotation.x += 5 * delta;
        c.mesh.rotation.y += 5 * delta;
        const p = Math.max(0, c.life / c.maxLife);
        c.mesh.scale.setScalar(c.initialScale * p);
        if (c.life <= 0) {
          this.scene.remove(c.mesh);
          exp.cubes.splice(j, 1);
        }
      }

      // [Bug #8] Dispose debris material only after both sphere and all cubes finish
      if (exp.life <= 0 && exp.cubes.length === 0) {
        exp.debrisMat.dispose();
        this.explosions.splice(i, 1);
      }
    }

    // 4a. Update billowing smoke puffs
    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const s = this.smokePuffs[i];
      s.life -= delta;
      s.mesh.position.addScaledVector(s.velocity, delta);
      const progress = 1 - Math.max(0, s.life / s.maxLife);
      const scale = s.initialScale * (1 + progress * 1.9);
      s.mesh.scale.setScalar(scale);
      s.mesh.rotation.y += delta * 1.2;
      (s.mesh.material as THREE.MeshLambertMaterial).opacity = Math.max(0, (1 - progress) * 0.62);
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        (s.mesh.material as THREE.Material).dispose();
        this.smokePuffs.splice(i, 1);
      }
    }

    // 4b. Update Legendary AWP Celestial Kill Pillars
    for (let i = this.celestialPillars.length - 1; i >= 0; i--) {
      const cp = this.celestialPillars[i];
      cp.life -= delta;
      const progress = 1 - Math.max(0, cp.life / cp.maxLife);
      const fade = Math.max(0, cp.life / cp.maxLife);

      cp.pillar.scale.set(1 - progress * 0.65, 1 + progress * 0.4, 1 - progress * 0.65);
      const rScale = 1 + progress * 5.2;
      cp.ring.scale.set(rScale, rScale, 1);
      const oScale = 1 + progress * 3.4;
      cp.ringOuter.scale.set(oScale, oScale, 1);
      cp.ringOuter.position.y = 1.0 + progress * 7.5;

      cp.shards.forEach((s) => {
        s.angle += delta * 2.8;
        s.mesh.position.y += s.velY * delta;
        const spiralR = s.radius * (1 + progress * 1.4);
        s.mesh.position.x = Math.cos(s.angle) * spiralR;
        s.mesh.position.z = Math.sin(s.angle) * spiralR;
        s.mesh.rotation.y += s.rotSpeed * delta;
        s.mesh.rotation.x += s.rotSpeed * 0.6 * delta;
        s.mesh.scale.setScalar(Math.max(0.01, fade));
      });

      cp.mats.forEach((m) => {
        (m as THREE.MeshBasicMaterial).opacity = fade * 0.88;
      });

      if (cp.life <= 0) {
        this.scene.remove(cp.group);
        const disposedGeos = new Set<THREE.BufferGeometry>();
        cp.group.traverse((child) => {
          if (child instanceof THREE.Mesh && !disposedGeos.has(child.geometry)) {
            disposedGeos.add(child.geometry);
            child.geometry.dispose();
          }
        });
        cp.mats.forEach((m) => m.dispose());
        this.celestialPillars.splice(i, 1);
      }
    }

    // 5. Update 2D damage numbers
    for (let i = this.damageIndicators.length - 1; i >= 0; i--) {
      const ind = this.damageIndicators[i];
      ind.life -= delta * 1.5;
      ind.y -= delta * 18; // Float upwards
      ind.opacity = Math.max(0, ind.life);
      if (ind.life <= 0) {
        this.damageIndicators.splice(i, 1);
      }
    }

    return { rocketHits };
  }

  public clear(): void {
    this.muzzleFlashes.forEach((f) => {
      this.scene.remove(f.group);
      f.mats.forEach((m) => m.dispose());
    });
    this.smokePuffs.forEach((s) => {
      this.scene.remove(s.mesh);
      (s.mesh.material as THREE.Material).dispose();
    });
    this.tracers.forEach((t) => {
      this.scene.remove(t.mesh);
      if (t.mesh.geometry !== this.tracerGeo) {
        t.mesh.geometry.dispose();
      }
      (t.mesh.material as THREE.Material).dispose();
    });
    this.celestialPillars.forEach((cp) => {
      this.scene.remove(cp.group);
      const disposedGeos = new Set<THREE.BufferGeometry>();
      cp.group.traverse((child) => {
        if (child instanceof THREE.Mesh && !disposedGeos.has(child.geometry)) {
          disposedGeos.add(child.geometry);
          child.geometry.dispose();
        }
      });
      cp.mats.forEach((m) => m.dispose());
    });
    this.particles.forEach((p) => {
      this.scene.remove(p.mesh);
      // [Bug #8] Dispose impact particle material on clear
      if (p.matHandle) {
        p.matHandle.refs--;
        if (p.matHandle.refs <= 0) {
          p.matHandle.material.dispose();
        }
      }
    });
    this.rockets.forEach((r) => {
      // [Bug #8] Dispose rocket child materials on clear
      this.disposeRocket(r);
    });
    this.explosions.forEach((e) => {
      if (!e.sphereDisposed) {
        this.scene.remove(e.sphere);
        (e.sphere.material as THREE.Material).dispose();
        if (e.innerSphere) {
          this.scene.remove(e.innerSphere);
          (e.innerSphere.material as THREE.Material).dispose();
        }
        if (e.ring) {
          this.scene.remove(e.ring);
          e.ring.geometry.dispose();
          (e.ring.material as THREE.Material).dispose();
        }
        e.extraMats?.forEach((m) => m.dispose());
      }
      e.cubes.forEach((c) => this.scene.remove(c.mesh));
      // [Bug #8] Dispose explosion debris material on clear
      e.debrisMat.dispose();
    });
    this.muzzleFlashes = [];
    this.smokePuffs = [];
    this.tracers = [];
    this.celestialPillars = [];
    this.particles = [];
    this.rockets = [];
    this.explosions = [];
    this.damageIndicators = [];
  }

  /**
   * [Bug #8] Dispose shared geometries and cached muzzle materials when engine is destroyed
   */
  public dispose(): void {
    this.clear();
    this.cubeGeo.dispose();
    this.tracerGeo.dispose();
    this.explosionGeo.dispose();
    this.muzzleGeo1.dispose();
    this.muzzleGeo2.dispose();
    this.muzzleGeo3.dispose();
    this.muzzleConeGeo.dispose();
    this.muzzleRingGeo.dispose();
    this.smokeGeo.dispose();
    this.muzzleMaterials.forEach((m) => m.dispose());
    this.muzzleMaterials.clear();
    this.rocketBodyGeo.dispose();
    this.rocketNoseGeo.dispose();
    this.rocketFin1Geo.dispose();
    this.rocketFin2Geo.dispose();
  }
}
