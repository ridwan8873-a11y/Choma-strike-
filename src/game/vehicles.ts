import * as THREE from 'three';
import { MapBlock } from '../types/game';

export interface CarPlacement {
  position: [number, number, number];
  rotationY: number;
  color: number;
  name?: string;
}

export interface ExplosiveCar {
  id: string;
  name: string;
  position: THREE.Vector3;
  rotationY: number;
  color: number;
  group: THREE.Group;
  hitMeshes: THREE.Mesh[];
  intactParts: THREE.Object3D[];
  wreckParts: THREE.Object3D[];
  flames: THREE.Mesh[];
  hoodFlames: THREE.Mesh[];
  health: number;
  maxHealth: number;
  isDestroyed: boolean;
  respawnTimer: number;
  smokeTimer: number;
  fireTimer: number;
  lastAttackerId: 'player' | string | null;
}

export const CAR_PLACEMENTS_BY_MAP: Record<string, CarPlacement[]> = {
  coastal: [
    { position: [-14, 0, 64], rotationY: Math.PI / 2, color: 0xef4444, name: 'Highway Sedan Red' },
    { position: [14, 0, 64], rotationY: -Math.PI / 2, color: 0x2563eb, name: 'Highway Coupe Blue' },
    { position: [-6, 0, 29], rotationY: 0.25, color: 0xfacc15, name: 'Beach Buggy Yellow' },
    { position: [28, 0, 21], rotationY: -0.35, color: 0x10b981, name: 'Boardwalk SUV Green' },
  ],
  prism: [
    { position: [-14, 0, -24], rotationY: 0.4, color: 0xef4444, name: 'Courtyard Car NW' },
    { position: [14, 0, -24], rotationY: -0.4, color: 0x3b82f6, name: 'Courtyard Car NE' },
    { position: [-14, 0, 24], rotationY: 2.7, color: 0xfacc15, name: 'Courtyard Car SW' },
    { position: [14, 0, 24], rotationY: -2.7, color: 0xf97316, name: 'Courtyard Car SE' },
  ],
  vertigo: [
    { position: [-14, 0, 12], rotationY: 0.5, color: 0xef4444, name: 'Skyline Car W' },
    { position: [14, 0, -12], rotationY: -2.6, color: 0x06b6d4, name: 'Skyline Car E' },
  ],
  arena: [
    { position: [0, 0, -13], rotationY: Math.PI / 2, color: 0xef4444, name: 'Arena Car North' },
    { position: [0, 0, 13], rotationY: -Math.PI / 2, color: 0xfacc15, name: 'Arena Car South' },
    { position: [-13, 0, 0], rotationY: 0, color: 0x3b82f6, name: 'Arena Car West' },
    { position: [13, 0, 0], rotationY: Math.PI, color: 0xf97316, name: 'Arena Car East' },
  ],
};

function createCarVisual(colorHex: number): {
  group: THREE.Group;
  hitMeshes: THREE.Mesh[];
  intactParts: THREE.Object3D[];
  wreckParts: THREE.Object3D[];
  flames: THREE.Mesh[];
  hoodFlames: THREE.Mesh[];
} {
  const group = new THREE.Group();
  const hitMeshes: THREE.Mesh[] = [];
  const intactParts: THREE.Object3D[] = [];
  const wreckParts: THREE.Object3D[] = [];
  const flames: THREE.Mesh[] = [];
  const hoodFlames: THREE.Mesh[] = [];

  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    metalness: 0.45,
    roughness: 0.32,
  });
  const charredMat = new THREE.MeshLambertMaterial({
    color: 0x18181b,
    flatShading: true,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.75,
    roughness: 0.15,
  });
  const bumperMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.55,
    roughness: 0.45,
  });
  const tireMat = new THREE.MeshLambertMaterial({
    color: 0x09090b,
    flatShading: true,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.85,
    roughness: 0.2,
  });
  const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  const taillightMat = new THREE.MeshBasicMaterial({ color: 0xff2233 });

  // --- Intact Car Assembly ---
  const intactGroup = new THREE.Group();
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.68, 4.4), bodyMat);
  chassis.position.set(0, 0.72, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  intactGroup.add(chassis);
  hitMeshes.push(chassis);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.66, 2.25), bodyMat);
  cabin.position.set(0, 1.38, -0.2);
  cabin.castShadow = true;
  intactGroup.add(cabin);
  hitMeshes.push(cabin);

  // Tinted windshield & side windows
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.52, 0.08), glassMat);
  windshield.position.set(0, 1.36, 0.92);
  const rearGlass = windshield.clone();
  rearGlass.position.z = -1.32;
  const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.42, 1.85), glassMat);
  sideGlass.position.set(0, 1.38, -0.2);
  intactGroup.add(windshield, rearGlass, sideGlass);

  // Bumpers
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.28, 0.24), bumperMat);
  frontBumper.position.set(0, 0.48, 2.24);
  const rearBumper = frontBumper.clone();
  rearBumper.position.z = -2.24;
  intactGroup.add(frontBumper, rearBumper);

  // Sport rear spoiler
  const spoilerWing = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.09, 0.36), bumperMat);
  spoilerWing.position.set(0, 1.24, -2.02);
  const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.24, 0.14), bumperMat);
  pillarL.position.set(-0.68, 1.12, -2.02);
  const pillarR = pillarL.clone();
  pillarR.position.x = 0.68;
  intactGroup.add(spoilerWing, pillarL, pillarR);

  // Headlights & Taillights
  const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.08), headlightMat);
  hlL.position.set(-0.7, 0.82, 2.21);
  const hlR = hlL.clone();
  hlR.position.x = 0.7;
  const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.08), taillightMat);
  tlL.position.set(-0.68, 0.82, -2.21);
  const tlR = tlL.clone();
  tlR.position.x = 0.68;
  intactGroup.add(hlL, hlR, tlL, tlR);

  group.add(intactGroup);
  intactParts.push(intactGroup);

  // Wheels (kept visible on both intact & wreck for grounding)
  const wheelCoords: [number, number][] = [
    [-1.08, 1.32],
    [1.08, 1.32],
    [-1.08, -1.32],
    [1.08, -1.32],
  ];
  const tireGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 10);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.35, 8);
  rimGeo.rotateZ(Math.PI / 2);
  wheelCoords.forEach(([wx, wz]) => {
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.position.set(wx, 0.42, wz);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.set(wx, 0.42, wz);
    group.add(tire, rim);
  });

  // --- Low-HP Warning Hood Flames ---
  const flameOuterMat = new THREE.MeshBasicMaterial({
    color: 0xff6600,
    transparent: true,
    opacity: 0.9,
  });
  const flameInnerMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.95,
  });
  for (let i = 0; i < 3; i++) {
    const hFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.24 - i * 0.04, 0.72 + (i % 2) * 0.25, 6),
      i === 1 ? flameInnerMat : flameOuterMat
    );
    hFlame.position.set((i - 1) * 0.32, 1.35, 1.35 + (i % 2) * 0.2);
    hFlame.visible = false;
    group.add(hFlame);
    hoodFlames.push(hFlame);
  }

  // --- Destroyed Charred Wreck + Live Fire Tongues ---
  const wreckGroup = new THREE.Group();
  const wChassis = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.56, 4.35), charredMat);
  wChassis.position.set(0, 0.62, 0);
  wChassis.rotation.z = 0.05;
  const wCabin = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.52, 2.1), charredMat);
  wCabin.position.set(0, 1.12, -0.2);
  wCabin.rotation.z = -0.06;
  wCabin.rotation.x = 0.04;
  wreckGroup.add(wChassis, wCabin);
  wreckGroup.visible = false;
  group.add(wreckGroup);
  wreckParts.push(wreckGroup);

  const wreckFlameCoords: [number, number, number, number][] = [
    [0, 1.55, 1.1, 1.15],
    [-0.45, 1.45, 0.6, 0.9],
    [0.5, 1.45, 0.2, 0.95],
    [0, 1.75, -0.3, 1.3],
    [0.2, 1.35, -1.2, 0.85],
  ];
  wreckFlameCoords.forEach(([fx, fy, fz, sc], i) => {
    const f = new THREE.Mesh(
      new THREE.ConeGeometry(0.42 * sc, 1.35 * sc, 6),
      i % 2 === 0 ? flameOuterMat : flameInnerMat
    );
    f.position.set(fx, fy, fz);
    f.visible = false;
    group.add(f);
    flames.push(f);
  });

  return { group, hitMeshes, intactParts, wreckParts, flames, hoodFlames };
}

export class ExplosiveVehicleManager {
  private scene: THREE.Scene;
  private cars: ExplosiveCar[] = [];
  private elapsed: number = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  public spawnCarsForMap(mapId: string): void {
    this.clear();
    const placements = CAR_PLACEMENTS_BY_MAP[mapId] || [];

    placements.forEach((p, idx) => {
      const id = `car_${mapId}_${idx}`;
      const vis = createCarVisual(p.color);
      vis.group.position.set(p.position[0], p.position[1], p.position[2]);
      vis.group.rotation.y = p.rotationY;

      vis.hitMeshes.forEach((m) => {
        m.userData = { ...m.userData, vehicleId: id };
      });

      this.scene.add(vis.group);
      this.cars.push({
        id,
        name: p.name || `Car ${idx + 1}`,
        position: new THREE.Vector3(p.position[0], p.position[1], p.position[2]),
        rotationY: p.rotationY,
        color: p.color,
        group: vis.group,
        hitMeshes: vis.hitMeshes,
        intactParts: vis.intactParts,
        wreckParts: vis.wreckParts,
        flames: vis.flames,
        hoodFlames: vis.hoodFlames,
        health: 80,
        maxHealth: 80,
        isDestroyed: false,
        respawnTimer: 0,
        smokeTimer: 0,
        fireTimer: 0,
        lastAttackerId: null,
      });
    });
  }

  public getCars(): ExplosiveCar[] {
    return this.cars;
  }

  public getHitMeshes(): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    for (const car of this.cars) {
      if (!car.isDestroyed) out.push(...car.hitMeshes);
    }
    return out;
  }

  /**
   * Returns approximate AABB blocks so players/bots collide with cars and can climb on them.
   */
  public getColliderBlocks(): MapBlock[] {
    return this.cars.map((car) => {
      const cos = Math.abs(Math.cos(car.rotationY));
      const sin = Math.abs(Math.sin(car.rotationY));
      const sizeX = 2.2 * cos + 4.4 * sin;
      const sizeZ = 2.2 * sin + 4.4 * cos;
      return {
        position: [car.position.x, car.position.y + 0.85, car.position.z],
        size: [sizeX, 1.7, sizeZ],
        color: car.color,
        name: car.name,
      };
    });
  }

  public damageCar(
    carId: string,
    damage: number,
    attackerId: 'player' | string
  ): ExplosiveCar | null {
    const car = this.cars.find((c) => c.id === carId);
    if (!car || car.isDestroyed || damage <= 0) return null;

    car.health -= damage;
    car.lastAttackerId = attackerId;

    if (car.health <= 0) {
      car.health = 0;
      car.isDestroyed = true;
      car.respawnTimer = 18.0;
      car.intactParts.forEach((o) => (o.visible = false));
      car.hoodFlames.forEach((f) => (f.visible = false));
      car.wreckParts.forEach((o) => (o.visible = true));
      car.flames.forEach((f) => (f.visible = true));
      return car;
    }

    // Show warning flames when damaged below 60%
    if (car.health < car.maxHealth * 0.6) {
      car.hoodFlames.forEach((f) => (f.visible = true));
    }

    return null;
  }

  public damageCarsInRadius(
    center: THREE.Vector3,
    radius: number,
    maxDamage: number,
    attackerId: 'player' | string
  ): ExplosiveCar[] {
    const exploded: ExplosiveCar[] = [];
    for (const car of this.cars) {
      if (car.isDestroyed) continue;
      const carCenter = new THREE.Vector3(car.position.x, car.position.y + 0.9, car.position.z);
      const dist = center.distanceTo(carCenter);
      if (dist <= radius) {
        const dmg = Math.round(maxDamage * (1 - dist / (radius + 1)));
        const res = this.damageCar(car.id, dmg, attackerId);
        if (res) exploded.push(res);
      }
    }
    return exploded;
  }

  public update(
    delta: number,
    onEmitSmoke: (pos: THREE.Vector3) => void,
    onEmitEmber: (pos: THREE.Vector3) => void
  ): void {
    this.elapsed += delta;

    for (const car of this.cars) {
      if (car.isDestroyed) {
        car.respawnTimer -= delta;

        // Flicker burning wreck flames dynamically
        car.flames.forEach((f, idx) => {
          const flick = 0.8 + Math.sin(this.elapsed * 16 + idx * 1.9) * 0.35;
          f.scale.set(0.95 + Math.sin(this.elapsed * 11 + idx) * 0.12, flick, 0.95);
          f.rotation.y += delta * (idx % 2 === 0 ? 3.5 : -3.5);
        });

        car.smokeTimer -= delta;
        if (car.smokeTimer <= 0) {
          car.smokeTimer = 0.22;
          onEmitSmoke(new THREE.Vector3(car.position.x, car.position.y + 2.0, car.position.z));
        }
        car.fireTimer -= delta;
        if (car.fireTimer <= 0) {
          car.fireTimer = 0.16;
          onEmitEmber(new THREE.Vector3(car.position.x, car.position.y + 1.5, car.position.z));
        }

        if (car.respawnTimer <= 0) {
          car.isDestroyed = false;
          car.health = car.maxHealth;
          car.lastAttackerId = null;
          car.intactParts.forEach((o) => (o.visible = true));
          car.wreckParts.forEach((o) => (o.visible = false));
          car.flames.forEach((f) => (f.visible = false));
          car.hoodFlames.forEach((f) => (f.visible = false));
        }
      } else if (car.health < car.maxHealth * 0.6) {
        // Damaged burning hood animation
        car.hoodFlames.forEach((f, idx) => {
          const flick = 0.75 + Math.sin(this.elapsed * 18 + idx * 2.1) * 0.35;
          f.scale.set(1, flick, 1);
        });
        car.smokeTimer -= delta;
        if (car.smokeTimer <= 0) {
          car.smokeTimer = 0.32;
          const forward = new THREE.Vector3(Math.sin(car.rotationY), 0, Math.cos(car.rotationY));
          onEmitSmoke(
            car.position
              .clone()
              .addScaledVector(forward, 1.3)
              .add(new THREE.Vector3(0, 1.45, 0))
          );
        }
      }
    }
  }

  public clear(): void {
    for (const car of this.cars) {
      this.scene.remove(car.group);
      const disposedGeos = new Set<THREE.BufferGeometry>();
      const disposedMats = new Set<THREE.Material>();
      car.group.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          if (!disposedGeos.has(child.geometry)) {
            disposedGeos.add(child.geometry);
            child.geometry.dispose();
          }
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((m) => {
            if (m && !disposedMats.has(m)) {
              disposedMats.add(m);
              m.dispose();
            }
          });
        }
      });
    }
    this.cars = [];
  }
}
