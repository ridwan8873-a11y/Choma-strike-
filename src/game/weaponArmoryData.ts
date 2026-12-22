import { WeaponType } from '../types/game';
import { EventState } from './eventSystem';
import { WEAPON_CONFIGS } from './weapons';

export type ArmoryCategory = 'all' | WeaponType;

export interface WeaponSkinDef {
  id: string;
  weaponType: WeaponType;
  name: string;
  rarity: 'common' | 'epic' | 'legendary';
  style: 'default' | 'prism' | 'legendary';
  description: string;
  accentGradient: string;
}

export const ARMORY_CATEGORIES: { id: ArmoryCategory; label: string }[] = [
  { id: 'all', label: 'ALL' },
  { id: 'rifle', label: 'RIFLE' },
  { id: 'pistol', label: 'PISTOL' },
  { id: 'shotgun', label: 'SHOTGUN' },
  { id: 'sniper', label: 'SNIPER' },
  { id: 'rocket', label: 'ROCKET' },
];

export const WEAPON_TYPE_LABEL: Record<WeaponType, string> = {
  rifle: 'ASSAULT RIFLE',
  pistol: 'SIDEARM PISTOL',
  shotgun: 'COMBAT SHOTGUN',
  sniper: 'SNIPER RIFLE',
  rocket: 'ROCKET LAUNCHER',
};

export const WEAPON_ARMORY_ORDER: WeaponType[] = [
  'rifle',
  'pistol',
  'shotgun',
  'sniper',
  'rocket',
];

export const WEAPON_SKIN_CATALOG: Record<WeaponType, WeaponSkinDef[]> = {
  rifle: [
    {
      id: 'wep_pulse4_default',
      weaponType: 'rifle',
      name: 'Pulse-4 Standard',
      rarity: 'common',
      style: 'default',
      description: 'Clean tactical cyan-steel finish.',
      accentGradient: 'linear-gradient(90deg, #1e293b 0%, #00E5FF 100%)',
    },
    {
      id: 'wep_prism_pulse4',
      weaponType: 'rifle',
      name: 'Prism Pulse-4',
      rarity: 'epic',
      style: 'prism',
      description: 'Iridescent magenta-cyan spectrum finish.',
      accentGradient: 'linear-gradient(90deg, #22d3ee 0%, #a855f7 55%, #ec4899 100%)',
    },
    {
      id: 'wep_rifle_inferno',
      weaponType: 'rifle',
      name: 'Inferno Wyrm',
      rarity: 'legendary',
      style: 'legendary',
      description: 'Volcanic dragon rifle with magma core & fire VFX.',
      accentGradient: 'linear-gradient(90deg, #111018 0%, #dc2626 40%, #f97316 75%, #facc15 100%)',
    },
  ],
  pistol: [
    {
      id: 'std_pistol',
      weaponType: 'pistol',
      name: 'Stinger Standard',
      rarity: 'common',
      style: 'default',
      description: 'Standard high-contrast electric lime sidearm.',
      accentGradient: 'linear-gradient(90deg, #1e293b 0%, #A3FF00 100%)',
    },
    {
      id: 'wep_pistol_venom',
      weaponType: 'pistol',
      name: 'Neon Venom',
      rarity: 'legendary',
      style: 'legendary',
      description: 'Bio-cyber viper pistol with toxic emerald core.',
      accentGradient: 'linear-gradient(90deg, #0c1614 0%, #10b981 40%, #84cc16 75%, #a855f7 100%)',
    },
  ],
  shotgun: [
    {
      id: 'std_shotgun',
      weaponType: 'shotgun',
      name: 'Scatter-9 Standard',
      rarity: 'common',
      style: 'default',
      description: 'Reliable heavy blaze-orange pump shotgun.',
      accentGradient: 'linear-gradient(90deg, #1e293b 0%, #FF6B00 100%)',
    },
    {
      id: 'wep_shotgun_frost',
      weaponType: 'shotgun',
      name: 'Frostborne Leviathan',
      rarity: 'legendary',
      style: 'legendary',
      description: 'Cryo crystal shotgun with blizzard blast VFX.',
      accentGradient: 'linear-gradient(90deg, #082f49 0%, #0284c7 40%, #67e8f9 75%, #818cf8 100%)',
    },
  ],
  sniper: [
    {
      id: 'std_sniper',
      weaponType: 'sniper',
      name: 'Apex Vector Standard',
      rarity: 'common',
      style: 'default',
      description: 'Long-range emerald precision bolt-action rifle.',
      accentGradient: 'linear-gradient(90deg, #1e293b 0%, #00FF66 100%)',
    },
    {
      id: 'wep_awp_sovereign',
      weaponType: 'sniper',
      name: 'Celestial Sovereign',
      rarity: 'legendary',
      style: 'legendary',
      description: 'Transforming railgun sniper with golden wings & 8x royal scope.',
      accentGradient: 'linear-gradient(90deg, #0b1020 0%, #fbbf24 40%, #06b6d4 75%, #d946ef 100%)',
    },
  ],
  rocket: [
    {
      id: 'std_rocket',
      weaponType: 'rocket',
      name: 'Nova-X Standard',
      rarity: 'common',
      style: 'default',
      description: 'High-impact crimson shoulder-fired rocket launcher.',
      accentGradient: 'linear-gradient(90deg, #1e293b 0%, #FF007F 100%)',
    },
    {
      id: 'wep_rocket_singularity',
      weaponType: 'rocket',
      name: 'Singularity Engine',
      rarity: 'legendary',
      style: 'legendary',
      description: 'Cosmic gravity-ring launcher firing supernova warheads.',
      accentGradient: 'linear-gradient(90deg, #0a071a 0%, #7c3aed 40%, #f43f5e 75%, #f5d0fe 100%)',
    },
  ],
};

export function isWeaponOwned(_state: EventState, weapon: WeaponType): boolean {
  // All 5 core weapons in WEAPON_CONFIGS are usable in-match via hotbar/swap
  return Boolean(WEAPON_CONFIGS[weapon]);
}

export function isWeaponSkinOwned(state: EventState, skinId: string): boolean {
  if (
    skinId === 'wep_pulse4_default' ||
    skinId === 'std_pistol' ||
    skinId === 'std_shotgun' ||
    skinId === 'std_sniper' ||
    skinId === 'std_rocket'
  ) {
    return true;
  }
  if (skinId === 'wep_prism_pulse4') {
    return state.unlockedPrismSkin || state.ownedShopItems.includes('wep_prism_pulse4');
  }
  if (skinId === 'wep_rifle_inferno') {
    return state.unlockedLegendaryRifle || state.ownedShopItems.includes('wep_rifle_inferno');
  }
  if (skinId === 'wep_pistol_venom') {
    return state.unlockedLegendaryPistol || state.ownedShopItems.includes('wep_pistol_venom');
  }
  if (skinId === 'wep_shotgun_frost') {
    return state.unlockedLegendaryShotgun || state.ownedShopItems.includes('wep_shotgun_frost');
  }
  if (skinId === 'wep_awp_sovereign') {
    return state.unlockedLegendaryAwp || state.ownedShopItems.includes('wep_awp_sovereign');
  }
  if (skinId === 'wep_rocket_singularity') {
    return state.unlockedLegendaryRocket || state.ownedShopItems.includes('wep_rocket_singularity');
  }
  return state.ownedShopItems.includes(skinId);
}

export function getOwnedSkinsForWeapon(
  state: EventState,
  weapon: WeaponType
): WeaponSkinDef[] {
  return WEAPON_SKIN_CATALOG[weapon].filter((s) => isWeaponSkinOwned(state, s.id));
}

export function getActiveWeaponSkin(state: EventState, weapon: WeaponType): WeaponSkinDef {
  const list = WEAPON_SKIN_CATALOG[weapon];
  if (weapon === 'rifle') {
    if (state.equippedLegendaryRifle && isWeaponSkinOwned(state, 'wep_rifle_inferno')) {
      return list.find((s) => s.id === 'wep_rifle_inferno') || list[0];
    }
    if (state.equippedPrismSkin && isWeaponSkinOwned(state, 'wep_prism_pulse4')) {
      return list.find((s) => s.id === 'wep_prism_pulse4') || list[0];
    }
    return list[0];
  }
  if (weapon === 'pistol' && state.equippedLegendaryPistol && isWeaponSkinOwned(state, 'wep_pistol_venom')) {
    return list.find((s) => s.id === 'wep_pistol_venom') || list[0];
  }
  if (weapon === 'shotgun' && state.equippedLegendaryShotgun && isWeaponSkinOwned(state, 'wep_shotgun_frost')) {
    return list.find((s) => s.id === 'wep_shotgun_frost') || list[0];
  }
  if (weapon === 'sniper' && state.equippedLegendaryAwp && isWeaponSkinOwned(state, 'wep_awp_sovereign')) {
    return list.find((s) => s.id === 'wep_awp_sovereign') || list[0];
  }
  if (weapon === 'rocket' && state.equippedLegendaryRocket && isWeaponSkinOwned(state, 'wep_rocket_singularity')) {
    return list.find((s) => s.id === 'wep_rocket_singularity') || list[0];
  }
  return list[0];
}

export function countOwnedWeapons(state: EventState): { owned: number; total: number } {
  const total = WEAPON_ARMORY_ORDER.length;
  const owned = WEAPON_ARMORY_ORDER.filter((w) => isWeaponOwned(state, w)).length;
  return { owned, total };
}

export function countOwnedWeaponSkins(state: EventState): { owned: number; total: number } {
  const allSkins = Object.values(WEAPON_SKIN_CATALOG).flat();
  const owned = allSkins.filter((s) => isWeaponSkinOwned(state, s.id)).length;
  return { owned, total: allSkins.length };
}

export interface WeaponStatRow {
  key: 'damage' | 'fireRate' | 'accuracy' | 'range' | 'recoil' | 'magazine';
  percent: number;
  display: string;
}

/**
 * Computes real weapon statistics directly from WEAPON_CONFIGS (zero random values).
 */
export function getRealWeaponStats(weapon: WeaponType): WeaponStatRow[] {
  const cfg = WEAPON_CONFIGS[weapon];
  const totalDmg = cfg.damage * cfg.pelletCount;

  // Normalized against real maximums across WEAPON_CONFIGS
  const damagePct = Math.min(100, Math.max(8, Math.round((totalDmg / 140) * 100)));
  const fireRatePct = Math.min(100, Math.max(8, Math.round((cfg.fireRate / 10) * 100)));
  // Lower spread = higher accuracy (spread ranges from 0.002 sniper up to 0.085 shotgun)
  const accuracyScore = Math.max(0, 1 - cfg.spread / 0.095);
  const accuracyPct = Math.min(100, Math.max(12, Math.round(accuracyScore * 100)));
  const rangePct = Math.min(100, Math.max(10, Math.round((cfg.range / 220) * 100)));
  // Lower recoilKick.pitch = higher stability / recoil control (pitch ranges 0.025..0.16)
  const recoilControl = Math.max(0, 1 - (cfg.recoilKick.pitch - 0.02) / 0.16);
  const recoilPct = Math.min(100, Math.max(15, Math.round(recoilControl * 100)));
  const magPct = Math.min(100, Math.max(10, Math.round((cfg.magSize / 30) * 100)));

  return [
    {
      key: 'damage',
      percent: damagePct,
      display: cfg.pelletCount > 1 ? `${cfg.damage}×${cfg.pelletCount} (${totalDmg})` : `${totalDmg}`,
    },
    {
      key: 'fireRate',
      percent: fireRatePct,
      display: `${cfg.fireRate}/s`,
    },
    {
      key: 'accuracy',
      percent: accuracyPct,
      display: `${accuracyPct}%`,
    },
    {
      key: 'range',
      percent: rangePct,
      display: `${cfg.range}m`,
    },
    {
      key: 'recoil',
      percent: recoilPct,
      display: `${recoilPct}%`,
    },
    {
      key: 'magazine',
      percent: magPct,
      display: `${cfg.magSize}`,
    },
  ];
}
