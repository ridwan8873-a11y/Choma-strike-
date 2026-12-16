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
}

export interface ExplosionVisual {
  sphere: THREE.Mesh;
  sphereDisposed: boolean;
  cubes: ImpactParticle[];
  debrisMat: THREE.MeshLambertMaterial;
  life: number;
  maxLife: number;
}

export interface MuzzleFlashInstance {
  group: THREE.Group;
  life: number;
}

export interface RocketTarget {
  id: string;
  position: THREE.Vector3;
  isAlive: boolean;
}

export class VisualEffectsSystem {
  private scene: THREE.Scene;
  private tracers: BulletTracer[] = [];
  private particles: ImpactParticle[] = [];
  private rockets: RocketProjectile[] = [];
  private explosions: ExplosionVisual[] = [];
  private muzzleFlashes: MuzzleFlashInstance[] = [];
  public damageIndicators: DamageIndicator[] = [];

  // Shared geometric definitions for high performance
  private cubeGeo: THREE.BoxGeometry;
  private tracerGeo: THREE.CylinderGeometry;
  private explosionGeo: THREE.IcosahedronGeometry;

  // [Bug #8] Geometri & material muzzle flash dibuat sekali di constructor lalu dipakai ulang
  private muzzleGeo1: THREE.BoxGeometry;
  private muzzleGeo2: THREE.BoxGeometry;
  private muzzleGeo3: THREE.BoxGeometry;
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

    // [Bug #8] Pre-create muzzle flash geometries and weapon color materials
    this.muzzleGeo1 = new THREE.BoxGeometry(0.16, 0.16, 0.04);
    this.muzzleGeo2 = new THREE.BoxGeometry(0.22, 0.04, 0.04);
    this.muzzleGeo3 = new THREE.BoxGeometry(0.04, 0.22, 0.04);
    this.muzzleMaterials = new Map<number, THREE.MeshBasicMaterial>();
    Object.values(WEAPON_CONFIGS).forEach((cfg) => {
      if (!this.muzzleMaterials.has(cfg.colorNum)) {
        this.muzzleMaterials.set(cfg.colorNum, new THREE.MeshBasicMaterial({ color: cfg.colorNum }));
      }
    });
    if (!this.muzzleMaterials.has(0xffffff)) {
      this.muzzleMaterials.set(0xffffff, new THREE.MeshBasicMaterial({ color: 0xffffff }));
    }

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
   * [Bug #8] Spawns a muzzle flash using pre-created geometries and cached materials
   */
  public spawnMuzzleFlash(muzzlePos: THREE.Vector3, dir: THREE.Vector3, color: number): void {
    let mat = this.muzzleMaterials.get(color);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color });
      this.muzzleMaterials.set(color, mat);
    }

    const flashGroup = new THREE.Group();

    const cross1 = new THREE.Mesh(this.muzzleGeo1, mat);
    cross1.rotation.z = Math.PI / 4;
    const cross2 = new THREE.Mesh(this.muzzleGeo2, mat);
    const cross3 = new THREE.Mesh(this.muzzleGeo3, mat);
    flashGroup.add(cross1, cross2, cross3);

    flashGroup.position.copy(muzzlePos);
    flashGroup.lookAt(muzzlePos.clone().add(dir));

    this.scene.add(flashGroup);
    this.muzzleFlashes.push({
      group: flashGroup,
      life: 0.045,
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
    damage: number
  ): void {
    const rocketGroup = new THREE.Group();
    const mat = new THREE.MeshLambertMaterial({ color: 0xFF6600, flatShading: true });
    const finMat = new THREE.MeshLambertMaterial({ color: 0xFFD000, flatShading: true });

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
      materials: [mat, finMat],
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
    rocketHits: { position: THREE.Vector3; shooterId: string; damage: number }[];
  } {
    const rocketHits: { position: THREE.Vector3; shooterId: string; damage: number }[] = [];

    // 0. Update Muzzle Flashes (replaces setTimeout so pause/clear handles them cleanly)
    for (let i = this.muzzleFlashes.length - 1; i >= 0; i--) {
      const flash = this.muzzleFlashes[i];
      flash.life -= delta;
      if (flash.life <= 0) {
        this.scene.remove(flash.group);
        this.muzzleFlashes.splice(i, 1);
      }
    }

    // 1. Update bullet tracers
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= delta;
      const progress = Math.max(0, t.life / t.maxLife);
      (t.mesh.material as THREE.MeshBasicMaterial).opacity = progress * 0.9;

      if (t.life <= 0) {
        this.scene.remove(t.mesh);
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
        if (r.mesh.position.y <= 0.2 || r.life <= 0) {
          explosionPos = r.mesh.position.clone();
        }
      }

      if (explosionPos) {
        rocketHits.push({
          position: explosionPos.clone(),
          shooterId: r.shooterId,
          damage: r.damage,
        });
        this.spawnExplosion(explosionPos);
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
        // Expand sphere and fade
        const scale = 0.5 + progress * 5.5;
        exp.sphere.scale.set(scale, scale, scale);
        (exp.sphere.material as THREE.MeshBasicMaterial).opacity = (1 - progress) * 0.85;
      } else if (!exp.sphereDisposed) {
        this.scene.remove(exp.sphere);
        (exp.sphere.material as THREE.Material).dispose();
        exp.sphereDisposed = true;
      }

      // Update debris
      for (let j = exp.cubes.length - 1; j >= 0; j--) {
        const c = exp.cubes[j];
        c.life -= delta;
        c.velocity.y -= 20 * delta;
        c.mesh.position.addScaledVector(c.velocity, delta);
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
    });
    this.tracers.forEach((t) => {
      this.scene.remove(t.mesh);
      (t.mesh.material as THREE.Material).dispose();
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
      }
      e.cubes.forEach((c) => this.scene.remove(c.mesh));
      // [Bug #8] Dispose explosion debris material on clear
      e.debrisMat.dispose();
    });
    this.muzzleFlashes = [];
    this.tracers = [];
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
    this.muzzleMaterials.forEach((m) => m.dispose());
    this.muzzleMaterials.clear();
    this.rocketBodyGeo.dispose();
    this.rocketNoseGeo.dispose();
    this.rocketFin1Geo.dispose();
    this.rocketFin2Geo.dispose();
  }
}
