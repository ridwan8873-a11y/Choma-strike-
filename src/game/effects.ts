import * as THREE from 'three';
import { DamageIndicator } from '../types/game';

export interface BulletTracer {
  mesh: THREE.Mesh;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  color: number;
  life: number;
  maxLife: number;
}

export interface ImpactParticle {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
  initialScale: number;
}

export interface RocketProjectile {
  mesh: THREE.Group;
  velocity: THREE.Vector3;
  position: THREE.Vector3;
  shooterId: string;
  shooterColor: string;
  damage: number;
  life: number;
}

export interface ExplosionVisual {
  sphere: THREE.Mesh;
  cubes: ImpactParticle[];
  life: number;
  maxLife: number;
}

export class VisualEffectsSystem {
  private scene: THREE.Scene;
  private tracers: BulletTracer[] = [];
  private particles: ImpactParticle[] = [];
  private rockets: RocketProjectile[] = [];
  private explosions: ExplosionVisual[] = [];
  public damageIndicators: DamageIndicator[] = [];

  // Shared geometric definitions for high performance
  private cubeGeo: THREE.BoxGeometry;
  private tracerGeo: THREE.CylinderGeometry;
  private explosionGeo: THREE.IcosahedronGeometry;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.cubeGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    this.tracerGeo = new THREE.CylinderGeometry(0.04, 0.04, 1, 6);
    this.tracerGeo.rotateX(Math.PI / 2);
    this.explosionGeo = new THREE.IcosahedronGeometry(1, 1);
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
   * Spawns a flash of geometric polygons at the muzzle
   */
  public spawnMuzzleFlash(muzzlePos: THREE.Vector3, dir: THREE.Vector3, color: number): void {
    const flashGroup = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color });

    // Geometric star / cross diamond flash
    const cross1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.04), mat);
    cross1.rotation.z = Math.PI / 4;
    flashGroup.add(cross1);

    const cross2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.04), mat);
    const cross3 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.04), mat);
    flashGroup.add(cross2, cross3);

    flashGroup.position.copy(muzzlePos);
    flashGroup.lookAt(muzzlePos.clone().add(dir));

    this.scene.add(flashGroup);

    // Fade out and remove fast
    setTimeout(() => {
      this.scene.remove(flashGroup);
      cross1.geometry.dispose();
      cross2.geometry.dispose();
      cross3.geometry.dispose();
      mat.dispose();
    }, 45);
  }

  /**
   * Spawns clean bursting solid cubes on impact
   */
  public spawnImpact(position: THREE.Vector3, normal: THREE.Vector3, color: number, count: number = 7): void {
    const mat = new THREE.MeshLambertMaterial({
      color,
      flatShading: true,
    });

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

    // Rocket body (cylinder)
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.45, 6), mat);
    body.rotation.x = Math.PI / 2;
    rocketGroup.add(body);

    // Nose cone
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.16, 6), finMat);
    nose.rotation.x = -Math.PI / 2;
    nose.position.z = 0.3;
    rocketGroup.add(nose);

    // Fins
    const fin1 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.02, 0.12), finMat);
    fin1.position.z = -0.15;
    const fin2 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.26, 0.12), finMat);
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
    });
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
      cubes: debris,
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
  public update(delta: number): {
    rocketHits: { position: THREE.Vector3; shooterId: string; damage: number }[];
  } {
    const rocketHits: { position: THREE.Vector3; shooterId: string; damage: number }[] = [];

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
        this.particles.splice(i, 1);
      }
    }

    // 3. Update rockets
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.life -= delta;
      r.mesh.position.addScaledVector(r.velocity, delta);

      // Check floor collision or timeout
      if (r.mesh.position.y <= 0.2 || r.life <= 0) {
        rocketHits.push({
          position: r.mesh.position.clone(),
          shooterId: r.shooterId,
          damage: r.damage,
        });
        this.spawnExplosion(r.mesh.position);
        this.scene.remove(r.mesh);
        this.rockets.splice(i, 1);
      }
    }

    // 4. Update explosions
    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const exp = this.explosions[i];
      exp.life -= delta;
      const progress = 1 - Math.max(0, exp.life / exp.maxLife);

      // Expand sphere and fade
      const scale = 0.5 + progress * 5.5;
      exp.sphere.scale.set(scale, scale, scale);
      (exp.sphere.material as THREE.MeshBasicMaterial).opacity = (1 - progress) * 0.85;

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

      if (exp.life <= 0) {
        this.scene.remove(exp.sphere);
        (exp.sphere.material as THREE.Material).dispose();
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
    this.tracers.forEach((t) => {
      this.scene.remove(t.mesh);
      (t.mesh.material as THREE.Material).dispose();
    });
    this.particles.forEach((p) => this.scene.remove(p.mesh));
    this.rockets.forEach((r) => this.scene.remove(r.mesh));
    this.explosions.forEach((e) => {
      this.scene.remove(e.sphere);
      e.cubes.forEach((c) => this.scene.remove(c.mesh));
    });
    this.tracers = [];
    this.particles = [];
    this.rockets = [];
    this.explosions = [];
    this.damageIndicators = [];
  }
}
