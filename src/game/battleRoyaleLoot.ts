import * as THREE from 'three';
import {
  BackpackState,
  BRInventoryWeapon,
  LootCategory,
  LootItem,
  LootRarity,
  WeaponType,
} from '../types/game';
import { BR_LOOT_SPAWN_POINTS } from './battleRoyaleMap';
import { WEAPON_CONFIGS } from './weapons';

export interface RarityMeta {
  id: LootRarity;
  label: string;
  hex: string;
  num: number;
  bgClass: string;
  borderClass: string;
  damageMultiplier: number;
  fireRateMultiplier: number;
  spreadMultiplier: number;
  reloadMultiplier: number;
  weight: number;
}

export const LOOT_RARITIES: Record<LootRarity, RarityMeta> = {
  common: {
    id: 'common',
    label: 'COMMON',
    hex: '#CBD5E1',
    num: 0xcbd5e1,
    bgClass: 'bg-slate-600/80',
    borderClass: 'border-slate-400',
    damageMultiplier: 1.0,
    fireRateMultiplier: 1.0,
    spreadMultiplier: 1.05,
    reloadMultiplier: 1.05,
    weight: 42,
  },
  uncommon: {
    id: 'uncommon',
    label: 'UNCOMMON',
    hex: '#22C55E',
    num: 0x22c55e,
    bgClass: 'bg-emerald-600/80',
    borderClass: 'border-emerald-400',
    damageMultiplier: 1.08,
    fireRateMultiplier: 1.04,
    spreadMultiplier: 0.96,
    reloadMultiplier: 0.96,
    weight: 28,
  },
  rare: {
    id: 'rare',
    label: 'RARE',
    hex: '#38BDF8',
    num: 0x38bdf8,
    bgClass: 'bg-sky-600/80',
    borderClass: 'border-sky-400',
    damageMultiplier: 1.16,
    fireRateMultiplier: 1.08,
    spreadMultiplier: 0.88,
    reloadMultiplier: 0.9,
    weight: 17,
  },
  epic: {
    id: 'epic',
    label: 'EPIC',
    hex: '#A855F7',
    num: 0xa855f7,
    bgClass: 'bg-purple-600/80',
    borderClass: 'border-purple-400',
    damageMultiplier: 1.25,
    fireRateMultiplier: 1.12,
    spreadMultiplier: 0.8,
    reloadMultiplier: 0.84,
    weight: 9,
  },
  legendary: {
    id: 'legendary',
    label: 'LEGENDARY',
    hex: '#FACC15',
    num: 0xfacc15,
    bgClass: 'bg-amber-500/90',
    borderClass: 'border-yellow-300',
    damageMultiplier: 1.38,
    fireRateMultiplier: 1.16,
    spreadMultiplier: 0.72,
    reloadMultiplier: 0.78,
    weight: 4,
  },
};

export const RARITY_ORDER: LootRarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

export function createStarterBackpack(): BackpackState {
  return {
    maxSlots: 8,
    usedSlots: 0,
    weapons: [],
    activeWeaponIndex: -1,
    ammoReserve: {
      pistol: 0,
      rifle: 0,
      shotgun: 0,
      sniper: 0,
      rocket: 0,
    },
    medkits: 0,
    armorPlates: 0,
    grenades: 0,
  };
}

function rollRarity(boostHighTier = false): LootRarity {
  const total = RARITY_ORDER.reduce((sum, r) => {
    const base = LOOT_RARITIES[r].weight;
    return sum + (boostHighTier && (r === 'rare' || r === 'epic' || r === 'legendary') ? base * 2.2 : base);
  }, 0);
  let roll = Math.random() * total;
  for (const r of RARITY_ORDER) {
    const base = LOOT_RARITIES[r].weight;
    const w = boostHighTier && (r === 'rare' || r === 'epic' || r === 'legendary') ? base * 2.2 : base;
    roll -= w;
    if (roll <= 0) return r;
  }
  return 'common';
}

function buildWeaponLootFromCategory(category: 'assault_rifle' | 'smg' | 'shotgun' | 'sniper' | 'pistol', rarity: LootRarity): {
  name: string;
  weaponType: WeaponType;
} {
  if (category === 'smg') {
    // Reuses Pulse-4 weapon system as compact high-RoF SMG variant (no duplicate weapon engine)
    return { name: 'Pulse-4 SMG', weaponType: 'rifle' };
  }
  if (category === 'assault_rifle') {
    return { name: WEAPON_CONFIGS.rifle.name, weaponType: 'rifle' };
  }
  if (category === 'shotgun') {
    return { name: WEAPON_CONFIGS.shotgun.name, weaponType: 'shotgun' };
  }
  if (category === 'sniper') {
    return { name: WEAPON_CONFIGS.sniper.name, weaponType: 'sniper' };
  }
  return { name: WEAPON_CONFIGS.pistol.name, weaponType: 'pistol' };
}

export function createWeaponInventoryEntry(
  category: 'assault_rifle' | 'smg' | 'shotgun' | 'sniper' | 'pistol',
  rarity: LootRarity,
  id: string
): BRInventoryWeapon {
  const meta = LOOT_RARITIES[rarity];
  const base = buildWeaponLootFromCategory(category, rarity);
  const isSmg = category === 'smg';
  return {
    id,
    weaponType: base.weaponType,
    category,
    displayName: base.name,
    rarity,
    damageMultiplier: meta.damageMultiplier * (isSmg ? 0.86 : 1.0),
    fireRateMultiplier: meta.fireRateMultiplier * (isSmg ? 1.24 : 1.0),
    spreadMultiplier: meta.spreadMultiplier * (isSmg ? 1.12 : 1.0),
    reloadMultiplier: meta.reloadMultiplier * (isSmg ? 0.88 : 1.0),
  };
}

function generateLootItem(
  id: string,
  pos: [number, number, number],
  isContainer: boolean,
  guaranteedWeapon = false
): LootItem {
  const rarity = rollRarity(isContainer);
  const roll = Math.random();

  if (guaranteedWeapon || roll < 0.52) {
    // Weapon loot (reusing WEAPON_CONFIGS)
    const cats: ('assault_rifle' | 'smg' | 'shotgun' | 'sniper' | 'pistol')[] = [
      'assault_rifle',
      'smg',
      'shotgun',
      'sniper',
      'pistol',
    ];
    const cat = cats[Math.floor(Math.random() * cats.length)];
    const wInfo = buildWeaponLootFromCategory(cat, rarity);
    return {
      id,
      category: cat,
      name: wInfo.name,
      rarity,
      position: [...pos],
      quantity: 1,
      weaponType: wInfo.weaponType,
      isContainer,
      opened: false,
      pickedUp: false,
    };
  }

  if (roll < 0.68) {
    const ammoTypes: WeaponType[] = ['rifle', 'shotgun', 'sniper', 'pistol'];
    const wt = ammoTypes[Math.floor(Math.random() * ammoTypes.length)];
    const qty = wt === 'rifle' ? 45 : wt === 'pistol' ? 30 : wt === 'shotgun' ? 12 : 8;
    return {
      id,
      category: 'ammo',
      name: `${WEAPON_CONFIGS[wt].name} Ammo`,
      rarity: 'common',
      position: [...pos],
      quantity: isContainer ? Math.round(qty * 1.5) : qty,
      weaponType: wt,
      isContainer,
      opened: false,
      pickedUp: false,
    };
  }

  if (roll < 0.8) {
    return {
      id,
      category: 'medkit',
      name: 'Medkit',
      rarity: 'uncommon',
      position: [...pos],
      quantity: isContainer ? 2 : 1,
      isContainer,
      opened: false,
      pickedUp: false,
    };
  }

  if (roll < 0.91) {
    return {
      id,
      category: 'armor',
      name: 'Armor Plate',
      rarity: isContainer ? 'rare' : 'uncommon',
      position: [...pos],
      quantity: isContainer ? 2 : 1,
      isContainer,
      opened: false,
      pickedUp: false,
    };
  }

  return {
    id,
    category: 'grenade',
    name: 'Frag Grenade',
    rarity: 'rare',
    position: [...pos],
    quantity: isContainer ? 2 : 1,
    isContainer,
    opened: false,
    pickedUp: false,
  };
}

/**
 * Manages ground loot, loot containers, and pooled/shared low-poly 3D meshes for Battle Royale.
 */
export class BattleRoyaleLootManager {
  public items: LootItem[] = [];
  private group: THREE.Group;
  private itemMeshes = new Map<string, THREE.Object3D>();
  private ringMeshes = new Map<string, THREE.Mesh>();

  // Shared geometries for mobile GPU efficiency
  private crateGeo = new THREE.BoxGeometry(1.15, 0.72, 0.92);
  private weaponBoxGeo = new THREE.BoxGeometry(0.95, 0.28, 0.36);
  private ammoGeo = new THREE.BoxGeometry(0.62, 0.38, 0.48);
  private medkitGeo = new THREE.BoxGeometry(0.62, 0.46, 0.56);
  private armorGeo = new THREE.OctahedronGeometry(0.38, 0);
  private grenadeGeo = new THREE.SphereGeometry(0.24, 8, 6);
  private ringGeo = new THREE.RingGeometry(0.62, 0.78, 16);
  private beamGeo = new THREE.CylinderGeometry(0.08, 0.22, 6.5, 6, 1, true);
  private materials = new Map<string, THREE.MeshStandardMaterial>();
  private basicMats = new Map<number, THREE.MeshBasicMaterial>();
  private animTime = 0;

  constructor(private scene: THREE.Scene) {
    this.group = new THREE.Group();
    this.group.name = 'br_loot_group';
    this.ringGeo.rotateX(-Math.PI / 2);
    this.scene.add(this.group);
    this.spawnAllLoot();
  }

  private getStandardMat(color: number, emissive = 0x000000, emissiveIntensity = 0): THREE.MeshStandardMaterial {
    const key = `${color}_${emissive}_${emissiveIntensity}`;
    let m = this.materials.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color,
        emissive,
        emissiveIntensity,
        roughness: 0.45,
        metalness: 0.15,
      });
      this.materials.set(key, m);
    }
    return m;
  }

  private getRingMat(color: number): THREE.MeshBasicMaterial {
    let m = this.basicMats.get(color);
    if (!m) {
      m = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      });
      this.basicMats.set(color, m);
    }
    return m;
  }

  public spawnAllLoot(): void {
    this.clearMeshes();
    this.items = [];

    BR_LOOT_SPAWN_POINTS.forEach((sp, idx) => {
      const item = generateLootItem(
        `loot_${idx}`,
        sp.pos,
        Boolean(sp.isContainer),
        Boolean(sp.guaranteedWeapon)
      );
      this.items.push(item);
      this.createMeshForItem(item);
    });
  }

  private createMeshForItem(item: LootItem): void {
    const rarityMeta = LOOT_RARITIES[item.rarity];
    const holder = new THREE.Group();
    holder.position.set(item.position[0], item.position[1], item.position[2]);

    let body: THREE.Mesh;
    if (item.isContainer && !item.opened) {
      body = new THREE.Mesh(this.crateGeo, this.getStandardMat(0x1e3a8a, rarityMeta.num, 0.25));
      body.position.y = 0.36;
      const lidTrim = new THREE.Mesh(
        new THREE.BoxGeometry(1.18, 0.14, 0.96),
        this.getStandardMat(0xfacc15, 0xfacc15, 0.2)
      );
      lidTrim.position.y = 0.7;
      holder.add(lidTrim);
    } else if (item.category === 'ammo') {
      body = new THREE.Mesh(this.ammoGeo, this.getStandardMat(0x16a34a, 0x22c55e, 0.2));
      body.position.y = 0.45;
    } else if (item.category === 'medkit') {
      body = new THREE.Mesh(this.medkitGeo, this.getStandardMat(0xf8fafc, 0xef4444, 0.22));
      body.position.y = 0.48;
      const cross = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.12, 0.6),
        this.getStandardMat(0xef4444, 0xef4444, 0.4)
      );
      cross.position.y = 0.48;
      holder.add(cross);
    } else if (item.category === 'armor') {
      body = new THREE.Mesh(this.armorGeo, this.getStandardMat(0x0ea5e9, 0x38bdf8, 0.35));
      body.position.y = 0.56;
    } else if (item.category === 'grenade') {
      body = new THREE.Mesh(this.grenadeGeo, this.getStandardMat(0xf97316, 0xfacc15, 0.3));
      body.position.y = 0.48;
    } else {
      body = new THREE.Mesh(this.weaponBoxGeo, this.getStandardMat(0x0f172a, rarityMeta.num, 0.35));
      body.position.y = 0.55;
    }
    holder.add(body);

    const ring = new THREE.Mesh(this.ringGeo, this.getRingMat(rarityMeta.num));
    ring.position.y = 0.05;
    holder.add(ring);

    // Tall translucent rarity beacon for weapons & containers so they pop from the parachute
    if (isWeaponCategory(item.category) || item.isContainer) {
      const beamMat = new THREE.MeshBasicMaterial({
        color: rarityMeta.num,
        transparent: true,
        opacity: item.rarity === 'legendary' ? 0.36 : item.rarity === 'epic' ? 0.28 : 0.18,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const beam = new THREE.Mesh(this.beamGeo, beamMat);
      beam.position.y = 3.25;
      holder.add(beam);
    }

    this.group.add(holder);
    this.itemMeshes.set(item.id, holder);
    this.ringMeshes.set(item.id, ring);
  }

  public update(dt: number, playerX: number, playerZ: number): void {
    this.animTime += dt;
    const maxVisDistSq = 135 * 135;

    for (const item of this.items) {
      if (item.pickedUp) continue;
      const mesh = this.itemMeshes.get(item.id);
      if (!mesh) continue;
      const dx = item.position[0] - playerX;
      const dz = item.position[2] - playerZ;
      const distSq = dx * dx + dz * dz;
      const visible = distSq <= maxVisDistSq;
      mesh.visible = visible;
      if (visible && !item.isContainer) {
        mesh.rotation.y = this.animTime * 1.4;
      }
      if (visible) {
        const ring = this.ringMeshes.get(item.id);
        if (ring) {
          const pulse = 1 + Math.sin(this.animTime * 4 + item.position[0]) * 0.08;
          ring.scale.set(pulse, 1, pulse);
        }
      }
    }
  }

  public findNearestLoot(x: number, y: number, z: number, maxDist = 4.0): LootItem | null {
    let best: LootItem | null = null;
    let bestDistSq = maxDist * maxDist;
    for (const item of this.items) {
      if (item.pickedUp) continue;
      const dx = item.position[0] - x;
      const dy = item.position[1] - y;
      const dz = item.position[2] - z;
      if (Math.abs(dy) > 3.2) continue;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = item;
      }
    }
    return best;
  }

  public findNearbyLootDots(x: number, z: number, maxDist = 35): { x: number; z: number; color: string }[] {
    const out: { x: number; z: number; color: string }[] = [];
    const maxDistSq = maxDist * maxDist;
    for (const item of this.items) {
      if (item.pickedUp) continue;
      const dx = item.position[0] - x;
      const dz = item.position[2] - z;
      if (dx * dx + dz * dz <= maxDistSq) {
        out.push({
          x: item.position[0],
          z: item.position[2],
          color: LOOT_RARITIES[item.rarity].hex,
        });
      }
    }
    return out;
  }

  public pickupItem(id: string): LootItem | null {
    const item = this.items.find((i) => i.id === id && !i.pickedUp);
    if (!item) return null;
    item.pickedUp = true;
    if (item.isContainer) item.opened = true;
    const mesh = this.itemMeshes.get(id);
    if (mesh) {
      this.group.remove(mesh);
      this.itemMeshes.delete(id);
    }
    this.ringMeshes.delete(id);
    return item;
  }

  public dropWeapon(weapon: BRInventoryWeapon, x: number, y: number, z: number): LootItem {
    const id = `drop_${Date.now()}_${Math.floor(Math.random() * 999)}`;
    const item: LootItem = {
      id,
      category: weapon.category,
      name: weapon.displayName,
      rarity: weapon.rarity,
      position: [x, Math.max(0.4, y - 1.2), z],
      quantity: 1,
      weaponType: weapon.weaponType,
      isContainer: false,
      pickedUp: false,
    };
    this.items.push(item);
    this.createMeshForItem(item);
    return item;
  }

  private clearMeshes(): void {
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    this.itemMeshes.clear();
    this.ringMeshes.clear();
  }

  public dispose(): void {
    this.clearMeshes();
    this.scene.remove(this.group);
    this.crateGeo.dispose();
    this.weaponBoxGeo.dispose();
    this.ammoGeo.dispose();
    this.medkitGeo.dispose();
    this.armorGeo.dispose();
    this.grenadeGeo.dispose();
    this.ringGeo.dispose();
    this.beamGeo.dispose();
    this.materials.forEach((m) => m.dispose());
    this.materials.clear();
    this.basicMats.forEach((m) => m.dispose());
    this.basicMats.clear();
  }
}

export function isWeaponCategory(cat: LootCategory): cat is 'assault_rifle' | 'smg' | 'shotgun' | 'sniper' | 'pistol' {
  return (
    cat === 'assault_rifle' ||
    cat === 'smg' ||
    cat === 'shotgun' ||
    cat === 'sniper' ||
    cat === 'pistol'
  );
}
