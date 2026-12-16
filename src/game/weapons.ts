import * as THREE from 'three';
import { WeaponConfig, WeaponType } from '../types/game';

export const WEAPON_CONFIGS: Record<WeaponType, WeaponConfig> = {
  pistol: {
    id: 'pistol',
    name: 'Stinger',
    colorHex: '#FF2A85',
    colorNum: 0xFF2A85,
    damage: 24,
    fireRate: 4.5,
    magSize: 15,
    reloadTime: 1.2,
    spread: 0.012,
    bulletSpeed: 180,
    range: 80,
    pelletCount: 1,
    isAutomatic: false,
    isProjectile: false,
    zoomFov: 62,
    recoilKick: { pitch: 0.05, yaw: 0.01, z: 0.06 },
    description: 'Crisp semi-automatic sidearm with pinpoint accuracy.',
  },
  rifle: {
    id: 'rifle',
    name: 'Pulse-4',
    colorHex: '#00E5FF',
    colorNum: 0x00E5FF,
    damage: 20,
    fireRate: 9.0,
    magSize: 30,
    reloadTime: 1.8,
    spread: 0.024,
    bulletSpeed: 210,
    range: 120,
    pelletCount: 1,
    isAutomatic: true,
    isProjectile: false,
    zoomFov: 55,
    recoilKick: { pitch: 0.04, yaw: 0.015, z: 0.08 },
    description: 'Rapid-fire automatic rifle ideal for versatile midrange combat.',
  },
  shotgun: {
    id: 'shotgun',
    name: 'Scatter-9',
    colorHex: '#FFD000',
    colorNum: 0xFFD000,
    damage: 14, // 8 pellets = 112 max point blank
    fireRate: 1.3,
    magSize: 8,
    reloadTime: 2.2,
    spread: 0.075,
    bulletSpeed: 140,
    range: 45,
    pelletCount: 8,
    isAutomatic: false,
    isProjectile: false,
    zoomFov: 65,
    recoilKick: { pitch: 0.12, yaw: 0.03, z: 0.16 },
    description: 'Heavy multi-pellet spread weapon that shreds at close quarters.',
  },
  sniper: {
    id: 'sniper',
    name: 'Apex Vector',
    colorHex: '#00FF66',
    colorNum: 0x00FF66,
    damage: 95,
    fireRate: 0.9,
    magSize: 5,
    reloadTime: 2.6,
    spread: 0.002,
    bulletSpeed: 300,
    range: 200,
    pelletCount: 1,
    isAutomatic: false,
    isProjectile: false,
    zoomFov: 28, // High zoom
    recoilKick: { pitch: 0.18, yaw: 0.02, z: 0.22 },
    description: 'Long-range high-magnification rifle with devastating critical damage.',
  },
  rocket: {
    id: 'rocket',
    name: 'Nova-X',
    colorHex: '#FF6600',
    colorNum: 0xFF6600,
    damage: 100,
    fireRate: 0.75,
    magSize: 3,
    reloadTime: 2.8,
    spread: 0.01,
    bulletSpeed: 42,
    range: 150,
    pelletCount: 1,
    isAutomatic: false,
    isProjectile: true,
    zoomFov: 60,
    recoilKick: { pitch: 0.16, yaw: 0.04, z: 0.2 },
    description: 'Fires explosive solid-color rockets with wide splash damage.',
  },
};

/**
 * Creates clean geometric weapon models with a single solid color.
 * Absolutely no realistic textures or camouflage.
 */
export function createWeaponModel(type: WeaponType, prismSkin: boolean = false): THREE.Group {
  const group = new THREE.Group();
  const cfg = WEAPON_CONFIGS[type];
  const isPrismRifle = type === 'rifle' && prismSkin;
  const mat = new THREE.MeshLambertMaterial({
    color: isPrismRifle ? 0x9333ea : cfg.colorNum,
    flatShading: true,
  });
  const accentMat = isPrismRifle
    ? new THREE.MeshLambertMaterial({
        color: 0x22d3ee,
        flatShading: true,
      })
    : mat;

  // Muzzle anchor point for flash and projectile spawning
  const muzzleMarker = new THREE.Object3D();

  if (type === 'pistol') {
    // Slide (top)
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.32), mat);
    slide.position.set(0, 0.06, -0.06);
    group.add(slide);

    // Grip (angled handle)
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.18, 0.08), mat);
    grip.position.set(0, -0.06, 0.04);
    grip.rotation.x = 0.25;
    group.add(grip);

    // Barrel tip
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.08), mat);
    barrel.position.set(0, 0.05, -0.24);
    group.add(barrel);

    // Trigger guard
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.1), mat);
    guard.position.set(0, -0.01, -0.03);
    group.add(guard);

    muzzleMarker.position.set(0, 0.05, -0.3);
  } else if (type === 'rifle') {
    // Main receiver
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.44), mat);
    receiver.position.set(0, 0.04, -0.04);
    group.add(receiver);

    // Long barrel
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.4), accentMat);
    barrel.position.set(0, 0.05, -0.42);
    group.add(barrel);

    // Handguard / Shroud
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.25), mat);
    handguard.position.set(0, 0.05, -0.32);
    group.add(handguard);

    // Grip
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.18, 0.08), mat);
    grip.position.set(0, -0.08, 0.08);
    grip.rotation.x = 0.3;
    group.add(grip);

    // Curved/angled box magazine
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.1), accentMat);
    mag.position.set(0, -0.1, -0.1);
    mag.rotation.x = -0.2;
    group.add(mag);

    // Solid stock
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.28), mat);
    stock.position.set(0, 0.02, 0.28);
    group.add(stock);

    // Top optic prism
    const optic = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.18), accentMat);
    optic.position.set(0, 0.12, -0.06);
    group.add(optic);

    muzzleMarker.position.set(0, 0.05, -0.65);
  } else if (type === 'shotgun') {
    // Heavy dual barrel
    const barrel1 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.55, 6), mat);
    barrel1.rotation.x = Math.PI / 2;
    barrel1.position.set(-0.035, 0.04, -0.35);
    group.add(barrel1);

    const barrel2 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.55, 6), mat);
    barrel2.rotation.x = Math.PI / 2;
    barrel2.position.set(0.035, 0.04, -0.35);
    group.add(barrel2);

    // Receiver block
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.36), mat);
    receiver.position.set(0, 0.02, -0.04);
    group.add(receiver);

    // Pump slide block
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.08, 0.22), mat);
    pump.position.set(0, -0.02, -0.32);
    group.add(pump);

    // Stock
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.32), mat);
    stock.position.set(0, -0.02, 0.26);
    group.add(stock);

    muzzleMarker.position.set(0, 0.04, -0.66);
  } else if (type === 'sniper') {
    // Ultra long geometric barrel
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.85, 6), mat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.06, -0.62);
    group.add(barrel);

    // Muzzle brake block
    const brake = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.1), mat);
    brake.position.set(0, 0.06, -1.05);
    group.add(brake);

    // Receiver chassis
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.52), mat);
    chassis.position.set(0, 0.04, -0.08);
    group.add(chassis);

    // Scope cylinder
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.38, 8), mat);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.16, -0.12);
    group.add(scope);

    // Scope mounts
    const mount1 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, 0.04), mat);
    mount1.position.set(0, 0.11, -0.22);
    const mount2 = mount1.clone();
    mount2.position.set(0, 0.11, -0.02);
    group.add(mount1, mount2);

    // Grip & Bullpup Stock
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.18, 0.08), mat);
    grip.position.set(0, -0.08, 0.06);
    grip.rotation.x = 0.28;
    group.add(grip);

    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.36), mat);
    stock.position.set(0, 0.01, 0.32);
    group.add(stock);

    muzzleMarker.position.set(0, 0.06, -1.1);
  } else if (type === 'rocket') {
    // Big launcher tube
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.95, 8), mat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.08, -0.15);
    group.add(tube);

    // Front flare ring
    const flare = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.1, 8), mat);
    flare.rotation.x = Math.PI / 2;
    flare.position.set(0, 0.08, -0.64);
    group.add(flare);

    // Rear exhaust cone
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.12, 8), mat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(0, 0.08, 0.36);
    group.add(exhaust);

    // Shoulder rest & Foregrip
    const rest = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.22), mat);
    rest.position.set(0, -0.06, 0.1);
    group.add(rest);

    const foregrip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.06), mat);
    foregrip.position.set(0, -0.1, -0.25);
    group.add(foregrip);

    // Optic box
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.14), mat);
    sight.position.set(0.12, 0.16, -0.1);
    group.add(sight);

    muzzleMarker.position.set(0, 0.08, -0.7);
  }

  muzzleMarker.name = 'muzzle';
  group.add(muzzleMarker);

  return group;
}
