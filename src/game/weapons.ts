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

export interface LegendaryAwpRig {
  upperRail: THREE.Group;
  lowerRail: THREE.Group;
  plasmaCoreRod: THREE.Mesh;
  coreCrystal: THREE.Mesh;
  coreCage: THREE.Group;
  haloRings: THREE.Mesh[];
  leftWings: THREE.Group[];
  rightWings: THREE.Group[];
  scopeHoloRing: THREE.Mesh;
  scopeLens: THREE.Mesh;
  crownFins: THREE.Group[];
  magCrystal: THREE.Mesh;
  boltHandle: THREE.Group;
  energyMats: THREE.MeshBasicMaterial[];
  additiveEnergyMats: THREE.MeshBasicMaterial[];
  flameOuterMat: THREE.MeshBasicMaterial;
  flameInnerMat: THREE.MeshBasicMaterial;
  goldEmissiveMat: THREE.MeshStandardMaterial;
  coreAuraSphere: THREE.Mesh;
  muzzleGlowDisc: THREE.Mesh;
  muzzleFireJet: THREE.Group;
  railFlames: THREE.Mesh[];
  sideAuraPlumes: THREE.Mesh[];
  orbitEmbers: { mesh: THREE.Mesh; phase: number; zPos: number; radius: number; speed: number }[];
  lightningArcs: THREE.Mesh[];
  currentTransform: number;
  currentGlow: number;
  colorPhase: number;
}

const _awpColorA = new THREE.Color(0x00f5ff); // Astral Cyan
const _awpColorB = new THREE.Color(0xfbbf24); // Sovereign Gold
const _awpColorC = new THREE.Color(0xe879f9); // Celestial Magenta
const _awpTempColor = new THREE.Color();

/**
 * Animates the transforming Celestial Sovereign Legendary AWP every frame.
 * - overdrive: 0 (idle regal breathe) -> 1 (full firing/reload/ADS transformation)
 * - reloadProgress: 0..1 when reloading (causes dramatic disassembly/reassembly)
 */
export function updateLegendaryAwpAnimation(
  weaponGroup: THREE.Group | undefined,
  elapsed: number,
  delta: number,
  overdrive: number = 0,
  reloadProgress: number = 0,
  isReloading: boolean = false
): void {
  if (!weaponGroup) return;
  const rig = weaponGroup.userData.legendaryRig as LegendaryAwpRig | undefined;
  if (!rig) return;

  const reloadFlare = isReloading ? Math.sin(Math.min(1, Math.max(0, reloadProgress)) * Math.PI) : 0;
  const targetTransform = THREE.MathUtils.clamp(Math.max(overdrive, reloadFlare), 0, 1);

  rig.currentTransform = THREE.MathUtils.damp(rig.currentTransform, targetTransform, 10, delta);
  rig.currentGlow = THREE.MathUtils.damp(rig.currentGlow, 0.55 + targetTransform * 1.4, 8, delta);
  rig.colorPhase += delta * (0.55 + rig.currentTransform * 2.2);

  const t = rig.currentTransform;
  const breath = Math.sin(elapsed * 2.2) * 0.5 + 0.5;

  // Smooth prism energy color cycle: Cyan -> Gold -> Magenta -> Cyan
  const cycle = rig.colorPhase % 3;
  if (cycle < 1) {
    _awpTempColor.lerpColors(_awpColorA, _awpColorB, cycle);
  } else if (cycle < 2) {
    _awpTempColor.lerpColors(_awpColorB, _awpColorC, cycle - 1);
  } else {
    _awpTempColor.lerpColors(_awpColorC, _awpColorA, cycle - 2);
  }
  // Flash toward brilliant solar gold on overdrive surge
  if (t > 0.25) {
    _awpTempColor.lerp(_awpColorB, (t - 0.25) * 0.65);
  }
  rig.energyMats.forEach((m) => m.color.copy(_awpTempColor));
  rig.additiveEnergyMats.forEach((m, idx) => {
    m.color.copy(_awpTempColor);
    if (idx === 0) m.opacity = 0.78 + t * 0.2;
    else m.opacity = 0.28 + t * 0.26;
  });
  rig.goldEmissiveMat.emissiveIntensity = 0.35 + t * 0.45 + breath * 0.1;

  // Flicker plasma fire colors between deep fiery orange-red and vivid amber-gold
  rig.flameOuterMat.color.lerpColors(_awpColorB, _awpTempColor, 0.22 + Math.sin(elapsed * 14) * 0.14);
  rig.flameOuterMat.opacity = 0.82 + t * 0.16;
  rig.flameInnerMat.opacity = 0.9 + t * 0.1;

  // 1. Split railgun barrel visibly slides open vertically + slightly forward on overdrive/reload
  const railSplit = 0.012 * breath + t * 0.056 + reloadFlare * 0.032;
  rig.upperRail.position.y = 0.088 + railSplit;
  rig.lowerRail.position.y = 0.028 - railSplit * 0.88;
  rig.upperRail.position.z = -0.62 - t * 0.045;
  rig.lowerRail.position.z = -0.60 - t * 0.032;

  // Exposed plasma core rod pulses thicker as rails open
  const rodScale = 1.12 + t * 1.25 + breath * 0.3;
  rig.plasmaCoreRod.scale.set(rodScale, rodScale, 1 + t * 0.12);

  // 2. Central octahedron reactor core spins & levitates upward during reload/overdrive
  rig.coreCrystal.rotation.y += delta * (2.6 + t * 13.0);
  rig.coreCrystal.rotation.x += delta * (1.6 + t * 7.5);
  rig.coreCrystal.position.y = 0.055 + breath * 0.008 + reloadFlare * 0.075;
  const coreScale = 1.08 + t * 0.52 + breath * 0.14;
  rig.coreCrystal.scale.setScalar(coreScale);

  // Volumetric aura sphere around reactor
  const auraS = 1.0 + t * 0.95 + Math.sin(elapsed * 6.5) * 0.16;
  rig.coreAuraSphere.scale.setScalar(auraS);
  rig.coreAuraSphere.position.y = rig.coreCrystal.position.y;

  rig.coreCage.rotation.z += delta * (1.6 + t * 7.5);
  rig.coreCage.rotation.y = Math.sin(elapsed * 1.8) * 0.25;

  // 3. Barrel stabilizer halo rings counter-rotate and expand radially
  rig.haloRings.forEach((ring, i) => {
    const dir = i % 2 === 0 ? 1 : -1;
    ring.rotation.z += delta * dir * (2.2 + i * 0.7 + t * 10.5);
    ring.rotation.x = Math.sin(elapsed * 2.6 + i) * (0.08 + t * 0.22);
    const s = 1.08 + t * (0.42 + i * 0.09) + Math.sin(elapsed * 4.2 + i * 1.4) * 0.08;
    ring.scale.set(s, s, 1);
  });

  // 4. Floating side celestial wings flare outward & sweep back like an awakened phoenix
  rig.leftWings.forEach((wing, i) => {
    const flare = 0.018 * breath + t * (0.078 + i * 0.025);
    wing.position.x = -(0.078 + i * 0.015 + flare);
    wing.position.y = 0.052 + i * 0.028 + Math.sin(elapsed * 3.0 + i * 0.8) * 0.012 + t * 0.032;
    wing.rotation.z = 0.24 + t * (0.52 + i * 0.16) + Math.sin(elapsed * 2.5 + i) * 0.07;
    wing.rotation.y = -(0.16 + t * 0.34);
  });
  rig.rightWings.forEach((wing, i) => {
    const flare = 0.018 * breath + t * (0.078 + i * 0.025);
    wing.position.x = 0.078 + i * 0.015 + flare;
    wing.position.y = 0.052 + i * 0.028 + Math.sin(elapsed * 3.0 + i * 0.8) * 0.012 + t * 0.032;
    wing.rotation.z = -(0.24 + t * (0.52 + i * 0.16) + Math.sin(elapsed * 2.5 + i) * 0.07);
    wing.rotation.y = 0.16 + t * 0.34;
  });

  // Phoenix wing energy plumes shimmer & expand on overdrive
  rig.sideAuraPlumes.forEach((plume, i) => {
    const flicker = 0.88 + Math.sin(elapsed * 18 + i * 1.7) * 0.18 + t * 0.72;
    plume.scale.set(1 + t * 0.4, 0.9 + t * 0.55, flicker);
  });

  // 5. Muzzle crown dragon fins open like petals when firing/charging
  rig.crownFins.forEach((fin, i) => {
    const angle = (i / rig.crownFins.length) * Math.PI * 2;
    const expand = 0.058 + t * 0.045 + breath * 0.008;
    fin.position.x = Math.cos(angle) * expand;
    fin.position.y = 0.06 + Math.sin(angle) * expand;
    fin.rotation.z = angle + Math.PI / 2;
    fin.rotation.x = -(0.12 + t * 0.45);
  });

  // Blazing muzzle pilot flame / dragon fire jet & glowing halo disc
  const jetLen = 0.55 + breath * 0.25 + t * 1.95 + Math.sin(elapsed * 28) * 0.16;
  const jetWidth = 0.75 + t * 0.95 + Math.cos(elapsed * 24) * 0.1;
  rig.muzzleFireJet.scale.set(jetWidth, jetWidth, jetLen);
  rig.muzzleFireJet.rotation.z += delta * (4 + t * 14);
  const discS = 0.85 + breath * 0.22 + t * 1.2 + Math.sin(elapsed * 16) * 0.1;
  rig.muzzleGlowDisc.scale.setScalar(discS);
  rig.muzzleGlowDisc.rotation.z -= delta * (2.5 + t * 10);

  // Flickering rail flames licking along the split barrel
  rig.railFlames.forEach((f, i) => {
    const flick = 0.7 + Math.sin(elapsed * 20 + i * 2.13) * 0.35 + t * 0.95;
    const sway = Math.cos(elapsed * 15 + i * 1.7) * 0.16;
    f.scale.set(0.85 + t * 0.45, flick, 0.85 + t * 0.35);
    f.rotation.z = sway;
    f.rotation.x = -0.15 + Math.sin(elapsed * 13 + i) * 0.12;
  });

  // Orbiting glowing energy embers spiraling in a 3D helix along the barrel
  rig.orbitEmbers.forEach((em) => {
    em.phase += delta * em.speed * (1 + t * 2.2);
    const rad = em.radius * (1 + t * 0.75 + Math.sin(elapsed * 3.5 + em.phase) * 0.15);
    em.mesh.position.set(
      Math.cos(em.phase) * rad,
      0.06 + Math.sin(em.phase) * rad,
      em.zPos + Math.sin(em.phase * 0.7) * 0.08
    );
    em.mesh.rotation.x += delta * 5.0;
    em.mesh.rotation.y += delta * 6.5;
    const es = 0.78 + t * 0.65 + Math.sin(elapsed * 8 + em.phase) * 0.28;
    em.mesh.scale.setScalar(es);
  });

  // Crackling plasma lightning arcs jumping between open rails
  rig.lightningArcs.forEach((arc, i) => {
    const pulse = Math.sin(elapsed * (28 + i * 9) + i * 4.2);
    arc.visible = t > 0.12 || pulse > 0.25;
    arc.rotation.z = (Math.sin(elapsed * 40 + i * 3) * 0.65);
    arc.scale.set(1 + t * 0.6, 0.6 + Math.abs(pulse) * (0.9 + t * 0.8), 1);
  });

  // 6. Floating holographic scope ring hovers & spins over the optic
  rig.scopeHoloRing.rotation.z -= delta * (2.6 + t * 8.5);
  rig.scopeHoloRing.position.y = 0.236 + Math.sin(elapsed * 3.5) * 0.009 + t * 0.025;
  const lensPulse = 1 + breath * 0.1 + t * 0.25;
  rig.scopeLens.scale.set(lensPulse, lensPulse, 1);

  // 7. Crystalline magazine slides down and glows brighter during reload
  rig.magCrystal.position.y = -0.105 - reloadFlare * 0.12;
  rig.magCrystal.rotation.y = reloadFlare * 0.6;

  // 8. Charging bolt lifts & racks during reload/recoil burst
  rig.boltHandle.position.z = 0.08 + reloadFlare * 0.15 + t * 0.045;
  rig.boltHandle.rotation.z = reloadFlare * -0.75;
}

/**
 * Builds the ultra-luxury transforming Legendary AWP: "Celestial Sovereign"
 * Forged obsidian metal + brushed imperial gold + cycling astral plasma core
 * with floating wings, split railgun barrel, orbiting halo rings, and holographic scope.
 */
function createLegendaryAwpModel(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'legendary_awp_celestial_sovereign';

  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x0b1020,
    metalness: 0.82,
    roughness: 0.24,
  });
  const royalArmorMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.72,
    roughness: 0.3,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    metalness: 0.92,
    roughness: 0.2,
    emissive: 0x92400e,
    emissiveIntensity: 0.42,
  });
  const whiteGoldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    metalness: 0.88,
    roughness: 0.18,
    emissive: 0xb45309,
    emissiveIntensity: 0.28,
  });
  const energyMatA = new THREE.MeshBasicMaterial({ color: 0x06b6d4 });
  const energyMatB = new THREE.MeshBasicMaterial({
    color: 0xd946ef,
    transparent: true,
    opacity: 0.92,
  });
  const additiveEnergyMatA = new THREE.MeshBasicMaterial({
    color: 0x06b6d4,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
  });
  const additiveEnergyMatB = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
  });
  const flameOuterMat = new THREE.MeshBasicMaterial({
    color: 0xea580c,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
  });
  const flameInnerMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
  });
  const energyMats = [energyMatA, energyMatB];
  const additiveEnergyMats = [additiveEnergyMatA, additiveEnergyMatB];

  // --- Sculpted Obsidian Receiver Chassis ---
  const chassisMain = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.125, 0.56), obsidianMat);
  chassisMain.position.set(0, 0.04, -0.08);
  group.add(chassisMain);

  // Imperial gold side trims along receiver
  const trimL = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.032, 0.62), goldMat);
  trimL.position.set(-0.056, 0.085, -0.10);
  const trimR = trimL.clone();
  trimR.position.x = 0.056;
  group.add(trimL, trimR);

  const lowerTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.022, 0.52), goldMat);
  lowerTrimL.position.set(-0.054, -0.005, -0.12);
  const lowerTrimR = lowerTrimL.clone();
  lowerTrimR.position.x = 0.054;
  group.add(lowerTrimL, lowerTrimR);

  // Glowing side energy strips
  const stripL = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.016, 0.54), energyMatA);
  stripL.position.set(-0.058, 0.045, -0.14);
  const stripR = stripL.clone();
  stripR.position.x = 0.058;
  group.add(stripL, stripR);

  // --- Exposed Reactor Core Chamber (Mid-Receiver) ---
  const coreCage = new THREE.Group();
  coreCage.position.set(0, 0.055, -0.34);
  const cageRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.007, 6, 8), goldMat);
  const cageRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.005, 6, 6), energyMatB);
  cageRing2.rotation.y = Math.PI / 2;
  coreCage.add(cageRing1, cageRing2);
  group.add(coreCage);

  const coreCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), energyMatA);
  coreCrystal.position.set(0, 0.055, -0.34);
  group.add(coreCrystal);

  // --- Split Transforming Railgun Barrel ---
  const plasmaCoreRod = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.88, 8), energyMatA);
  plasmaCoreRod.rotation.x = Math.PI / 2;
  plasmaCoreRod.position.set(0, 0.058, -0.72);
  group.add(plasmaCoreRod);

  const upperRail = new THREE.Group();
  upperRail.position.set(0, 0.088, -0.62);
  const uBody = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.032, 0.82), obsidianMat);
  const uGold = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.012, 0.78), goldMat);
  uGold.position.set(0, 0.018, 0.02);
  const uFin = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.026, 0.28), whiteGoldMat);
  uFin.position.set(0, 0.03, -0.22);
  upperRail.add(uBody, uGold, uFin);
  group.add(upperRail);

  const lowerRail = new THREE.Group();
  lowerRail.position.set(0, 0.028, -0.60);
  const lBody = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.028, 0.78), royalArmorMat);
  const lGold = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.011, 0.72), goldMat);
  lGold.position.set(0, -0.016, 0.02);
  const lGlow = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.008, 0.68), energyMatA);
  lGlow.position.set(0, 0.016, 0);
  lowerRail.add(lBody, lGold, lGlow);
  group.add(lowerRail);

  // --- Floating Orbiting Halo Rings along the Barrel ---
  const haloRings: THREE.Mesh[] = [];
  const ringZPositions = [-0.54, -0.76, -0.96];
  ringZPositions.forEach((rz, idx) => {
    const r = new THREE.Mesh(
      new THREE.TorusGeometry(0.072 - idx * 0.006, 0.007, 6, idx === 1 ? 6 : 8),
      idx === 1 ? energyMatB : goldMat
    );
    r.position.set(0, 0.058, rz);
    group.add(r);
    haloRings.push(r);
  });

  // --- Dragon-Crown Transforming Muzzle Brake Fins ---
  const crownFins: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const finGroup = new THREE.Group();
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.052, 0.16), goldMat);
    blade.position.set(0, 0.015, 0);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.05, 4), energyMatA);
    tip.rotation.x = -Math.PI / 2;
    tip.position.set(0, 0.036, -0.085);
    finGroup.add(blade, tip);
    finGroup.position.set(0, 0.06, -1.07);
    group.add(finGroup);
    crownFins.push(finGroup);
  }

  // --- Floating Celestial Side Wings (expand dramatically during ADS / Fire / Reload) ---
  const leftWings: THREE.Group[] = [];
  const rightWings: THREE.Group[] = [];
  const sideAuraPlumes: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const buildWing = (isLeft: boolean) => {
      const wg = new THREE.Group();
      const sign = isLeft ? -1 : 1;
      const armor = new THREE.Mesh(
        new THREE.BoxGeometry(0.014, 0.048 - i * 0.01, 0.36 - i * 0.08),
        goldMat
      );
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.008, 0.022, 0.42 - i * 0.09),
        energyMatB
      );
      blade.position.set(sign * 0.008, 0.012, -0.04);
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), obsidianMat);
      shard.scale.set(0.5, 1.0, 2.0);
      shard.position.set(0, -0.005, 0.12 - i * 0.05);
      // Glowing phoenix energy plume fanning off each wing
      const plume = new THREE.Mesh(
        new THREE.BoxGeometry(0.004, 0.068 - i * 0.012, 0.52 - i * 0.1),
        additiveEnergyMatA
      );
      plume.position.set(sign * 0.016, 0.02, 0.06);
      wg.add(armor, blade, shard, plume);
      wg.position.set(sign * (0.075 + i * 0.012), 0.055 + i * 0.028, -0.05 - i * 0.16);
      group.add(wg);
      return { wg, plume };
    };
    const lw = buildWing(true);
    const rw = buildWing(false);
    leftWings.push(lw.wg);
    rightWings.push(rw.wg);
    sideAuraPlumes.push(lw.plume, rw.plume);
  }

  // --- Multi-Tier Royal Holographic Scope ---
  const scopeBaseMount1 = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.06, 0.05), goldMat);
  scopeBaseMount1.position.set(0, 0.115, -0.22);
  const scopeBaseMount2 = scopeBaseMount1.clone();
  scopeBaseMount2.position.z = -0.02;
  group.add(scopeBaseMount1, scopeBaseMount2);

  const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.042, 0.40, 8), obsidianMat);
  scopeTube.rotation.x = Math.PI / 2;
  scopeTube.position.set(0, 0.17, -0.12);
  group.add(scopeTube);

  const scopeBell = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.044, 0.11, 8), goldMat);
  scopeBell.rotation.x = Math.PI / 2;
  scopeBell.position.set(0, 0.17, -0.32);
  group.add(scopeBell);

  const scopeRearCup = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.052, 0.08, 8), goldMat);
  scopeRearCup.rotation.x = Math.PI / 2;
  scopeRearCup.position.set(0, 0.17, 0.09);
  group.add(scopeRearCup);

  const scopeLens = new THREE.Mesh(new THREE.CircleGeometry(0.040, 12), energyMatA);
  scopeLens.position.set(0, 0.17, 0.132);
  group.add(scopeLens);

  const scopeFrontLens = new THREE.Mesh(new THREE.CircleGeometry(0.048, 12), energyMatA);
  scopeFrontLens.rotation.y = Math.PI;
  scopeFrontLens.position.set(0, 0.17, -0.376);
  group.add(scopeFrontLens);

  const scopeHoloRing = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.005, 6, 8), energyMatA);
  scopeHoloRing.rotation.x = Math.PI / 2;
  scopeHoloRing.position.set(0, 0.232, -0.12);
  group.add(scopeHoloRing);

  // --- Crystalline Energy Magazine ---
  const magCrystal = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.18, 0.11), obsidianMat);
  magCrystal.position.set(0, -0.105, -0.12);
  magCrystal.rotation.x = -0.16;
  const magStrip = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.13, 0.028), energyMatA);
  magStrip.position.set(0, 0, -0.02);
  const magCap = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.028, 0.12), goldMat);
  magCap.position.set(0, -0.088, 0);
  magCrystal.add(magStrip, magCap);
  group.add(magCrystal);

  // --- Articulated Gold Bolt Handle ---
  const boltHandle = new THREE.Group();
  boltHandle.position.set(0.058, 0.06, 0.08);
  const boltStem = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.018, 0.018), goldMat);
  boltStem.position.set(0.025, 0, 0);
  const boltOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), energyMatA);
  boltOrb.position.set(0.058, 0, 0);
  boltHandle.add(boltStem, boltOrb);
  group.add(boltHandle);

  // --- Sculpted Obsidian & Gold Grip + Skeleton Sovereign Stock ---
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.19, 0.082), obsidianMat);
  grip.position.set(0, -0.085, 0.065);
  grip.rotation.x = 0.28;
  const gripGold = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.028, 0.086), goldMat);
  gripGold.position.set(0, -0.165, 0.088);
  gripGold.rotation.x = 0.28;
  group.add(grip, gripGold);

  const stockTop = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.055, 0.36), obsidianMat);
  stockTop.position.set(0, 0.055, 0.34);
  const stockBottom = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.036, 0.32), goldMat);
  stockBottom.position.set(0, -0.045, 0.32);
  stockBottom.rotation.x = 0.14;
  const stockButt = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.17, 0.05), goldMat);
  stockButt.position.set(0, 0.005, 0.51);
  const stockCore = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.026, 0.24), energyMatB);
  stockCore.position.set(0, 0.008, 0.33);
  group.add(stockTop, stockBottom, stockButt, stockCore);

  // --- Volumetric Reactor Aura Orb ---
  const coreAuraSphere = new THREE.Mesh(new THREE.IcosahedronGeometry(0.098, 1), additiveEnergyMatB);
  coreAuraSphere.position.set(0, 0.055, -0.34);
  group.add(coreAuraSphere);

  // --- Blazing Rail Flames licking dynamically along the open barrel & receiver ---
  const railFlames: THREE.Mesh[] = [];
  const railFlameGeo = new THREE.ConeGeometry(0.028, 0.11, 5);
  const flameOffsets: [number, number, number][] = [
    [0, 0.105, -0.34],
    [-0.032, 0.095, -0.48],
    [0.032, 0.095, -0.58],
    [0, 0.115, -0.70],
    [-0.028, 0.10, -0.84],
    [0.028, 0.10, -0.96],
    [0, 0.118, -1.04],
    [0, 0.112, -0.20],
  ];
  flameOffsets.forEach(([fx, fy, fz], i) => {
    const f = new THREE.Mesh(railFlameGeo, i % 2 === 0 ? flameOuterMat : flameInnerMat);
    f.position.set(fx, fy, fz);
    group.add(f);
    railFlames.push(f);
  });

  // --- Continuous Living Muzzle Pilot Fire Jet (roars HUGE on ADS / fire / lobby showcase) ---
  const muzzleFireJet = new THREE.Group();
  muzzleFireJet.position.set(0, 0.06, -1.14);
  const outerJetGeo = new THREE.ConeGeometry(0.055, 0.28, 7);
  outerJetGeo.rotateX(-Math.PI / 2);
  outerJetGeo.translate(0, 0, -0.14);
  const innerJetGeo = new THREE.ConeGeometry(0.03, 0.20, 6);
  innerJetGeo.rotateX(-Math.PI / 2);
  innerJetGeo.translate(0, 0, -0.10);
  muzzleFireJet.add(
    new THREE.Mesh(outerJetGeo, flameOuterMat),
    new THREE.Mesh(innerJetGeo, flameInnerMat)
  );
  group.add(muzzleFireJet);

  // --- Additive Muzzle Halo Star Disc ---
  const muzzleGlowDisc = new THREE.Mesh(
    new THREE.RingGeometry(0.042, 0.092, 6),
    additiveEnergyMatA
  );
  muzzleGlowDisc.position.set(0, 0.06, -1.12);
  group.add(muzzleGlowDisc);

  // --- 10 Orbiting Glowing Helix Energy Embers ---
  const orbitEmbers: LegendaryAwpRig['orbitEmbers'] = [];
  const emberGeo = new THREE.OctahedronGeometry(0.017, 0);
  for (let i = 0; i < 10; i++) {
    const mesh = new THREE.Mesh(emberGeo, i % 2 === 0 ? additiveEnergyMatA : flameOuterMat);
    group.add(mesh);
    orbitEmbers.push({
      mesh,
      phase: (i / 10) * Math.PI * 2,
      zPos: -0.16 - i * 0.095,
      radius: 0.095 + (i % 3) * 0.024,
      speed: 2.2 + (i % 4) * 0.45,
    });
  }

  // --- 3 Crackling Railgun Plasma Lightning Arcs ---
  const lightningArcs: THREE.Mesh[] = [];
  const arcGeo = new THREE.BoxGeometry(0.009, 0.068, 0.14);
  [-0.48, -0.74, -0.96].forEach((az) => {
    const arc = new THREE.Mesh(arcGeo, flameInnerMat);
    arc.position.set(0, 0.058, az);
    group.add(arc);
    lightningArcs.push(arc);
  });

  const muzzleMarker = new THREE.Object3D();
  muzzleMarker.position.set(0, 0.06, -1.18);
  muzzleMarker.name = 'muzzle';
  group.add(muzzleMarker);

  const legendaryRig: LegendaryAwpRig = {
    upperRail,
    lowerRail,
    plasmaCoreRod,
    coreCrystal,
    coreCage,
    haloRings,
    leftWings,
    rightWings,
    scopeHoloRing,
    scopeLens,
    crownFins,
    magCrystal,
    boltHandle,
    energyMats,
    additiveEnergyMats,
    flameOuterMat,
    flameInnerMat,
    goldEmissiveMat: goldMat,
    coreAuraSphere,
    muzzleGlowDisc,
    muzzleFireJet,
    railFlames,
    sideAuraPlumes,
    orbitEmbers,
    lightningArcs,
    currentTransform: 0,
    currentGlow: 0.9,
    colorPhase: 0,
  };
  group.userData.legendaryRig = legendaryRig;

  return group;
}

export interface LegendaryRifleRig {
  leftShroud: THREE.Group;
  rightShroud: THREE.Group;
  upperSpineFins: THREE.Group[];
  coreReactor: THREE.Mesh;
  coreCage: THREE.Group;
  coreAura: THREE.Mesh;
  haloRings: THREE.Mesh[];
  muzzleBreath: THREE.Group;
  muzzleStar: THREE.Mesh;
  ventFlames: THREE.Mesh[];
  magCore: THREE.Mesh;
  opticRing: THREE.Mesh;
  chargingHandle: THREE.Group;
  lavaArcs: THREE.Mesh[];
  emberShards: { mesh: THREE.Mesh; phase: number; zPos: number; radius: number; speed: number }[];
  crimsonGlowMat: THREE.MeshBasicMaterial;
  orangeGlowMat: THREE.MeshBasicMaterial;
  goldGlowMat: THREE.MeshBasicMaterial;
  armorAccentMat: THREE.MeshStandardMaterial;
  currentHeat: number;
  pulsePhase: number;
}

const _wyrmCrimson = new THREE.Color(0xdc2626);
const _wyrmOrange = new THREE.Color(0xf97316);
const _wyrmGold = new THREE.Color(0xfacc15);
const _wyrmTemp = new THREE.Color();

/**
 * Animates the volcanic Legendary Rifle: "PULSE-4 · INFERNO WYRM"
 * - heat: 0 (smoldering volcanic idle) -> 1 (full-auto dragon fury flare)
 */
export function updateLegendaryRifleAnimation(
  weaponGroup: THREE.Group | undefined,
  elapsed: number,
  delta: number,
  heat: number = 0,
  reloadProgress: number = 0,
  isReloading: boolean = false
): void {
  if (!weaponGroup) return;
  const rig = weaponGroup.userData.legendaryRifleRig as LegendaryRifleRig | undefined;
  if (!rig) return;

  const reloadFlare = isReloading ? Math.sin(Math.min(1, Math.max(0, reloadProgress)) * Math.PI) : 0;
  const targetHeat = THREE.MathUtils.clamp(Math.max(heat, reloadFlare), 0, 1);

  rig.currentHeat = THREE.MathUtils.damp(rig.currentHeat, targetHeat, 9.5, delta);
  rig.pulsePhase += delta * (1.2 + rig.currentHeat * 4.5);

  const h = rig.currentHeat;
  const breath = Math.sin(elapsed * 2.8) * 0.5 + 0.5;

  // Cycle saturated volcanic colors: Crimson -> Blazing Orange -> Solar Gold -> Crimson (NormalBlending!)
  const cyc = rig.pulsePhase % 3;
  if (cyc < 1) _wyrmTemp.lerpColors(_wyrmCrimson, _wyrmOrange, cyc);
  else if (cyc < 2) _wyrmTemp.lerpColors(_wyrmOrange, _wyrmGold, cyc - 1);
  else _wyrmTemp.lerpColors(_wyrmGold, _wyrmCrimson, cyc - 2);

  rig.crimsonGlowMat.color.copy(_wyrmCrimson).lerp(_wyrmOrange, h * 0.45 + breath * 0.15);
  rig.orangeGlowMat.color.copy(_wyrmTemp);
  rig.goldGlowMat.color.copy(_wyrmGold).lerp(_wyrmOrange, Math.sin(elapsed * 16) * 0.25 + 0.25);
  rig.armorAccentMat.emissiveIntensity = 0.28 + h * 0.58 + breath * 0.12;

  // 1. Dragon-jaw cooling shrouds split outward like roaring mandibles as heat builds
  const jawOpen = 0.008 * breath + h * 0.052 + reloadFlare * 0.024;
  rig.leftShroud.position.x = -(0.056 + jawOpen);
  rig.rightShroud.position.x = 0.056 + jawOpen;
  rig.leftShroud.rotation.y = -(0.04 + h * 0.24);
  rig.rightShroud.rotation.y = 0.04 + h * 0.24;

  // 2. Floating volcanic dorsal spine fins lift & bristle
  rig.upperSpineFins.forEach((fin, i) => {
    const wave = Math.sin(elapsed * 4.2 + i * 0.9) * 0.008;
    fin.position.y = 0.118 + h * (0.036 + i * 0.006) + wave;
    fin.rotation.x = -(0.22 + h * 0.36);
  });

  // 3. Spinning molten furnace reactor core & obsidian cage
  rig.coreReactor.rotation.y += delta * (3.2 + h * 15.0);
  rig.coreReactor.rotation.x += delta * (2.0 + h * 9.5);
  const coreS = 1.04 + h * 0.42 + breath * 0.12;
  rig.coreReactor.scale.setScalar(coreS);

  rig.coreCage.rotation.z -= delta * (1.8 + h * 8.5);
  const auraS = 0.95 + h * 0.72 + Math.sin(elapsed * 9.0) * 0.14;
  rig.coreAura.scale.setScalar(auraS);

  // 4. Twin counter-rotating magma stabilizer halo rings along barrel
  rig.haloRings.forEach((ring, i) => {
    const dir = i % 2 === 0 ? 1 : -1;
    ring.rotation.z += delta * dir * (2.6 + i * 1.1 + h * 11.0);
    ring.rotation.x = Math.sin(elapsed * 3.1 + i * 1.4) * (0.06 + h * 0.2);
    const rs = 1.0 + h * (0.34 + i * 0.08) + Math.sin(elapsed * 5.2 + i) * 0.06;
    ring.scale.set(rs, rs, 1);
  });

  // 5. Roaring dragon-breath muzzle jet (always smoldering, explodes on rapid fire!)
  const jetLen = 0.58 + breath * 0.22 + h * 1.65 + Math.sin(elapsed * 30) * 0.16;
  const jetW = 0.72 + h * 0.85 + Math.cos(elapsed * 24) * 0.1;
  rig.muzzleBreath.scale.set(jetW, jetW, jetLen);
  rig.muzzleBreath.rotation.z += delta * (5 + h * 16);
  const starS = 0.82 + breath * 0.2 + h * 1.05;
  rig.muzzleStar.scale.setScalar(starS);
  rig.muzzleStar.rotation.z -= delta * (3.2 + h * 12);

  // 6. Flickering living hellfire vent flames erupting along top & side exhaust ports
  rig.ventFlames.forEach((f, i) => {
    const flick = 0.65 + Math.sin(elapsed * 22 + i * 1.9) * 0.32 + h * 0.98;
    f.scale.set(0.85 + h * 0.42, flick, 0.85 + h * 0.32);
    f.rotation.z = Math.cos(elapsed * 16 + i * 1.3) * 0.18;
  });

  // 7. Crackling molten lava arcs between split jaws
  rig.lavaArcs.forEach((arc, i) => {
    const p = Math.sin(elapsed * (30 + i * 8) + i * 3.4);
    arc.visible = h > 0.15 || p > 0.18;
    arc.rotation.z = Math.sin(elapsed * 36 + i * 2.5) * 0.65;
    arc.scale.set(1 + h * 0.65, 0.65 + Math.abs(p) * (0.85 + h * 0.7), 1);
  });

  // 8. 8 Orbiting fiery volcanic ember shards spiraling tightly around the rifle
  rig.emberShards.forEach((em) => {
    em.phase += delta * em.speed * (1 + h * 2.4);
    const rad = em.radius * (1 + h * 0.58 + Math.sin(elapsed * 4 + em.phase) * 0.14);
    em.mesh.position.set(
      Math.cos(em.phase) * rad,
      0.05 + Math.sin(em.phase) * rad,
      em.zPos + Math.sin(em.phase * 0.8) * 0.06
    );
    em.mesh.rotation.x += delta * 5.2;
    em.mesh.rotation.y += delta * 6.8;
    em.mesh.scale.setScalar(0.72 + h * 0.55 + Math.sin(elapsed * 9 + em.phase) * 0.2);
  });

  // 9. Holographic dragon-eye optic ring spins & floats
  rig.opticRing.rotation.z += delta * (2.4 + h * 9.0);
  rig.opticRing.position.y = 0.175 + Math.sin(elapsed * 3.6) * 0.006 + h * 0.015;

  // 10. Crystalline magma magazine slides down & tilts during reload
  rig.magCore.position.y = -0.105 - reloadFlare * 0.125;
  rig.magCore.rotation.z = reloadFlare * 0.22;

  // 11. Articulated charging handle kicks backward on rapid fire & reload
  rig.chargingHandle.position.z = -0.02 + reloadFlare * 0.14 + h * 0.045;
}

/**
 * Builds the ultra-luxury volcanic Legendary Rifle: "PULSE-4 · INFERNO WYRM"
 * Forged volcanic obsidian + brushed crimson alloy + molten amber-gold trim,
 * dragon-jaw split shrouds, furnace reactor core, dorsal spine fins, roaring
 * barrel flames & orbiting magma shards. Strictly NormalBlending for rich color!
 */
function createLegendaryRifleModel(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'legendary_rifle_inferno_wyrm';

  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x111018,
    metalness: 0.84,
    roughness: 0.26,
  });
  const crimsonArmorMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    metalness: 0.72,
    roughness: 0.28,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.34,
  });
  const amberGoldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    metalness: 0.9,
    roughness: 0.2,
    emissive: 0x92400e,
    emissiveIntensity: 0.32,
  });
  const crimsonGlowMat = new THREE.MeshBasicMaterial({
    color: 0xdc2626,
    transparent: true,
    opacity: 0.94,
    side: THREE.DoubleSide,
  });
  const orangeGlowMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
  });
  const goldGlowMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.96,
    side: THREE.DoubleSide,
  });

  // --- Sculpted Obsidian Receiver Chassis ---
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.102, 0.122, 0.48), obsidianMat);
  receiver.position.set(0, 0.04, -0.04);
  group.add(receiver);

  // Brushed crimson alloy upper cowl & gold flank rails
  const upperCowl = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.036, 0.46), crimsonArmorMat);
  upperCowl.position.set(0, 0.105, -0.06);
  group.add(upperCowl);

  const railTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.022, 0.52), amberGoldMat);
  railTrimL.position.set(-0.056, 0.082, -0.08);
  const railTrimR = railTrimL.clone();
  railTrimR.position.x = 0.056;
  group.add(railTrimL, railTrimR);

  // Glowing molten magma side conduits
  const stripL = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.016, 0.46), orangeGlowMat);
  stripL.position.set(-0.058, 0.042, -0.10);
  const stripR = stripL.clone();
  stripR.position.x = 0.058;
  group.add(stripL, stripR);

  // --- Exposed Molten Furnace Reactor Core (Mid-Body) ---
  const coreCage = new THREE.Group();
  coreCage.position.set(0, 0.052, -0.26);
  const cRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.008, 6, 8), amberGoldMat);
  const cRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.006, 6, 6), crimsonGlowMat);
  cRing2.rotation.y = Math.PI / 2;
  coreCage.add(cRing1, cRing2);
  group.add(coreCage);

  const coreReactor = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), goldGlowMat);
  coreReactor.position.copy(coreCage.position);
  group.add(coreReactor);

  const coreAura = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.082, 1),
    new THREE.MeshBasicMaterial({ color: 0xea580c, transparent: true, opacity: 0.36 })
  );
  coreAura.position.copy(coreCage.position);
  group.add(coreAura);

  // --- Heavy Obsidian & Molten Core Barrel ---
  const moltenCoreBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 0.56, 8),
    orangeGlowMat
  );
  moltenCoreBarrel.rotation.x = Math.PI / 2;
  moltenCoreBarrel.position.set(0, 0.05, -0.52);
  group.add(moltenCoreBarrel);

  const barrelSleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.034, 0.34, 6),
    obsidianMat
  );
  barrelSleeve.rotation.x = Math.PI / 2;
  barrelSleeve.position.set(0, 0.05, -0.44);
  group.add(barrelSleeve);

  // --- Split Dragon-Jaw Cooling Shrouds / Wings (flare open on full-auto fire!) ---
  const buildShroud = (sign: number) => {
    const sg = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.082, 0.42), crimsonArmorMat);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.028, 0.48), amberGoldMat);
    blade.position.set(sign * 0.012, 0.026, -0.04);
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.11, 4), obsidianMat);
    tooth.rotation.x = -Math.PI / 2;
    tooth.position.set(sign * 0.004, 0.018, -0.26);
    const lavaEdge = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.014, 0.44), goldGlowMat);
    lavaEdge.position.set(sign * 0.014, -0.018, -0.03);
    sg.add(plate, blade, tooth, lavaEdge);
    sg.position.set(sign * 0.058, 0.05, -0.44);
    group.add(sg);
    return sg;
  };
  const leftShroud = buildShroud(-1);
  const rightShroud = buildShroud(1);

  // --- Floating Volcanic Dorsal Spine Fins ---
  const upperSpineFins: THREE.Group[] = [];
  [-0.24, -0.36, -0.48, -0.60].forEach((fz, i) => {
    const fg = new THREE.Group();
    const spine = new THREE.Mesh(
      new THREE.ConeGeometry(0.018 - i * 0.002, 0.075 - i * 0.008, 4),
      i % 2 === 0 ? amberGoldMat : crimsonGlowMat
    );
    fg.add(spine);
    fg.position.set(0, 0.118, fz);
    fg.rotation.x = -0.25;
    group.add(fg);
    upperSpineFins.push(fg);
  });

  // --- Twin Counter-Rotating Magma Stabilizer Halo Rings ---
  const haloRings: THREE.Mesh[] = [];
  [-0.44, -0.64].forEach((rz, idx) => {
    const hr = new THREE.Mesh(
      new THREE.TorusGeometry(0.072 - idx * 0.006, 0.007, 6, idx === 0 ? 8 : 6),
      idx === 0 ? amberGoldMat : crimsonGlowMat
    );
    hr.position.set(0, 0.05, rz);
    group.add(hr);
    haloRings.push(hr);
  });

  // --- Dragon-Fang Muzzle Brake ---
  const brakeRing = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.08, 6), amberGoldMat);
  brakeRing.rotation.x = Math.PI / 2;
  brakeRing.position.set(0, 0.05, -0.78);
  group.add(brakeRing);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.095, 4), obsidianMat);
    fang.rotation.x = -Math.PI / 2;
    fang.position.set(Math.cos(a) * 0.045, 0.05 + Math.sin(a) * 0.045, -0.82);
    group.add(fang);
  }

  // --- Roaring Dragon-Breath Continuous Muzzle Jet ---
  const muzzleBreath = new THREE.Group();
  muzzleBreath.position.set(0, 0.05, -0.84);
  const jetOutGeo = new THREE.ConeGeometry(0.052, 0.24, 7);
  jetOutGeo.rotateX(-Math.PI / 2);
  jetOutGeo.translate(0, 0, -0.12);
  const jetMidGeo = new THREE.ConeGeometry(0.034, 0.19, 6);
  jetMidGeo.rotateX(-Math.PI / 2);
  jetMidGeo.translate(0, 0, -0.095);
  const jetInGeo = new THREE.ConeGeometry(0.018, 0.13, 5);
  jetInGeo.rotateX(-Math.PI / 2);
  jetInGeo.translate(0, 0, -0.065);
  muzzleBreath.add(
    new THREE.Mesh(jetOutGeo, crimsonGlowMat),
    new THREE.Mesh(jetMidGeo, orangeGlowMat),
    new THREE.Mesh(jetInGeo, goldGlowMat)
  );
  group.add(muzzleBreath);

  const muzzleStar = new THREE.Mesh(new THREE.RingGeometry(0.038, 0.088, 6), orangeGlowMat);
  muzzleStar.position.set(0, 0.05, -0.83);
  group.add(muzzleStar);

  // --- 6 Flickering Hellfire Exhaust Flames along barrel & receiver vents ---
  const ventFlames: THREE.Mesh[] = [];
  const vfGeo = new THREE.ConeGeometry(0.024, 0.095, 5);
  const ventOffsets: [number, number, number][] = [
    [-0.046, 0.092, -0.32],
    [0.046, 0.092, -0.32],
    [-0.048, 0.09, -0.48],
    [0.048, 0.09, -0.48],
    [0, 0.105, -0.64],
    [0, 0.102, -0.18],
  ];
  ventOffsets.forEach(([fx, fy, fz], i) => {
    const vf = new THREE.Mesh(vfGeo, i % 3 === 0 ? goldGlowMat : i % 2 === 0 ? orangeGlowMat : crimsonGlowMat);
    vf.position.set(fx, fy, fz);
    group.add(vf);
    ventFlames.push(vf);
  });

  // --- 2 Crackling Molten Lava Arcs between open jaws ---
  const lavaArcs: THREE.Mesh[] = [];
  const arcGeo = new THREE.BoxGeometry(0.008, 0.052, 0.14);
  [-0.44, -0.64].forEach((az) => {
    const arc = new THREE.Mesh(arcGeo, goldGlowMat);
    arc.position.set(0, 0.05, az);
    group.add(arc);
    lavaArcs.push(arc);
  });

  // --- 8 Orbiting Volcanic Ember Shards ---
  const emberShards: LegendaryRifleRig['emberShards'] = [];
  const shardGeo = new THREE.OctahedronGeometry(0.015, 0);
  for (let i = 0; i < 8; i++) {
    const mesh = new THREE.Mesh(
      shardGeo,
      i % 3 === 0 ? goldGlowMat : i % 2 === 0 ? orangeGlowMat : crimsonGlowMat
    );
    group.add(mesh);
    emberShards.push({
      mesh,
      phase: (i / 8) * Math.PI * 2,
      zPos: -0.14 - i * 0.088,
      radius: 0.088 + (i % 3) * 0.022,
      speed: 2.4 + (i % 3) * 0.55,
    });
  }

  // --- Holographic Dragon-Eye Optic ---
  const opticBase = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.024, 0.19), obsidianMat);
  opticBase.position.set(0, 0.128, -0.04);
  const opticFrame = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.007, 6, 8), amberGoldMat);
  opticFrame.position.set(0, 0.168, -0.04);
  const opticRing = new THREE.Mesh(new THREE.RingGeometry(0.018, 0.029, 6), crimsonGlowMat);
  opticRing.position.set(0, 0.168, -0.042);
  const opticDot = new THREE.Mesh(new THREE.OctahedronGeometry(0.009, 0), goldGlowMat);
  opticDot.position.set(0, 0.168, -0.042);
  group.add(opticBase, opticFrame, opticRing, opticDot);

  // --- Crystalline Magma Magazine ---
  const magCore = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.21, 0.105), obsidianMat);
  magCore.position.set(0, -0.105, -0.12);
  magCore.rotation.x = -0.22;
  const magLava = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.145, 0.032), orangeGlowMat);
  magLava.position.set(0, 0.005, -0.018);
  const magPlate = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.028, 0.115), amberGoldMat);
  magPlate.position.set(0, -0.102, 0);
  magCore.add(magLava, magPlate);
  group.add(magCore);

  // --- Articulated Charging Handle ---
  const chargingHandle = new THREE.Group();
  chargingHandle.position.set(0.056, 0.072, -0.02);
  const chStem = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.018, 0.022), amberGoldMat);
  chStem.position.set(0.02, 0, 0);
  const chGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.018, 0), crimsonGlowMat);
  chGem.position.set(0.046, 0, 0);
  chargingHandle.add(chStem, chGem);
  group.add(chargingHandle);

  // --- Sculpted Grip & Volcanic Dragon Stock ---
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.185, 0.082), obsidianMat);
  grip.position.set(0, -0.082, 0.082);
  grip.rotation.x = 0.28;
  const gripTrim = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.026, 0.086), amberGoldMat);
  gripTrim.position.set(0, -0.16, 0.106);
  gripTrim.rotation.x = 0.28;
  group.add(grip, gripTrim);

  const stockMain = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.068, 0.30), crimsonArmorMat);
  stockMain.position.set(0, 0.042, 0.29);
  const stockStrut = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.028, 0.26), amberGoldMat);
  stockStrut.position.set(0, -0.026, 0.28);
  stockStrut.rotation.x = 0.14;
  const stockButt = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.155, 0.048), obsidianMat);
  stockButt.position.set(0, 0.008, 0.43);
  const stockCore = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.022, 0.20), orangeGlowMat);
  stockCore.position.set(0, 0.012, 0.29);
  group.add(stockMain, stockStrut, stockButt, stockCore);

  const muzzleMarker = new THREE.Object3D();
  muzzleMarker.position.set(0, 0.05, -0.88);
  muzzleMarker.name = 'muzzle';
  group.add(muzzleMarker);

  const rig: LegendaryRifleRig = {
    leftShroud,
    rightShroud,
    upperSpineFins,
    coreReactor,
    coreCage,
    coreAura,
    haloRings,
    muzzleBreath,
    muzzleStar,
    ventFlames,
    magCore,
    opticRing,
    chargingHandle,
    lavaArcs,
    emberShards,
    crimsonGlowMat,
    orangeGlowMat,
    goldGlowMat,
    armorAccentMat: crimsonArmorMat,
    currentHeat: 0,
    pulsePhase: 0,
  };
  group.userData.legendaryRifleRig = rig;

  return group;
}

export interface LegendaryPistolRig {
  slideGroup: THREE.Group;
  leftFang: THREE.Group;
  rightFang: THREE.Group;
  suppressorRings: THREE.Mesh[];
  venomCoreFluid: THREE.Mesh;
  venomBubbles: { mesh: THREE.Mesh; offset: number; speed: number; baseX: number; baseY: number }[];
  holoSightDiamond: THREE.Mesh;
  magGroup: THREE.Group;
  muzzlePlume: THREE.Group;
  muzzleHex: THREE.Mesh;
  laserBeam: THREE.Mesh;
  bioArcs: THREE.Mesh[];
  toxinDroplets: { mesh: THREE.Mesh; phase: number; zPos: number; radius: number; speed: number }[];
  emeraldGlowMat: THREE.MeshBasicMaterial;
  limeGlowMat: THREE.MeshBasicMaterial;
  violetGlowMat: THREE.MeshBasicMaterial;
  jadeArmorMat: THREE.MeshStandardMaterial;
  currentVenom: number;
  slideKick: number;
  pulsePhase: number;
}

const _venomEmerald = new THREE.Color(0x10b981);
const _venomLime = new THREE.Color(0x84cc16);
const _venomViolet = new THREE.Color(0xa855f7);
const _venomTemp = new THREE.Color();

/**
 * Animates the bio-cyber assassin Legendary Pistol: "STINGER · NEON VENOM"
 * - venomCharge: 0 (cool stealth toxic idle) -> 1 (overclocked viper strike)
 */
export function updateLegendaryPistolAnimation(
  weaponGroup: THREE.Group | undefined,
  elapsed: number,
  delta: number,
  venomCharge: number = 0,
  reloadProgress: number = 0,
  isReloading: boolean = false,
  slideKickPulse: number = 0
): void {
  if (!weaponGroup) return;
  const rig = weaponGroup.userData.legendaryPistolRig as LegendaryPistolRig | undefined;
  if (!rig) return;

  const reloadFlare = isReloading ? Math.sin(Math.min(1, Math.max(0, reloadProgress)) * Math.PI) : 0;
  const targetVenom = THREE.MathUtils.clamp(Math.max(venomCharge, reloadFlare), 0, 1);

  rig.currentVenom = THREE.MathUtils.damp(rig.currentVenom, targetVenom, 11.0, delta);
  rig.slideKick = Math.max(slideKickPulse, THREE.MathUtils.damp(rig.slideKick, 0, 16, delta));
  rig.pulsePhase += delta * (1.5 + rig.currentVenom * 4.2);

  const v = rig.currentVenom;
  const breath = Math.sin(elapsed * 3.1) * 0.5 + 0.5;

  // Cycle saturated bio-cyber venom tones: Emerald -> Acid Lime -> Electric Violet -> Emerald
  const cyc = rig.pulsePhase % 3;
  if (cyc < 1) _venomTemp.lerpColors(_venomEmerald, _venomLime, cyc);
  else if (cyc < 2) _venomTemp.lerpColors(_venomLime, _venomViolet, cyc - 1);
  else _venomTemp.lerpColors(_venomViolet, _venomEmerald, cyc - 2);

  rig.emeraldGlowMat.color.copy(_venomEmerald).lerp(_venomLime, v * 0.35 + breath * 0.14);
  rig.limeGlowMat.color.copy(_venomLime).lerp(_venomTemp, 0.32);
  rig.violetGlowMat.color.copy(_venomViolet).lerp(_venomEmerald, Math.sin(elapsed * 12) * 0.22 + 0.22);
  rig.jadeArmorMat.emissiveIntensity = 0.25 + v * 0.52 + breath * 0.1;

  // 1. Tactical blowback slide snaps back on fire & locks back during reload!
  const blowback = rig.slideKick * 0.088 + reloadFlare * 0.072;
  rig.slideGroup.position.z = blowback;
  rig.slideGroup.position.y = Math.sin(elapsed * 3.4) * 0.002 + blowback * 0.04;

  // 2. Twin viper fang blades flare outward like a striking cobra!
  const flare = 0.005 * breath + v * 0.036 + rig.slideKick * 0.025;
  rig.leftFang.position.x = -(0.044 + flare);
  rig.rightFang.position.x = 0.044 + flare;
  rig.leftFang.rotation.y = -(0.04 + v * 0.24);
  rig.rightFang.rotation.y = 0.04 + v * 0.24;

  // 3. Counter-rotating micro diamond rings around cyber-suppressor
  rig.suppressorRings.forEach((ring, i) => {
    const dir = i % 2 === 0 ? 1 : -1;
    ring.rotation.z += delta * dir * (2.8 + i * 1.4 + v * 10.5);
    const rs = 1.0 + v * (0.28 + i * 0.1) + Math.sin(elapsed * 5.6 + i) * 0.05;
    ring.scale.set(rs, rs, 1);
  });

  // 4. Pressurized bio-venom side canister pulses & bubbles rise inside!
  const fluidPulse = 0.88 + breath * 0.14 + v * 0.26;
  rig.venomCoreFluid.scale.set(fluidPulse, fluidPulse, 1);
  rig.venomBubbles.forEach((b) => {
    const cycleZ = ((elapsed * b.speed * (1 + v * 1.8) + b.offset) % 1) * 0.19;
    b.mesh.position.set(
      b.baseX + Math.sin(elapsed * 8 + b.offset * 6) * 0.003,
      b.baseY + Math.cos(elapsed * 7 + b.offset * 4) * 0.003,
      -0.06 - cycleZ
    );
    const bs = 0.65 + Math.sin(elapsed * 10 + b.offset * 5) * 0.25 + v * 0.25;
    b.mesh.scale.setScalar(bs);
  });

  // 5. Floating holographic viper diamond sight hovers & spins smoothly
  rig.holoSightDiamond.rotation.z -= delta * (2.4 + v * 8.0);
  rig.holoSightDiamond.position.y = 0.168 + Math.sin(elapsed * 4.0) * 0.005 + v * 0.012;

  // 6. Extended carbon magazine drops & tilts during reload
  rig.magGroup.position.y = -0.095 - reloadFlare * 0.125;
  rig.magGroup.rotation.x = 0.24 + reloadFlare * 0.18;

  // 7. Living acid-emerald muzzle plume & hex reticle disc
  const pLen = 0.42 + breath * 0.18 + v * 1.38 + rig.slideKick * 0.85;
  const pW = 0.62 + v * 0.72 + rig.slideKick * 0.45;
  rig.muzzlePlume.scale.set(pW, pW, pLen);
  rig.muzzlePlume.rotation.z -= delta * (6 + v * 14);
  rig.muzzleHex.scale.setScalar(0.75 + breath * 0.18 + v * 0.88 + rig.slideKick * 0.45);
  rig.muzzleHex.rotation.z += delta * (3.5 + v * 12);

  // 8. Razor-thin under-barrel laser beam stretches gently on aim/overclock
  const laserPulse = 0.8 + v * 0.65 + Math.sin(elapsed * 18) * 0.12;
  rig.laserBeam.scale.set(laserPulse, laserPulse, 0.9 + v * 0.85);

  // 9. Crackling violet-lime bio-arcs between fang blades
  rig.bioArcs.forEach((arc, i) => {
    const p = Math.sin(elapsed * (34 + i * 7) + i * 2.9);
    arc.visible = v > 0.18 || rig.slideKick > 0.1 || p > 0.22;
    arc.rotation.z = Math.sin(elapsed * 42 + i * 3.1) * 0.72;
    arc.scale.set(1 + v * 0.55, 0.6 + Math.abs(p) * (0.85 + v * 0.65), 1);
  });

  // 10. 6 Orbiting toxic bio-diamond droplets swirling tightly around the pistol
  rig.toxinDroplets.forEach((d) => {
    d.phase += delta * d.speed * (1 + v * 2.4);
    const rad = d.radius * (1 + v * 0.48 + Math.sin(elapsed * 4.5 + d.phase) * 0.14);
    d.mesh.position.set(
      Math.cos(d.phase) * rad,
      0.065 + Math.sin(d.phase) * rad,
      d.zPos + Math.cos(d.phase * 0.9) * 0.04
    );
    d.mesh.rotation.x += delta * 5.8;
    d.mesh.rotation.y += delta * 7.2;
    d.mesh.scale.setScalar(0.68 + v * 0.52 + Math.sin(elapsed * 9 + d.phase) * 0.22);
  });
}

/**
 * Builds the bio-cyber assassin Legendary Pistol: "STINGER · NEON VENOM"
 * Carbon-titanium + brushed dark jade + toxic acid-lime + electric violet core,
 * blowback slide, flaring viper fang blades, cyber-suppressor, side venom vial
 * canister with rising bubbles, under-barrel laser & orbiting toxin droplets.
 * Strictly NormalBlending for rich saturated color!
 */
function createLegendaryPistolModel(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'legendary_pistol_neon_venom';

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x0c1614,
    metalness: 0.85,
    roughness: 0.28,
  });
  const jadeArmorMat = new THREE.MeshStandardMaterial({
    color: 0x047857,
    metalness: 0.74,
    roughness: 0.24,
    emissive: 0x064e3b,
    emissiveIntensity: 0.3,
  });
  const titaniumMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.88,
    roughness: 0.22,
  });
  const emeraldGlowMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    transparent: true,
    opacity: 0.94,
    side: THREE.DoubleSide,
  });
  const limeGlowMat = new THREE.MeshBasicMaterial({
    color: 0x84cc16,
    transparent: true,
    opacity: 0.96,
    side: THREE.DoubleSide,
  });
  const violetGlowMat = new THREE.MeshBasicMaterial({
    color: 0xa855f7,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
  });

  // --- Sculpted Lower Carbon Frame & Trigger Guard ---
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.056, 0.31), carbonMat);
  frame.position.set(0, 0.032, -0.05);
  group.add(frame);

  const railUnderside = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.018, 0.22), titaniumMat);
  railUnderside.position.set(0, -0.002, -0.14);
  group.add(railUnderside);

  const guardBottom = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.014, 0.11), carbonMat);
  guardBottom.position.set(0, -0.044, -0.02);
  const guardFront = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.052, 0.016), carbonMat);
  guardFront.position.set(0, -0.018, -0.072);
  const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.036, 0.014), limeGlowMat);
  trigger.position.set(0, -0.012, -0.012);
  trigger.rotation.x = 0.26;
  group.add(guardBottom, guardFront, trigger);

  // --- Glowing Internal Venom Barrel (revealed when blowback slide snaps back!) ---
  const innerBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.019, 0.019, 0.36, 8),
    limeGlowMat
  );
  innerBarrel.rotation.x = Math.PI / 2;
  innerBarrel.position.set(0, 0.076, -0.14);
  group.add(innerBarrel);

  // --- Animated Blowback Jade-Carbon Slide ---
  const slideGroup = new THREE.Group();
  const slideMain = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.064, 0.33), jadeArmorMat);
  slideMain.position.set(0, 0.088, -0.055);
  const slideTopBevel = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.018, 0.31), carbonMat);
  slideTopBevel.position.set(0, 0.125, -0.055);
  const sideVeinL = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.012, 0.27), emeraldGlowMat);
  sideVeinL.position.set(-0.046, 0.086, -0.06);
  const sideVeinR = sideVeinL.clone();
  sideVeinR.position.x = 0.046;
  const violetSlashL = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.11), violetGlowMat);
  violetSlashL.position.set(-0.047, 0.104, 0.02);
  const violetSlashR = violetSlashL.clone();
  violetSlashR.position.x = 0.047;
  // Rear serration wings
  const rearSightL = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.026, 0.042), titaniumMat);
  rearSightL.position.set(-0.032, 0.138, 0.075);
  const rearSightR = rearSightL.clone();
  rearSightR.position.x = 0.032;
  slideGroup.add(
    slideMain,
    slideTopBevel,
    sideVeinL,
    sideVeinR,
    violetSlashL,
    violetSlashR,
    rearSightL,
    rearSightR
  );
  group.add(slideGroup);

  // --- Floating Holographic Viper Diamond Sight ---
  const holoMount = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.016, 0.095), carbonMat);
  holoMount.position.set(0, 0.134, 0.015);
  const holoArch = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.005, 6, 4), titaniumMat);
  holoArch.position.set(0, 0.168, 0.015);
  const holoSightDiamond = new THREE.Mesh(
    new THREE.RingGeometry(0.014, 0.022, 4),
    limeGlowMat
  );
  holoSightDiamond.position.set(0, 0.168, 0.013);
  const holoCenterPip = new THREE.Mesh(new THREE.OctahedronGeometry(0.006, 0), violetGlowMat);
  holoCenterPip.position.set(0, 0.168, 0.013);
  group.add(holoMount, holoArch, holoSightDiamond, holoCenterPip);

  // --- Extended Vented Hexagonal Cyber-Suppressor ---
  const suppBody = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.034, 0.28, 6), carbonMat);
  suppBody.rotation.x = Math.PI / 2;
  suppBody.position.set(0, 0.076, -0.35);
  const suppCoreSlotL = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.012, 0.21), emeraldGlowMat);
  suppCoreSlotL.position.set(0, 0.076, -0.35);
  const suppTipCap = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.032, 0.036, 6), titaniumMat);
  suppTipCap.rotation.x = Math.PI / 2;
  suppTipCap.position.set(0, 0.076, -0.49);
  group.add(suppBody, suppCoreSlotL, suppTipCap);

  // --- Counter-Rotating Suppressor Diamond Halo Rings ---
  const suppressorRings: THREE.Mesh[] = [];
  [-0.31, -0.43].forEach((rz, idx) => {
    const sr = new THREE.Mesh(
      new THREE.TorusGeometry(0.052 - idx * 0.004, 0.0055, 5, 4),
      idx === 0 ? limeGlowMat : violetGlowMat
    );
    sr.position.set(0, 0.076, rz);
    group.add(sr);
    suppressorRings.push(sr);
  });

  // --- Twin Flaring Viper Fang Blades along the muzzle flanks ---
  const buildFang = (sign: number) => {
    const fg = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.032, 0.23), jadeArmorMat);
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.14, 4), titaniumMat);
    blade.rotation.x = -Math.PI / 2;
    blade.position.set(sign * 0.003, 0.0, -0.17);
    const venomEdge = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.01, 0.22), limeGlowMat);
    venomEdge.position.set(sign * 0.009, 0.006, -0.02);
    fg.add(stem, blade, venomEdge);
    fg.position.set(sign * 0.044, 0.068, -0.32);
    group.add(fg);
    return fg;
  };
  const leftFang = buildFang(-1);
  const rightFang = buildFang(1);

  // --- Pressurized Bio-Venom Side Canister Vial with Animated Bubbles ---
  const vialGroup = new THREE.Group();
  const vialCapF = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.026, 8), titaniumMat);
  vialCapF.rotation.x = Math.PI / 2;
  vialCapF.position.set(-0.062, 0.048, -0.25);
  const vialCapB = vialCapF.clone();
  vialCapB.position.z = -0.05;
  const vialShell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 0.19, 8),
    new THREE.MeshBasicMaterial({ color: 0x064e3b, transparent: true, opacity: 0.45 })
  );
  vialShell.rotation.x = Math.PI / 2;
  vialShell.position.set(-0.062, 0.048, -0.15);
  const venomCoreFluid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 0.18, 6),
    limeGlowMat
  );
  venomCoreFluid.rotation.x = Math.PI / 2;
  venomCoreFluid.position.set(-0.062, 0.048, -0.15);
  vialGroup.add(vialCapF, vialCapB, vialShell, venomCoreFluid);
  group.add(vialGroup);

  const venomBubbles: LegendaryPistolRig['venomBubbles'] = [];
  const bubbleGeo = new THREE.OctahedronGeometry(0.0085, 0);
  for (let i = 0; i < 4; i++) {
    const bm = new THREE.Mesh(bubbleGeo, i % 2 === 0 ? violetGlowMat : emeraldGlowMat);
    group.add(bm);
    venomBubbles.push({
      mesh: bm,
      offset: i * 0.25,
      speed: 0.65 + (i % 2) * 0.2,
      baseX: -0.062,
      baseY: 0.048,
    });
  }

  // --- Under-Barrel Tactical Laser Pod + Razor Bio-Beam ---
  const laserPod = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.028, 0.14), carbonMat);
  laserPod.position.set(0, -0.018, -0.21);
  const laserLens = new THREE.Mesh(new THREE.CircleGeometry(0.01, 8), violetGlowMat);
  laserLens.rotation.y = Math.PI;
  laserLens.position.set(0, -0.018, -0.282);
  const laserGeo = new THREE.CylinderGeometry(0.0032, 0.0032, 0.42, 5);
  laserGeo.rotateX(Math.PI / 2);
  laserGeo.translate(0, 0, -0.21);
  const laserBeam = new THREE.Mesh(laserGeo, emeraldGlowMat);
  laserBeam.position.set(0, -0.018, -0.28);
  group.add(laserPod, laserLens, laserBeam);

  // --- Angled Grip & Extended Glowing Magazine ---
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.185, 0.088), carbonMat);
  grip.position.set(0, -0.075, 0.055);
  grip.rotation.x = 0.24;
  const gripStripeL = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.12, 0.02), jadeArmorMat);
  gripStripeL.position.set(0, -0.07, 0.06);
  gripStripeL.rotation.x = 0.24;
  group.add(grip, gripStripeL);

  const magGroup = new THREE.Group();
  magGroup.position.set(0, -0.095, 0.068);
  magGroup.rotation.x = 0.24;
  const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.14, 0.068), titaniumMat);
  magBody.position.set(0, -0.055, 0);
  const magGlow = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.11, 0.018), limeGlowMat);
  magGlow.position.set(0, -0.055, -0.016);
  const magBase = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.026, 0.084), jadeArmorMat);
  magBase.position.set(0, -0.132, 0);
  magGroup.add(magBody, magGlow, magBase);
  group.add(magGroup);

  // --- Living Acid-Emerald Muzzle Venom Plume ---
  const muzzlePlume = new THREE.Group();
  muzzlePlume.position.set(0, 0.076, -0.52);
  const pOutGeo = new THREE.ConeGeometry(0.042, 0.18, 6);
  pOutGeo.rotateX(-Math.PI / 2);
  pOutGeo.translate(0, 0, -0.09);
  const pMidGeo = new THREE.ConeGeometry(0.028, 0.14, 5);
  pMidGeo.rotateX(-Math.PI / 2);
  pMidGeo.translate(0, 0, -0.07);
  const pInGeo = new THREE.ConeGeometry(0.015, 0.1, 4);
  pInGeo.rotateX(-Math.PI / 2);
  pInGeo.translate(0, 0, -0.05);
  muzzlePlume.add(
    new THREE.Mesh(pOutGeo, emeraldGlowMat),
    new THREE.Mesh(pMidGeo, limeGlowMat),
    new THREE.Mesh(pInGeo, violetGlowMat)
  );
  group.add(muzzlePlume);

  const muzzleHex = new THREE.Mesh(new THREE.RingGeometry(0.032, 0.068, 6), limeGlowMat);
  muzzleHex.position.set(0, 0.076, -0.515);
  group.add(muzzleHex);

  // --- 2 Crackling Bio-Arcs jumping between fang blades ---
  const bioArcs: THREE.Mesh[] = [];
  const arcGeo = new THREE.BoxGeometry(0.006, 0.042, 0.11);
  [-0.31, -0.44].forEach((az) => {
    const arc = new THREE.Mesh(arcGeo, violetGlowMat);
    arc.position.set(0, 0.076, az);
    group.add(arc);
    bioArcs.push(arc);
  });

  // --- 6 Orbiting Toxic Bio-Diamond Droplets ---
  const toxinDroplets: LegendaryPistolRig['toxinDroplets'] = [];
  const dropGeo = new THREE.OctahedronGeometry(0.013, 0);
  for (let i = 0; i < 6; i++) {
    const mesh = new THREE.Mesh(
      dropGeo,
      i % 3 === 0 ? violetGlowMat : i % 2 === 0 ? limeGlowMat : emeraldGlowMat
    );
    group.add(mesh);
    toxinDroplets.push({
      mesh,
      phase: (i / 6) * Math.PI * 2,
      zPos: -0.05 - i * 0.082,
      radius: 0.082 + (i % 2) * 0.02,
      speed: 2.8 + (i % 3) * 0.5,
    });
  }

  const muzzleMarker = new THREE.Object3D();
  muzzleMarker.position.set(0, 0.076, -0.54);
  muzzleMarker.name = 'muzzle';
  group.add(muzzleMarker);

  const rig: LegendaryPistolRig = {
    slideGroup,
    leftFang,
    rightFang,
    suppressorRings,
    venomCoreFluid,
    venomBubbles,
    holoSightDiamond,
    magGroup,
    muzzlePlume,
    muzzleHex,
    laserBeam,
    bioArcs,
    toxinDroplets,
    emeraldGlowMat,
    limeGlowMat,
    violetGlowMat,
    jadeArmorMat,
    currentVenom: 0,
    slideKick: 0,
    pulsePhase: 0,
  };
  group.userData.legendaryPistolRig = rig;

  return group;
}

export interface LegendaryShotgunRig {
  pumpGroup: THREE.Group;
  drumGroup: THREE.Group;
  coreCrystal: THREE.Mesh;
  coreCage: THREE.Group;
  leftJaw: THREE.Group;
  rightJaw: THREE.Group;
  dorsalSpires: THREE.Mesh[];
  cryoRings: THREE.Mesh[];
  holoSightRing: THREE.Mesh;
  holoSightDiamond: THREE.Mesh;
  muzzlePlume: THREE.Group;
  muzzleHex: THREE.Mesh;
  frostArcs: THREE.Mesh[];
  frostShards: { mesh: THREE.Mesh; phase: number; zPos: number; radius: number; speed: number }[];
  sapphireGlowMat: THREE.MeshBasicMaterial;
  frostCyanGlowMat: THREE.MeshBasicMaterial;
  iceDiamondGlowMat: THREE.MeshBasicMaterial;
  auroraIndigoGlowMat: THREE.MeshBasicMaterial;
  platinumArmorMat: THREE.MeshStandardMaterial;
  currentCryo: number;
  pumpKick: number;
  pulsePhase: number;
}

const _frostSapphire = new THREE.Color(0x0284c7);
const _frostCyan = new THREE.Color(0x67e8f9);
const _frostIndigo = new THREE.Color(0x818cf8);

/**
 * Animates the SCATTER-9 · Frostborne Leviathan Legendary Shotgun every frame:
 * - Heavy cryo-pump slide slam & return recoil
 * - Revolving 8-chamber glowing cryo-drum rotation
 * - Splitting glacial Leviathan twin barrel jaws + floating dorsal ice spires
 * - Counter-rotating frost halo rings, crackling sub-zero lightning arcs & 8 orbiting ice diamonds
 */
export function updateLegendaryShotgunAnimation(
  weaponGroup: THREE.Group | undefined,
  elapsed: number,
  delta: number,
  cryoCharge: number = 0,
  reloadProgress: number = 0,
  isReloading: boolean = false,
  pumpPulse: number = 0
): void {
  if (!weaponGroup) return;
  const rig = weaponGroup.userData.legendaryShotgunRig as LegendaryShotgunRig | undefined;
  if (!rig) return;

  const targetCryo = Math.max(cryoCharge, isReloading ? 0.88 : 0.28);
  rig.currentCryo = THREE.MathUtils.damp(rig.currentCryo, targetCryo, 5.2, delta);
  rig.pumpKick = THREE.MathUtils.damp(rig.pumpKick, pumpPulse, 14, delta);
  rig.pulsePhase += delta * (2.6 + rig.currentCryo * 4.2);

  const ch = rig.currentCryo;
  const pk = rig.pumpKick;
  const breath = Math.sin(elapsed * 3.1) * 0.5 + 0.5;

  // Color shift: Deep Sapphire -> Ice Diamond Cyan -> Aurora Indigo
  const ph = (elapsed * 0.9 + ch * 1.1) % 3;
  const shiftA = new THREE.Color();
  const shiftB = new THREE.Color();
  if (ph < 1) {
    shiftA.lerpColors(_frostSapphire, _frostCyan, ph);
    shiftB.lerpColors(_frostCyan, _frostIndigo, ph);
  } else if (ph < 2) {
    shiftA.lerpColors(_frostCyan, _frostIndigo, ph - 1);
    shiftB.lerpColors(_frostIndigo, _frostSapphire, ph - 1);
  } else {
    shiftA.lerpColors(_frostIndigo, _frostSapphire, ph - 2);
    shiftB.lerpColors(_frostSapphire, _frostCyan, ph - 2);
  }

  rig.sapphireGlowMat.color.copy(shiftA);
  rig.frostCyanGlowMat.color.copy(shiftB);
  rig.iceDiamondGlowMat.color.copy(_frostCyan).lerp(shiftB, 0.32);
  rig.auroraIndigoGlowMat.color.copy(_frostIndigo).lerp(shiftA, 0.38);
  rig.platinumArmorMat.emissive.copy(shiftA);
  rig.platinumArmorMat.emissiveIntensity = 0.22 + ch * 0.45 + pk * 0.25;

  // 1. Heavy Cryo-Pump slide reciprocation
  const reloadPump = isReloading ? Math.sin(reloadProgress * Math.PI * 2) * 0.08 : 0;
  rig.pumpGroup.position.z = -0.34 + pk * 0.13 + Math.abs(reloadPump);
  rig.pumpGroup.position.y = -0.024 - pk * 0.008;

  // 2. Revolving 8-chamber Cryo Drum spin
  rig.drumGroup.rotation.z += delta * (0.85 + ch * 3.2 + pk * 9.5 + (isReloading ? 6.5 : 0));
  if (isReloading) {
    const swing = Math.sin(reloadProgress * Math.PI);
    rig.drumGroup.position.x = -swing * 0.12;
    rig.drumGroup.position.y = -0.03 - swing * 0.08;
  } else {
    rig.drumGroup.position.x = THREE.MathUtils.damp(rig.drumGroup.position.x, 0, 12, delta);
    rig.drumGroup.position.y = THREE.MathUtils.damp(rig.drumGroup.position.y, -0.03, 12, delta);
  }

  // 3. Exposed Octagonal Cryo Core & Skeleton Cage spin
  rig.coreCrystal.rotation.z -= delta * (2.8 + ch * 5.0 + pk * 8.0);
  rig.coreCrystal.rotation.y += delta * 1.9;
  const cScale = 0.96 + breath * 0.14 + ch * 0.22 + pk * 0.2;
  rig.coreCrystal.scale.setScalar(cScale);
  rig.coreCage.rotation.z += delta * (1.2 + ch * 2.4);

  // 4. Flaring Glacial Leviathan Side Jaws expand outward on pump/charge
  const jawFlare = 0.015 + ch * 0.042 + pk * 0.045 + breath * 0.008;
  rig.leftJaw.position.x = -0.068 - jawFlare;
  rig.rightJaw.position.x = 0.068 + jawFlare;
  rig.leftJaw.rotation.z = 0.08 + ch * 0.22 + pk * 0.18;
  rig.rightJaw.rotation.z = -0.08 - ch * 0.22 - pk * 0.18;
  rig.leftJaw.rotation.y = 0.04 + ch * 0.08;
  rig.rightJaw.rotation.y = -0.04 - ch * 0.08;

  // 5. Floating Dorsal Ice Spires surge and breathe
  rig.dorsalSpires.forEach((spire, i) => {
    const wave = Math.sin(elapsed * 4.4 - i * 0.85) * 0.5 + 0.5;
    spire.position.y = 0.138 + wave * 0.02 + ch * 0.022 + pk * 0.025;
    spire.rotation.x = -0.24 - ch * 0.18 - pk * 0.15;
    const s = 0.92 + ch * 0.26 + wave * 0.12;
    spire.scale.set(s, s * 1.15, s);
  });

  // 6. Counter-Rotating Hexagonal Cryo Halo Rings
  rig.cryoRings.forEach((ring, i) => {
    const dir = i % 2 === 0 ? 1 : -1;
    ring.rotation.z += delta * dir * (2.2 + ch * 4.5 + pk * 6.5);
    const rs = 0.96 + ch * 0.2 + pk * 0.22 + Math.sin(elapsed * 4.8 + i) * 0.06;
    ring.scale.setScalar(rs);
  });

  // 7. Holographic Cryo Sight pulsing
  rig.holoSightRing.rotation.z += delta * 2.2;
  rig.holoSightDiamond.rotation.z -= delta * 3.4;
  rig.holoSightDiamond.scale.setScalar(0.9 + Math.sin(elapsed * 5.0) * 0.15 + ch * 0.15);

  // 8. Living Glacial Frost Plume & Muzzle Hex Shock Ring
  const flameScale = 0.72 + breath * 0.3 + ch * 0.75 + pk * 0.95;
  rig.muzzlePlume.scale.set(
    0.85 + ch * 0.4 + pk * 0.6,
    0.85 + ch * 0.4 + pk * 0.6,
    flameScale
  );
  rig.muzzlePlume.rotation.z += delta * (4.0 + ch * 5.0);
  rig.muzzleHex.rotation.z -= delta * (2.8 + ch * 4.0);
  rig.muzzleHex.scale.setScalar(0.92 + ch * 0.34 + pk * 0.42 + breath * 0.08);

  // 9. Crackling Sub-Zero Frost Lightning Arcs between barrel jaws
  rig.frostArcs.forEach((arc, i) => {
    const flicker = Math.sin(elapsed * 30 + i * 2.3);
    arc.visible = flicker > -0.25 || ch > 0.35;
    arc.rotation.z = elapsed * (11 + i * 3) * (i % 2 === 0 ? 1 : -1);
    const s = 0.78 + Math.abs(flicker) * 0.45 + ch * 0.42;
    arc.scale.set(s, s * (0.85 + pk * 0.4), 1);
  });

  // 10. 8 Orbiting Glacial Diamond Shards spiraling along barrel
  rig.frostShards.forEach((sh, i) => {
    const ang = elapsed * sh.speed * (1 + ch * 0.85 + pk * 0.5) + sh.phase;
    const r = sh.radius + ch * 0.032 + pk * 0.035;
    sh.mesh.position.set(
      Math.cos(ang) * r,
      0.065 + Math.sin(ang) * r,
      sh.zPos + Math.sin(elapsed * 3.2 + i) * 0.025
    );
    sh.mesh.rotation.x += delta * 4.2;
    sh.mesh.rotation.y += delta * 5.6;
    const ss = 0.82 + ch * 0.45 + pk * 0.35;
    sh.mesh.scale.setScalar(ss);
  });
}

/**
 * Creates the ultra-luxury SCATTER-9 · Frostborne Leviathan Legendary Shotgun 3D model
 * Theme: Cryo-Crystal Royal Frost (Deep Abyssal Navy-Ice + Frosted Platinum + Sapphire + Frost Cyan + Aurora Indigo)
 */
function createLegendaryShotgunModel(): THREE.Group {
  const group = new THREE.Group();

  const abyssalNavyMat = new THREE.MeshStandardMaterial({
    color: 0x082f49,
    metalness: 0.85,
    roughness: 0.28,
    flatShading: true,
  });
  const platinumArmorMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.9,
    roughness: 0.16,
    emissive: 0x0284c7,
    emissiveIntensity: 0.24,
    flatShading: true,
  });
  const indigoTrimMat = new THREE.MeshStandardMaterial({
    color: 0x4338ca,
    metalness: 0.88,
    roughness: 0.2,
    flatShading: true,
  });

  const sapphireGlowMat = new THREE.MeshBasicMaterial({ color: 0x0284c7 });
  const frostCyanGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const iceDiamondGlowMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });
  const auroraIndigoGlowMat = new THREE.MeshBasicMaterial({ color: 0x818cf8 });

  // --- Main Heavy Abyssal Receiver & Platinum Upper Shell ---
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.145, 0.56), abyssalNavyMat);
  receiver.position.set(0, 0.032, -0.02);
  group.add(receiver);

  const upperArmor = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.056, 0.52), platinumArmorMat);
  upperArmor.position.set(0, 0.095, -0.03);
  group.add(upperArmor);

  // Side Indigo-Frost Receiver Rails
  [-0.062, 0.062].forEach((sx) => {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.032, 0.52), indigoTrimMat);
    trim.position.set(sx, 0.05, -0.03);
    group.add(trim);

    const vein = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.014, 0.44), iceDiamondGlowMat);
    vein.position.set(sx * 1.07, 0.05, -0.04);
    group.add(vein);
  });

  // Heavy Reinforced Cryo Stock & Grip
  const stockBody = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.115, 0.28), abyssalNavyMat);
  stockBody.position.set(0, -0.004, 0.36);
  stockBody.rotation.x = 0.09;
  group.add(stockBody);

  const stockSpine = new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.038, 0.24), platinumArmorMat);
  stockSpine.position.set(0, 0.055, 0.35);
  stockSpine.rotation.x = 0.09;
  group.add(stockSpine);

  const stockCore = new THREE.Mesh(new THREE.BoxGeometry(0.102, 0.032, 0.09), frostCyanGlowMat);
  stockCore.position.set(0, -0.005, 0.36);
  group.add(stockCore);

  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.16, 0.09), abyssalNavyMat);
  grip.position.set(0, -0.1, 0.16);
  grip.rotation.x = 0.28;
  group.add(grip);

  const gripStripe = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.09, 0.03), sapphireGlowMat);
  gripStripe.position.set(0, -0.095, 0.16);
  gripStripe.rotation.x = 0.28;
  group.add(gripStripe);

  // --- Twin Stacked Heavy Cryo Railgun Barrels ---
  const topBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.62, 8), abyssalNavyMat);
  topBarrel.rotation.x = Math.PI / 2;
  topBarrel.position.set(0, 0.078, -0.49);
  group.add(topBarrel);

  const botBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.026, 0.56, 8), platinumArmorMat);
  botBarrel.rotation.x = Math.PI / 2;
  botBarrel.position.set(0, 0.024, -0.46);
  group.add(botBarrel);

  // Glowing Frost Rail Strip between Twin Barrels
  const barrelVein = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.022, 0.54), iceDiamondGlowMat);
  barrelVein.position.set(0, 0.052, -0.46);
  group.add(barrelVein);

  // --- Animated Heavy Cryo-Pump Slide Group ---
  const pumpGroup = new THREE.Group();
  pumpGroup.position.set(0, -0.024, -0.34);

  const pumpBody = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.068, 0.24), platinumArmorMat);
  pumpGroup.add(pumpBody);

  [-0.062, 0.062].forEach((px) => {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.044, 0.21), indigoTrimMat);
    fin.position.set(px, 0, 0);
    pumpGroup.add(fin);

    const glowSlit = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.016, 0.17), frostCyanGlowMat);
    glowSlit.position.set(px * 1.1, 0, 0);
    pumpGroup.add(glowSlit);
  });

  const pumpUnderRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.024, 0.22), abyssalNavyMat);
  pumpUnderRail.position.set(0, -0.042, 0);
  pumpGroup.add(pumpUnderRail);
  group.add(pumpGroup);

  // --- Exposed Revolving 8-Chamber Glowing Cryo-Drum ---
  const drumGroup = new THREE.Group();
  drumGroup.position.set(0, -0.03, -0.02);

  const drumHub = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.11, 8), abyssalNavyMat);
  drumHub.rotation.x = Math.PI / 2;
  drumGroup.add(drumHub);

  const drumRim = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.012, 6, 16), platinumArmorMat);
  drumRim.position.z = 0.05;
  drumGroup.add(drumRim);

  const drumRimBack = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.012, 6, 16), platinumArmorMat);
  drumRimBack.position.z = -0.05;
  drumGroup.add(drumRimBack);

  const shellGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.118, 6);
  shellGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const shell = new THREE.Mesh(
      shellGeo,
      i % 2 === 0 ? iceDiamondGlowMat : auroraIndigoGlowMat
    );
    shell.position.set(Math.cos(a) * 0.054, Math.sin(a) * 0.054, 0);
    drumGroup.add(shell);
  }
  group.add(drumGroup);

  // --- Exposed Octagonal Cryo Core Crystal & Platinum Cage ---
  const coreCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), iceDiamondGlowMat);
  coreCrystal.position.set(0, 0.105, -0.15);
  group.add(coreCrystal);

  const coreCage = new THREE.Group();
  coreCage.position.copy(coreCrystal.position);
  const cageRing = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.01, 4, 6), platinumArmorMat);
  coreCage.add(cageRing);
  group.add(coreCage);

  // --- Flaring Glacial Leviathan Side Jaws (expand when pumped/charged) ---
  const createJawWing = (side: -1 | 1) => {
    const jaw = new THREE.Group();
    jaw.position.set(side * 0.068, 0.065, -0.45);

    const mainBlade = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.078, 0.44), platinumArmorMat);
    jaw.add(mainBlade);

    const edgeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.028, 0.48), frostCyanGlowMat);
    edgeGlow.position.set(side * 0.014, 0, -0.04);
    jaw.add(edgeGlow);

    const frontFang = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.14, 4), iceDiamondGlowMat);
    frontFang.rotation.x = -Math.PI / 2;
    frontFang.position.set(side * 0.008, 0.008, -0.28);
    jaw.add(frontFang);

    const innerIndigo = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.036, 0.32), indigoTrimMat);
    innerIndigo.position.set(-side * 0.008, -0.022, 0.02);
    jaw.add(innerIndigo);

    return jaw;
  };
  const leftJaw = createJawWing(-1);
  const rightJaw = createJawWing(1);
  group.add(leftJaw, rightJaw);

  // --- 4 Floating Dorsal Glacial Ice Spires ---
  const dorsalSpires: THREE.Mesh[] = [];
  const spireGeo = new THREE.ConeGeometry(0.024, 0.095, 4);
  [-0.08, -0.2, -0.32, -0.44].forEach((sz, i) => {
    const spire = new THREE.Mesh(
      spireGeo,
      i % 2 === 0 ? frostCyanGlowMat : auroraIndigoGlowMat
    );
    spire.position.set(0, 0.142, sz);
    spire.rotation.x = -0.24;
    group.add(spire);
    dorsalSpires.push(spire);
  });

  // --- 2 Counter-Rotating Hexagonal Cryo Halo Rings ---
  const cryoRings: THREE.Mesh[] = [];
  [-0.4, -0.62].forEach((rz, i) => {
    const r = new THREE.Mesh(
      new THREE.TorusGeometry(0.096 - i * 0.012, 0.01, 4, 6),
      i === 0 ? sapphireGlowMat : iceDiamondGlowMat
    );
    r.position.set(0, 0.058, rz);
    group.add(r);
    cryoRings.push(r);
  });

  // --- Holographic Cryo Ring Sight ---
  const sightFrame = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.022, 0.085), abyssalNavyMat);
  sightFrame.position.set(0, 0.128, 0.05);
  group.add(sightFrame);

  const holoSightRing = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.006, 4, 8), frostCyanGlowMat);
  holoSightRing.position.set(0, 0.172, 0.05);
  group.add(holoSightRing);

  const holoSightDiamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.014, 0), auroraIndigoGlowMat);
  holoSightDiamond.position.set(0, 0.172, 0.05);
  group.add(holoSightDiamond);

  // --- Continuous Living Sub-Zero Muzzle Frost Plume & Hex Shock Ring ---
  const muzzlePlume = new THREE.Group();
  muzzlePlume.position.set(0, 0.068, -0.81);
  const fOutGeo = new THREE.ConeGeometry(0.068, 0.24, 6);
  fOutGeo.rotateX(-Math.PI / 2);
  fOutGeo.translate(0, 0, -0.12);
  const fMidGeo = new THREE.ConeGeometry(0.044, 0.18, 5);
  fMidGeo.rotateX(-Math.PI / 2);
  fMidGeo.translate(0, 0, -0.09);
  const fInGeo = new THREE.ConeGeometry(0.022, 0.13, 4);
  fInGeo.rotateX(-Math.PI / 2);
  fInGeo.translate(0, 0, -0.065);
  muzzlePlume.add(
    new THREE.Mesh(fOutGeo, sapphireGlowMat),
    new THREE.Mesh(fMidGeo, iceDiamondGlowMat),
    new THREE.Mesh(fInGeo, auroraIndigoGlowMat)
  );
  group.add(muzzlePlume);

  const muzzleHex = new THREE.Mesh(new THREE.RingGeometry(0.046, 0.092, 6), iceDiamondGlowMat);
  muzzleHex.position.set(0, 0.068, -0.805);
  group.add(muzzleHex);

  // --- 3 Crackling Sub-Zero Frost Lightning Arcs ---
  const frostArcs: THREE.Mesh[] = [];
  const arcGeo = new THREE.BoxGeometry(0.008, 0.058, 0.13);
  [-0.38, -0.54, -0.7].forEach((az) => {
    const arc = new THREE.Mesh(arcGeo, auroraIndigoGlowMat);
    arc.position.set(0, 0.062, az);
    group.add(arc);
    frostArcs.push(arc);
  });

  // --- 8 Orbiting Glacial Ice-Diamond Shards ---
  const frostShards: LegendaryShotgunRig['frostShards'] = [];
  const shardGeo = new THREE.OctahedronGeometry(0.017, 0);
  for (let i = 0; i < 8; i++) {
    const mesh = new THREE.Mesh(
      shardGeo,
      i % 3 === 0 ? auroraIndigoGlowMat : i % 2 === 0 ? iceDiamondGlowMat : sapphireGlowMat
    );
    group.add(mesh);
    frostShards.push({
      mesh,
      phase: (i / 8) * Math.PI * 2,
      zPos: -0.14 - i * 0.08,
      radius: 0.105 + (i % 2) * 0.024,
      speed: 2.3 + (i % 3) * 0.45,
    });
  }

  const muzzleMarker = new THREE.Object3D();
  muzzleMarker.position.set(0, 0.068, -0.84);
  muzzleMarker.name = 'muzzle';
  group.add(muzzleMarker);

  const rig: LegendaryShotgunRig = {
    pumpGroup,
    drumGroup,
    coreCrystal,
    coreCage,
    leftJaw,
    rightJaw,
    dorsalSpires,
    cryoRings,
    holoSightRing,
    holoSightDiamond,
    muzzlePlume,
    muzzleHex,
    frostArcs,
    frostShards,
    sapphireGlowMat,
    frostCyanGlowMat,
    iceDiamondGlowMat,
    auroraIndigoGlowMat,
    platinumArmorMat,
    currentCryo: 0,
    pumpKick: 0,
    pulsePhase: 0,
  };
  group.userData.legendaryShotgunRig = rig;

  return group;
}

export interface LegendaryRocketRig {
  blackHoleCore: THREE.Mesh;
  gyroRings: THREE.Mesh[];
  warheadGroup: THREE.Group;
  leftClaw: THREE.Group;
  rightClaw: THREE.Group;
  orbitPylons: THREE.Group;
  muzzleVortexRings: THREE.Mesh[];
  rearExhaustPlume: THREE.Group;
  muzzlePlume: THREE.Group;
  holoRings: THREE.Mesh[];
  holoChevron: THREE.Mesh;
  plasmaArcs: THREE.Mesh[];
  gravityShards: { mesh: THREE.Mesh; phase: number; zPos: number; radius: number; speed: number }[];
  hyperVioletMat: THREE.MeshBasicMaterial;
  novaRoseMat: THREE.MeshBasicMaterial;
  quasarLavenderMat: THREE.MeshBasicMaterial;
  starsteelArmorMat: THREE.MeshStandardMaterial;
  currentSingularity: number;
  fireKick: number;
  pulsePhase: number;
}

const _voidViolet = new THREE.Color(0x8b5cf6);
const _novaRose = new THREE.Color(0xf43f5e);
const _quasarLavender = new THREE.Color(0xf5d0fe);

/**
 * Animates the NOVA-X · Singularity Engine Legendary Bazooka every frame:
 * - Pulsing Black-Hole Reactor core inside 3 counter-tilted Gyroscopic Gravity Rings
 * - Flaring Split Gravity Containment Mandibles flanking the front muzzle bay
 * - Spinning loaded Cosmic Singularity Warhead that launches on blast & reloads
 * - 4 Revolving Orbital Stabilizer Pylons + Rear Venturi Backblast Plume
 * - Twin counter-spinning Muzzle Vortex Rings, Ballistic Holo Pod & 6 Event-Horizon Shards
 */
export function updateLegendaryRocketAnimation(
  weaponGroup: THREE.Group | undefined,
  elapsed: number,
  delta: number,
  singularityCharge: number = 0,
  reloadProgress: number = 0,
  isReloading: boolean = false,
  firePulse: number = 0
): void {
  if (!weaponGroup) return;
  const rig = weaponGroup.userData.legendaryRocketRig as LegendaryRocketRig | undefined;
  if (!rig) return;

  const targetCharge = Math.max(singularityCharge, isReloading ? 0.9 : 0.32);
  rig.currentSingularity = THREE.MathUtils.damp(rig.currentSingularity, targetCharge, 4.8, delta);
  rig.fireKick = THREE.MathUtils.damp(rig.fireKick, firePulse, 12, delta);
  rig.pulsePhase += delta * (2.4 + rig.currentSingularity * 4.5);

  const ch = rig.currentSingularity;
  const fk = rig.fireKick;
  const breath = Math.sin(elapsed * 3.0) * 0.5 + 0.5;

  // Color shift cycle: Deep Hyper-Violet -> Supernova Rose -> Quasar Lavender
  const ph = (elapsed * 0.85 + ch * 1.05) % 3;
  const shiftA = new THREE.Color();
  const shiftB = new THREE.Color();
  if (ph < 1) {
    shiftA.lerpColors(_voidViolet, _novaRose, ph);
    shiftB.lerpColors(_novaRose, _quasarLavender, ph);
  } else if (ph < 2) {
    shiftA.lerpColors(_novaRose, _quasarLavender, ph - 1);
    shiftB.lerpColors(_quasarLavender, _voidViolet, ph - 1);
  } else {
    shiftA.lerpColors(_quasarLavender, _voidViolet, ph - 2);
    shiftB.lerpColors(_voidViolet, _novaRose, ph - 2);
  }

  rig.hyperVioletMat.color.copy(shiftA);
  rig.novaRoseMat.color.copy(shiftB);
  rig.quasarLavenderMat.color.copy(_quasarLavender).lerp(shiftA, 0.25);
  rig.starsteelArmorMat.emissive.copy(shiftA);
  rig.starsteelArmorMat.emissiveIntensity = 0.24 + ch * 0.45 + fk * 0.28;

  // 1. Mini Black-Hole Singularity Core & 3 Counter-Tilted Gyroscopic Rings
  const bhScale = 0.92 + breath * 0.16 + ch * 0.28 + fk * 0.22;
  rig.blackHoleCore.scale.setScalar(bhScale);
  rig.blackHoleCore.rotation.y += delta * 2.5;

  rig.gyroRings.forEach((ring, i) => {
    const dir = i % 2 === 0 ? 1 : -1;
    const spd = 2.4 + ch * 5.2 + fk * 7.5 + i * 0.9;
    if (i === 0) {
      ring.rotation.x += delta * spd * dir;
      ring.rotation.y += delta * spd * 0.55;
    } else if (i === 1) {
      ring.rotation.y += delta * spd * dir;
      ring.rotation.z += delta * spd * 0.65;
    } else {
      ring.rotation.z += delta * spd * dir;
      ring.rotation.x -= delta * spd * 0.5;
    }
    ring.scale.setScalar(0.95 + ch * 0.18 + fk * 0.2);
  });

  // 2. Visible Cosmic Singularity Warhead in Front Open Bay
  rig.warheadGroup.rotation.z += delta * (3.2 + ch * 6.0);
  if (isReloading) {
    // Warhead slides smoothly down/forward into the chamber on reload
    const loadEase = Math.sin(reloadProgress * Math.PI * 0.5);
    rig.warheadGroup.visible = reloadProgress > 0.18;
    rig.warheadGroup.position.set(0, 0.08 + (1 - loadEase) * 0.16, -0.52 + (1 - loadEase) * 0.24);
    rig.warheadGroup.scale.setScalar(0.65 + loadEase * 0.35);
  } else if (fk > 0.35) {
    // Momentarily launched forward out of tube right after blast!
    rig.warheadGroup.visible = false;
    rig.warheadGroup.position.set(0, 0.08, -0.52 - fk * 0.32);
  } else {
    rig.warheadGroup.visible = true;
    rig.warheadGroup.position.set(0, 0.08, -0.52 + Math.sin(elapsed * 4.2) * 0.012);
    rig.warheadGroup.scale.setScalar(0.96 + ch * 0.12);
  }

  // 3. Flaring Twin Split Gravity Containment Mandibles
  const clawSpread = 0.018 + ch * 0.048 + fk * 0.06 + breath * 0.01;
  rig.leftClaw.position.x = -0.14 - clawSpread;
  rig.rightClaw.position.x = 0.14 + clawSpread;
  rig.leftClaw.rotation.z = 0.08 + ch * 0.2 + fk * 0.24;
  rig.rightClaw.rotation.z = -0.08 - ch * 0.2 - fk * 0.24;
  rig.leftClaw.rotation.y = 0.06 + ch * 0.12 + fk * 0.14;
  rig.rightClaw.rotation.y = -0.06 - ch * 0.12 - fk * 0.14;

  // 4. 4 Revolving Orbital Stabilizer Pylons around launch tube
  rig.orbitPylons.rotation.z += delta * (1.1 + ch * 2.8 + fk * 5.2);

  // 5. Twin Counter-Spinning Muzzle Vortex Rings
  rig.muzzleVortexRings.forEach((mr, i) => {
    const dir = i === 0 ? 1 : -1;
    mr.rotation.z += delta * dir * (3.0 + ch * 5.5 + fk * 7.5);
    mr.scale.setScalar(0.94 + ch * 0.26 + fk * 0.42 + breath * 0.07);
  });

  // 6. Front Plasma Muzzle Plume & Rear Venturi Backblast Exhaust
  const frontScale = 0.78 + breath * 0.26 + ch * 0.72 + fk * 1.1;
  rig.muzzlePlume.scale.set(0.86 + ch * 0.42 + fk * 0.72, 0.86 + ch * 0.42 + fk * 0.72, frontScale);
  rig.muzzlePlume.rotation.z += delta * (4.4 + ch * 5.2);

  const rearScale = 0.85 + breath * 0.3 + ch * 0.75 + fk * 1.25;
  rig.rearExhaustPlume.scale.set(0.9 + ch * 0.4 + fk * 0.65, 0.9 + ch * 0.4 + fk * 0.65, rearScale);
  rig.rearExhaustPlume.rotation.z -= delta * (5.0 + ch * 6.0);

  // 7. Side Ballistic Holographic Rangefinder Pod
  rig.holoRings.forEach((hr, i) => {
    hr.rotation.z += delta * (i === 0 ? 2.4 : -3.5);
  });
  rig.holoChevron.rotation.y += delta * 2.8;
  rig.holoChevron.scale.setScalar(0.9 + Math.sin(elapsed * 5.2) * 0.14 + ch * 0.16);

  // 8. 3 Crackling Hyper-Violet Lightning Arcs
  rig.plasmaArcs.forEach((arc, i) => {
    const flicker = Math.sin(elapsed * 28 + i * 2.1);
    arc.visible = flicker > -0.28 || ch > 0.35;
    arc.rotation.z = elapsed * (10 + i * 3.5) * (i % 2 === 0 ? 1 : -1);
    const s = 0.8 + Math.abs(flicker) * 0.42 + ch * 0.45;
    arc.scale.set(s, s * (0.85 + fk * 0.45), 1);
  });

  // 9. 6 Orbiting Event-Horizon Shards
  rig.gravityShards.forEach((sh, i) => {
    const ang = elapsed * sh.speed * (1 + ch * 0.9 + fk * 0.5) + sh.phase;
    const r = sh.radius + ch * 0.036 + fk * 0.04;
    sh.mesh.position.set(
      Math.cos(ang) * r,
      0.08 + Math.sin(ang) * r,
      sh.zPos + Math.sin(elapsed * 3.1 + i) * 0.025
    );
    sh.mesh.rotation.x += delta * 4.5;
    sh.mesh.rotation.y += delta * 5.8;
    sh.mesh.scale.setScalar(0.84 + ch * 0.45 + fk * 0.35);
  });
}

/**
 * Creates the ultra-luxury NOVA-X · Singularity Engine Legendary Bazooka 3D model
 * Theme: Dark Cosmic Void & Supernova Plasma (Obsidian Void + Starsteel Lavender-Platinum + Ultraviolet + Hyper-Violet + Supernova Rose)
 */
function createLegendaryRocketModel(): THREE.Group {
  const group = new THREE.Group();

  const obsidianVoidMat = new THREE.MeshStandardMaterial({
    color: 0x0a071a,
    metalness: 0.86,
    roughness: 0.26,
    flatShading: true,
  });
  const starsteelArmorMat = new THREE.MeshStandardMaterial({
    color: 0xddd6fe,
    metalness: 0.9,
    roughness: 0.15,
    emissive: 0x7c3aed,
    emissiveIntensity: 0.26,
    flatShading: true,
  });
  const ultravioletTrimMat = new THREE.MeshStandardMaterial({
    color: 0x4c1d95,
    metalness: 0.88,
    roughness: 0.2,
    flatShading: true,
  });

  const hyperVioletMat = new THREE.MeshBasicMaterial({ color: 0x8b5cf6 });
  const novaRoseMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
  const quasarLavenderMat = new THREE.MeshBasicMaterial({ color: 0xf5d0fe });
  const blackHoleMat = new THREE.MeshBasicMaterial({ color: 0x05020f });

  // --- Segmented Heavy Octagonal Singularity Tube ---
  // Rear Venturi Assembly
  const rearTube = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.135, 0.28, 8), obsidianVoidMat);
  rearTube.rotation.x = Math.PI / 2;
  rearTube.position.set(0, 0.08, 0.26);
  group.add(rearTube);

  const rearFlare = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.165, 0.11, 8), starsteelArmorMat);
  rearFlare.rotation.x = Math.PI / 2;
  rearFlare.position.set(0, 0.08, 0.43);
  group.add(rearFlare);

  const rearVortexRing = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.015, 6, 12), novaRoseMat);
  rearVortexRing.position.set(0, 0.08, 0.47);
  group.add(rearVortexRing);

  // Upper & Lower Armored Spine Bridges spanning across the open reactor chamber
  const topSpine = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.055, 0.94), starsteelArmorMat);
  topSpine.position.set(0, 0.195, -0.15);
  group.add(topSpine);

  const topPlasmaRail = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.022, 0.88), hyperVioletMat);
  topPlasmaRail.position.set(0, 0.228, -0.16);
  group.add(topPlasmaRail);

  const botSpine = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.052, 0.88), obsidianVoidMat);
  botSpine.position.set(0, -0.025, -0.12);
  group.add(botSpine);

  const botAccent = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.022, 0.78), novaRoseMat);
  botAccent.position.set(0, -0.052, -0.14);
  group.add(botAccent);

  // Side Reactor Struts framing the Black-Hole Chamber
  [-0.12, 0.12].forEach((sx) => {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.07, 0.34), ultravioletTrimMat);
    strut.position.set(sx, 0.08, -0.02);
    group.add(strut);

    const vein = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.022, 0.3), quasarLavenderMat);
    vein.position.set(sx * 1.12, 0.08, -0.02);
    group.add(vein);
  });

  // Front Armored Barrel Sleeve (encasing forward propulsion section)
  const frontTube = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.118, 0.36, 8), obsidianVoidMat);
  frontTube.rotation.x = Math.PI / 2;
  frontTube.position.set(0, 0.08, -0.36);
  group.add(frontTube);

  const collarRing = new THREE.Mesh(new THREE.CylinderGeometry(0.136, 0.124, 0.08, 8), starsteelArmorMat);
  collarRing.rotation.x = Math.PI / 2;
  collarRing.position.set(0, 0.08, -0.2);
  group.add(collarRing);

  // --- Shoulder Rest & Ergonomic Plasma Foregrip ---
  const shoulderRest = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.075, 0.24), obsidianVoidMat);
  shoulderRest.position.set(0, -0.068, 0.14);
  group.add(shoulderRest);

  const shoulderPad = new THREE.Mesh(new THREE.BoxGeometry(0.156, 0.025, 0.2), ultravioletTrimMat);
  shoulderPad.position.set(0, -0.105, 0.14);
  group.add(shoulderPad);

  const foregrip = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.175, 0.078), obsidianVoidMat);
  foregrip.position.set(0, -0.12, -0.28);
  foregrip.rotation.x = 0.24;
  group.add(foregrip);

  const gripStripe = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.11, 0.028), hyperVioletMat);
  gripStripe.position.set(0, -0.12, -0.28);
  gripStripe.rotation.x = 0.24;
  group.add(gripStripe);

  // --- Exposed Mini Black-Hole Singularity Core & 3 Counter-Tilted Gyro Rings ---
  const blackHoleCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.062, 1), blackHoleMat);
  blackHoleCore.position.set(0, 0.08, -0.02);
  group.add(blackHoleCore);

  const gyroRings: THREE.Mesh[] = [];
  const ringSpecs = [
    { r: 0.095, tube: 0.011, mat: quasarLavenderMat, rx: 0.6, ry: 0.2 },
    { r: 0.118, tube: 0.012, mat: novaRoseMat, rx: -0.5, ry: 0.9 },
    { r: 0.138, tube: 0.011, mat: hyperVioletMat, rx: 1.1, ry: -0.5 },
  ];
  ringSpecs.forEach((sp) => {
    const gr = new THREE.Mesh(new THREE.TorusGeometry(sp.r, sp.tube, 6, 16), sp.mat);
    gr.position.copy(blackHoleCore.position);
    gr.rotation.set(sp.rx, sp.ry, 0);
    group.add(gr);
    gyroRings.push(gr);
  });

  // --- Visible Loaded Cosmic Singularity Warhead in Front Chamber ---
  const warheadGroup = new THREE.Group();
  warheadGroup.position.set(0, 0.08, -0.52);

  const whBody = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.058, 0.18, 8), ultravioletTrimMat);
  whBody.rotation.x = Math.PI / 2;
  warheadGroup.add(whBody);

  const whNose = new THREE.Mesh(new THREE.ConeGeometry(0.064, 0.14, 8), novaRoseMat);
  whNose.rotation.x = -Math.PI / 2;
  whNose.position.z = -0.15;
  warheadGroup.add(whNose);

  const whHalo = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.01, 5, 12), quasarLavenderMat);
  whHalo.position.z = -0.05;
  warheadGroup.add(whHalo);

  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.048, 0.09), hyperVioletMat);
    fin.position.set(Math.cos(ang) * 0.062, Math.sin(ang) * 0.062, 0.04);
    fin.rotation.z = ang + Math.PI / 2;
    warheadGroup.add(fin);
  }
  group.add(warheadGroup);

  // --- Twin Split Gravity Containment Mandibles flanking Barrel Mouth ---
  const createMandible = (side: -1 | 1) => {
    const claw = new THREE.Group();
    claw.position.set(side * 0.14, 0.08, -0.56);

    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.095, 0.38), starsteelArmorMat);
    claw.add(blade);

    const plasmaEdge = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.034, 0.42), novaRoseMat);
    plasmaEdge.position.set(side * 0.016, 0, -0.04);
    claw.add(plasmaEdge);

    const prong = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.16, 4), quasarLavenderMat);
    prong.rotation.x = -Math.PI / 2;
    prong.position.set(side * 0.01, 0, -0.26);
    claw.add(prong);

    return claw;
  };
  const leftClaw = createMandible(-1);
  const rightClaw = createMandible(1);
  group.add(leftClaw, rightClaw);

  // --- 4 Revolving Orbital Stabilizer Pylons around Barrel ---
  const orbitPylons = new THREE.Group();
  orbitPylons.position.set(0, 0.08, -0.36);
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const pylon = new THREE.Group();
    pylon.position.set(Math.cos(ang) * 0.155, Math.sin(ang) * 0.155, 0);
    pylon.rotation.z = ang;

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.028, 0.24), starsteelArmorMat);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.28), i % 2 === 0 ? hyperVioletMat : novaRoseMat);
    tip.position.x = 0.022;
    pylon.add(arm, tip);
    orbitPylons.add(pylon);
  }
  group.add(orbitPylons);

  // --- Twin Counter-Spinning Muzzle Vortex Rings ---
  const muzzleVortexRings: THREE.Mesh[] = [];
  [-0.71, -0.77].forEach((rz, i) => {
    const mr = new THREE.Mesh(
      new THREE.TorusGeometry(0.145 - i * 0.022, 0.012, 5, 8),
      i === 0 ? hyperVioletMat : quasarLavenderMat
    );
    mr.position.set(0, 0.08, rz);
    group.add(mr);
    muzzleVortexRings.push(mr);
  });

  // --- Side Ballistic Holographic Rangefinder Pod ---
  const sightArm = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.036, 0.14), obsidianVoidMat);
  sightArm.position.set(0.125, 0.16, -0.14);
  group.add(sightArm);

  const sightPod = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.072, 0.15), starsteelArmorMat);
  sightPod.position.set(0.168, 0.16, -0.14);
  group.add(sightPod);

  const holoRings: THREE.Mesh[] = [];
  const hr1 = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.007, 4, 8), hyperVioletMat);
  hr1.position.set(0.168, 0.16, -0.225);
  const hr2 = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.005, 4, 6), novaRoseMat);
  hr2.position.set(0.168, 0.16, -0.228);
  group.add(hr1, hr2);
  holoRings.push(hr1, hr2);

  const holoChevron = new THREE.Mesh(new THREE.OctahedronGeometry(0.016, 0), quasarLavenderMat);
  holoChevron.position.set(0.168, 0.215, -0.14);
  group.add(holoChevron);

  // --- Living Front Plasma Plume & Rear Backblast Thruster Flame ---
  const muzzlePlume = new THREE.Group();
  muzzlePlume.position.set(0, 0.08, -0.78);
  const mpOutGeo = new THREE.ConeGeometry(0.088, 0.26, 7);
  mpOutGeo.rotateX(-Math.PI / 2);
  mpOutGeo.translate(0, 0, -0.13);
  const mpInGeo = new THREE.ConeGeometry(0.045, 0.18, 6);
  mpInGeo.rotateX(-Math.PI / 2);
  mpInGeo.translate(0, 0, -0.09);
  muzzlePlume.add(
    new THREE.Mesh(mpOutGeo, hyperVioletMat),
    new THREE.Mesh(mpInGeo, quasarLavenderMat)
  );
  group.add(muzzlePlume);

  const rearExhaustPlume = new THREE.Group();
  rearExhaustPlume.position.set(0, 0.08, 0.47);
  const rpOutGeo = new THREE.ConeGeometry(0.1, 0.34, 7);
  rpOutGeo.rotateX(Math.PI / 2);
  rpOutGeo.translate(0, 0, 0.17);
  const rpMidGeo = new THREE.ConeGeometry(0.06, 0.25, 6);
  rpMidGeo.rotateX(Math.PI / 2);
  rpMidGeo.translate(0, 0, 0.125);
  const rpInGeo = new THREE.ConeGeometry(0.032, 0.17, 5);
  rpInGeo.rotateX(Math.PI / 2);
  rpInGeo.translate(0, 0, 0.085);
  rearExhaustPlume.add(
    new THREE.Mesh(rpOutGeo, hyperVioletMat),
    new THREE.Mesh(rpMidGeo, novaRoseMat),
    new THREE.Mesh(rpInGeo, quasarLavenderMat)
  );
  group.add(rearExhaustPlume);

  // --- 3 Crackling Hyper-Violet Gravity Lightning Arcs ---
  const plasmaArcs: THREE.Mesh[] = [];
  const arcGeo = new THREE.BoxGeometry(0.01, 0.085, 0.16);
  [-0.02, -0.38, -0.66].forEach((az) => {
    const arc = new THREE.Mesh(arcGeo, novaRoseMat);
    arc.position.set(0, 0.08, az);
    group.add(arc);
    plasmaArcs.push(arc);
  });

  // --- 6 Orbiting Event-Horizon Shards ---
  const gravityShards: LegendaryRocketRig['gravityShards'] = [];
  const shardGeo = new THREE.OctahedronGeometry(0.02, 0);
  for (let i = 0; i < 6; i++) {
    const mesh = new THREE.Mesh(
      shardGeo,
      i % 3 === 0 ? quasarLavenderMat : i % 2 === 0 ? novaRoseMat : hyperVioletMat
    );
    group.add(mesh);
    gravityShards.push({
      mesh,
      phase: (i / 6) * Math.PI * 2,
      zPos: -0.02 - i * 0.12,
      radius: 0.165 + (i % 2) * 0.03,
      speed: 2.1 + (i % 3) * 0.45,
    });
  }

  const muzzleMarker = new THREE.Object3D();
  muzzleMarker.position.set(0, 0.08, -0.8);
  muzzleMarker.name = 'muzzle';
  group.add(muzzleMarker);

  const rig: LegendaryRocketRig = {
    blackHoleCore,
    gyroRings,
    warheadGroup,
    leftClaw,
    rightClaw,
    orbitPylons,
    muzzleVortexRings,
    rearExhaustPlume,
    muzzlePlume,
    holoRings,
    holoChevron,
    plasmaArcs,
    gravityShards,
    hyperVioletMat,
    novaRoseMat,
    quasarLavenderMat,
    starsteelArmorMat,
    currentSingularity: 0,
    fireKick: 0,
    pulsePhase: 0,
  };
  group.userData.legendaryRocketRig = rig;

  return group;
}

/**
 * Creates clean geometric weapon models with a single solid color.
 * Supports Prism event skin (rifle), Inferno Wyrm Legendary skin (rifle),
 * Neon Venom Legendary skin (pistol), Frostborne Leviathan Legendary skin (shotgun),
 * Singularity Engine Legendary skin (rocket), and Celestial Sovereign Legendary skin (sniper).
 */
export function createWeaponModel(
  type: WeaponType,
  prismSkin: boolean = false,
  legendaryAwpSkin: boolean = false,
  legendaryRifleSkin: boolean = false,
  legendaryPistolSkin: boolean = false,
  legendaryShotgunSkin: boolean = false,
  legendaryRocketSkin: boolean = false
): THREE.Group {
  if (type === 'sniper' && legendaryAwpSkin) {
    return createLegendaryAwpModel();
  }
  if (type === 'rifle' && legendaryRifleSkin) {
    return createLegendaryRifleModel();
  }
  if (type === 'pistol' && legendaryPistolSkin) {
    return createLegendaryPistolModel();
  }
  if (type === 'shotgun' && legendaryShotgunSkin) {
    return createLegendaryShotgunModel();
  }
  if (type === 'rocket' && legendaryRocketSkin) {
    return createLegendaryRocketModel();
  }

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
