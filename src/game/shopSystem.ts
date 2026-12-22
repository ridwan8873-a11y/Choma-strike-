import { CharacterSkinId, WeaponType } from '../types/game';
import { EventState, loadEventState, saveEventState } from './eventSystem';

export type ShopCategory = 'skins' | 'weapons' | 'bundles' | 'featured' | 'currency';
export type ShopRarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface ShopItemDef {
  id: string;
  name: string;
  previewTitle: string;
  category: Exclude<ShopCategory, 'currency' | 'featured'>;
  rarity: ShopRarity;
  price: number;
  description: string;
  featured?: boolean;
  isNew?: boolean;
  skinId?: CharacterSkinId;
  weaponType?: WeaponType;
  weaponStyle?:
    | 'default_rifle'
    | 'prism_rifle'
    | 'legendary_awp'
    | 'legendary_rifle'
    | 'legendary_pistol'
    | 'legendary_shotgun'
    | 'legendary_rocket';
  bundleIncludes?: string[];
}

export const SHOP_ITEMS: ShopItemDef[] = [
  // =========================================================
  // SKINS (Matches Reference 2 exact 8 skins + rarities)
  // =========================================================
  {
    id: 'skin_default',
    name: 'Default',
    previewTitle: 'Default Skin',
    category: 'skins',
    rarity: 'common',
    price: 0,
    description: 'Simple but cool!',
    skinId: 'default',
  },
  {
    id: 'skin_blue_soldier',
    name: 'Blue Soldier',
    previewTitle: 'Blue Soldier',
    category: 'skins',
    rarity: 'epic',
    price: 600,
    description: 'Cobalt tactical helmet with golden visor!',
    featured: true,
    isNew: true,
    skinId: 'blue_soldier',
  },
  {
    id: 'skin_white_storm',
    name: 'White Storm',
    previewTitle: 'White Storm',
    category: 'skins',
    rarity: 'rare',
    price: 350,
    description: 'Sleek white orbital trooper armor.',
    isNew: true,
    skinId: 'white_storm',
  },
  {
    id: 'skin_ninja_red',
    name: 'Ninja Red',
    previewTitle: 'Ninja Red',
    category: 'skins',
    rarity: 'epic',
    price: 650,
    description: 'Silent crimson shinobi ready for action.',
    featured: true,
    isNew: true,
    skinId: 'ninja_red',
  },
  {
    id: 'skin_king',
    name: 'King',
    previewTitle: 'Royal King',
    category: 'skins',
    rarity: 'legendary',
    price: 1200,
    description: 'Rule the arena with golden crown & royal cape!',
    featured: true,
    isNew: true,
    skinId: 'king',
  },
  {
    id: 'skin_camo_soldier',
    name: 'Camo Soldier',
    previewTitle: 'Camo Soldier',
    category: 'skins',
    rarity: 'rare',
    price: 400,
    description: 'Woodland tactical gear with combat goggles.',
    skinId: 'camo_soldier',
  },
  {
    id: 'skin_pumpkin',
    name: 'Pumpkin',
    previewTitle: 'Pumpkin King',
    category: 'skins',
    rarity: 'epic',
    price: 700,
    description: 'Spooky carved jack-o-lantern arena fighter!',
    featured: true,
    isNew: true,
    skinId: 'pumpkin',
  },
  {
    id: 'skin_astronaut',
    name: 'Astronaut',
    previewTitle: 'Space Astronaut',
    category: 'skins',
    rarity: 'rare',
    price: 450,
    description: 'Zero-gravity EVA suit built for high altitude.',
    skinId: 'astronaut',
  },

  // =========================================================
  // WEAPONS (Integrates Prism + All 5 Legendary Weapons)
  // =========================================================
  {
    id: 'wep_pulse4_default',
    name: 'Pulse-4 Standard',
    previewTitle: 'Pulse-4 Rifle',
    category: 'weapons',
    rarity: 'common',
    price: 0,
    description: 'Reliable rapid-fire assault rifle.',
    weaponType: 'rifle',
    weaponStyle: 'default_rifle',
  },
  {
    id: 'wep_prism_pulse4',
    name: 'Prism Pulse-4',
    previewTitle: 'Prism Pulse-4',
    category: 'weapons',
    rarity: 'epic',
    price: 550,
    description: 'Iridescent magenta-cyan spectrum rifle finish.',
    featured: true,
    isNew: true,
    weaponType: 'rifle',
    weaponStyle: 'prism_rifle',
  },
  {
    id: 'wep_rifle_inferno',
    name: 'Inferno Wyrm',
    previewTitle: 'PULSE-4 · Inferno Wyrm',
    category: 'weapons',
    rarity: 'legendary',
    price: 1400,
    description: 'Volcanic dragon rifle with magma core & fire breath.',
    featured: true,
    weaponType: 'rifle',
    weaponStyle: 'legendary_rifle',
  },
  {
    id: 'wep_awp_sovereign',
    name: 'Celestial AWP',
    previewTitle: 'AWP · Celestial Sovereign',
    category: 'weapons',
    rarity: 'legendary',
    price: 1600,
    description: 'Transforming railgun sniper with golden wings.',
    featured: true,
    weaponType: 'sniper',
    weaponStyle: 'legendary_awp',
  },
  {
    id: 'wep_pistol_venom',
    name: 'Neon Venom',
    previewTitle: 'STINGER · Neon Venom',
    category: 'weapons',
    rarity: 'legendary',
    price: 1200,
    description: 'Bio-cyber viper pistol with toxic emerald core.',
    weaponType: 'pistol',
    weaponStyle: 'legendary_pistol',
  },
  {
    id: 'wep_shotgun_frost',
    name: 'Frostborne',
    previewTitle: 'SCATTER-9 · Frostborne',
    category: 'weapons',
    rarity: 'legendary',
    price: 1300,
    description: 'Cryo crystal shotgun with blizzard blast VFX.',
    weaponType: 'shotgun',
    weaponStyle: 'legendary_shotgun',
  },
  {
    id: 'wep_rocket_singularity',
    name: 'Singularity Nova',
    previewTitle: 'NOVA-X · Singularity',
    category: 'weapons',
    rarity: 'legendary',
    price: 1500,
    description: 'Cosmic gravity-ring launcher firing supernova warheads.',
    weaponType: 'rocket',
    weaponStyle: 'legendary_rocket',
  },

  // =========================================================
  // BUNDLES (In-Game Coin Packs)
  // =========================================================
  {
    id: 'bundle_tactical',
    name: 'Tactical Duo',
    previewTitle: 'Tactical Duo Bundle',
    category: 'bundles',
    rarity: 'rare',
    price: 650,
    description: 'Includes Blue Soldier + Camo Soldier.',
    skinId: 'blue_soldier',
    bundleIncludes: ['skin_blue_soldier', 'skin_camo_soldier'],
  },
  {
    id: 'bundle_shadow_spook',
    name: 'Shadow & Spook',
    previewTitle: 'Shadow & Spook Pack',
    category: 'bundles',
    rarity: 'epic',
    price: 1150,
    description: 'Includes Ninja Red + Pumpkin skins.',
    featured: true,
    skinId: 'ninja_red',
    bundleIncludes: ['skin_ninja_red', 'skin_pumpkin'],
  },
  {
    id: 'bundle_royal_monarch',
    name: 'Royal Monarch',
    previewTitle: 'Royal Monarch Bundle',
    category: 'bundles',
    rarity: 'legendary',
    price: 1550,
    description: 'Includes Royal King skin + Prism Pulse-4!',
    featured: true,
    skinId: 'king',
    bundleIncludes: ['skin_king', 'wep_prism_pulse4'],
  },
];

export const RARITY_STYLE: Record<
  ShopRarity,
  {
    label: string;
    badgeBg: string;
    badgeText: string;
    border: string;
    cardBg: string;
    glow: string;
  }
> = {
  common: {
    label: 'COMMON',
    badgeBg: 'bg-slate-600',
    badgeText: 'text-slate-100',
    border: 'border-slate-300/60',
    cardBg: 'from-slate-500/75 via-slate-700/80 to-slate-900/90',
    glow: '',
  },
  rare: {
    label: 'RARE',
    badgeBg: 'bg-sky-500',
    badgeText: 'text-white',
    border: 'border-sky-400',
    cardBg: 'from-sky-500/75 via-blue-700/85 to-indigo-950/95',
    glow: 'shadow-[0_0_14px_rgba(56,189,248,0.3)]',
  },
  epic: {
    label: 'EPIC',
    badgeBg: 'bg-purple-500',
    badgeText: 'text-white',
    border: 'border-purple-400',
    cardBg: 'from-purple-500/75 via-violet-700/85 to-indigo-950/95',
    glow: 'shadow-[0_0_18px_rgba(168,85,247,0.45)]',
  },
  legendary: {
    label: 'LEGENDARY',
    badgeBg: 'bg-amber-400',
    badgeText: 'text-slate-950',
    border: 'border-amber-300',
    cardBg: 'from-amber-400/85 via-orange-600/85 to-amber-950/95',
    glow: 'shadow-[0_0_22px_rgba(250,204,21,0.55)]',
  },
};

export function isShopItemOwned(state: EventState, item: ShopItemDef): boolean {
  if (item.id === 'skin_default' || item.id === 'wep_pulse4_default') return true;
  if (item.bundleIncludes && item.bundleIncludes.length > 0) {
    return item.bundleIncludes.every((childId) => {
      const child = SHOP_ITEMS.find((i) => i.id === childId);
      return child ? isShopItemOwned(state, child) : state.ownedShopItems.includes(childId);
    });
  }
  if (item.id === 'wep_prism_pulse4' && state.unlockedPrismSkin) return true;
  if (item.id === 'wep_awp_sovereign' && state.unlockedLegendaryAwp) return true;
  if (item.id === 'wep_rifle_inferno' && state.unlockedLegendaryRifle) return true;
  if (item.id === 'wep_pistol_venom' && state.unlockedLegendaryPistol) return true;
  if (item.id === 'wep_shotgun_frost' && state.unlockedLegendaryShotgun) return true;
  if (item.id === 'wep_rocket_singularity' && state.unlockedLegendaryRocket) return true;
  return state.ownedShopItems.includes(item.id);
}

export function isShopItemEquipped(state: EventState, item: ShopItemDef): boolean {
  if (item.category === 'skins' && item.skinId) {
    return (state.equippedCharacterSkin || 'default') === item.skinId;
  }
  if (item.category === 'weapons') {
    if (item.id === 'wep_prism_pulse4') return state.equippedPrismSkin;
    if (item.id === 'wep_awp_sovereign') return state.equippedLegendaryAwp;
    if (item.id === 'wep_rifle_inferno') return state.equippedLegendaryRifle;
    if (item.id === 'wep_pistol_venom') return state.equippedLegendaryPistol;
    if (item.id === 'wep_shotgun_frost') return state.equippedLegendaryShotgun;
    if (item.id === 'wep_rocket_singularity') return state.equippedLegendaryRocket;
    if (item.id === 'wep_pulse4_default') {
      return !state.equippedPrismSkin && !state.equippedLegendaryRifle;
    }
    return state.equippedShopWeaponId === item.id;
  }
  if (item.category === 'bundles' && item.skinId) {
    return isShopItemOwned(state, item) && state.equippedCharacterSkin === item.skinId;
  }
  return false;
}

export function getUnseenShopCount(state: EventState): number {
  const seenSet = new Set(state.seenShopItems || []);
  return SHOP_ITEMS.filter((it) => it.isNew && !seenSet.has(it.id) && !isShopItemOwned(state, it))
    .length;
}

export function markAllShopItemsSeen(): EventState {
  const current = loadEventState();
  const nextIds = Array.from(new Set([...(current.seenShopItems || []), ...SHOP_ITEMS.map((i) => i.id)]));
  const next: EventState = { ...current, seenShopItems: nextIds };
  saveEventState(next);
  return next;
}

function applyUnlockToState(state: EventState, itemId: string): EventState {
  const nextOwned = state.ownedShopItems.includes(itemId)
    ? state.ownedShopItems
    : [...state.ownedShopItems, itemId];
  const updated: EventState = { ...state, ownedShopItems: nextOwned };

  if (itemId === 'wep_prism_pulse4') updated.unlockedPrismSkin = true;
  if (itemId === 'wep_awp_sovereign') updated.unlockedLegendaryAwp = true;
  if (itemId === 'wep_rifle_inferno') updated.unlockedLegendaryRifle = true;
  if (itemId === 'wep_pistol_venom') updated.unlockedLegendaryPistol = true;
  if (itemId === 'wep_shotgun_frost') updated.unlockedLegendaryShotgun = true;
  if (itemId === 'wep_rocket_singularity') updated.unlockedLegendaryRocket = true;
  if (itemId === 'skin_king') updated.unlockedColorKing = true;

  return updated;
}

export function purchaseShopItem(itemId: string): {
  ok: boolean;
  reason?: 'not_found' | 'already_owned' | 'not_enough_coins';
  state: EventState;
} {
  const current = loadEventState();
  const item = SHOP_ITEMS.find((i) => i.id === itemId);
  if (!item) return { ok: false, reason: 'not_found', state: current };
  if (isShopItemOwned(current, item)) {
    return { ok: false, reason: 'already_owned', state: current };
  }
  if (current.coins < item.price) {
    return { ok: false, reason: 'not_enough_coins', state: current };
  }

  let next: EventState = {
    ...current,
    coins: current.coins - item.price,
  };

  next = applyUnlockToState(next, item.id);
  if (item.bundleIncludes) {
    for (const childId of item.bundleIncludes) {
      next = applyUnlockToState(next, childId);
    }
  }

  // Auto-equip newly purchased skin neatly? Let's leave manual EQUIP or let user click EQUIP right away!
  saveEventState(next);
  return { ok: true, state: next };
}

export function equipShopItem(itemId: string): EventState {
  const current = loadEventState();
  const item = SHOP_ITEMS.find((i) => i.id === itemId);
  if (!item || !isShopItemOwned(current, item)) return current;

  const next: EventState = { ...current };

  if (item.skinId) {
    next.equippedCharacterSkin = item.skinId;
    if (item.skinId !== 'king') {
      next.equippedColorKing = false;
    }
  }

  if (item.category === 'weapons') {
    next.equippedShopWeaponId = item.id;
    if (item.id === 'wep_pulse4_default') {
      next.equippedPrismSkin = false;
      next.equippedLegendaryRifle = false;
    } else if (item.id === 'wep_prism_pulse4') {
      next.equippedPrismSkin = true;
      next.equippedLegendaryRifle = false;
    } else if (item.id === 'wep_rifle_inferno') {
      next.equippedLegendaryRifle = true;
      next.equippedPrismSkin = false;
    } else if (item.id === 'wep_awp_sovereign') {
      next.equippedLegendaryAwp = true;
    } else if (item.id === 'wep_pistol_venom') {
      next.equippedLegendaryPistol = true;
    } else if (item.id === 'wep_shotgun_frost') {
      next.equippedLegendaryShotgun = true;
    } else if (item.id === 'wep_rocket_singularity') {
      next.equippedLegendaryRocket = true;
    }
  }

  if (item.bundleIncludes?.includes('wep_prism_pulse4')) {
    next.unlockedPrismSkin = true;
    next.equippedPrismSkin = true;
    next.equippedLegendaryRifle = false;
  }

  saveEventState(next);
  return next;
}

export interface TopUpPackage {
  id: string;
  name: string;
  coins: number;
  bonusCoins?: number;
  priceIdr: number;
  priceFormatted: string;
  badge?: string;
  badgeColor?: string;
  popular?: boolean;
  description: string;
}

export const DANA_PAYMENT_CONFIG = {
  accountNumber: '083822338448',
  accountName: 'CHROMA STRIKE STORE / RIDWAN',
  providerName: 'DANA (Dompet Digital)',
  providerLogoColor: '#118EEA',
};

export const TOPUP_PACKAGES: TopUpPackage[] = [
  {
    id: 'topup_300',
    name: 'Paket Pemula',
    coins: 300,
    priceIdr: 5000,
    priceFormatted: 'Rp 5.000',
    badge: 'HEMAT',
    badgeColor: 'bg-emerald-500 text-white',
    description: 'Cukup untuk beli skin Rare favorit kamu.',
  },
  {
    id: 'topup_800',
    name: 'Paket Prajurit',
    coins: 800,
    bonusCoins: 50,
    priceIdr: 12000,
    priceFormatted: 'Rp 12.000',
    badge: '+50 BONUS',
    badgeColor: 'bg-sky-500 text-white',
    description: 'Cukup untuk beli skin karakter / senjata Epic.',
  },
  {
    id: 'topup_2000',
    name: 'Paket Komandan',
    coins: 2000,
    bonusCoins: 200,
    priceIdr: 29000,
    priceFormatted: 'Rp 29.000',
    badge: 'BEST VALUE (POPULER)',
    badgeColor: 'bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 font-black',
    popular: true,
    description: 'Langsung bisa tebus 1 Skin/Senjata LEGENDARY + sisa koin!',
  },
  {
    id: 'topup_5000',
    name: 'Paket Sultan VIP',
    coins: 5000,
    bonusCoins: 750,
    priceIdr: 69000,
    priceFormatted: 'Rp 69.000',
    badge: 'EXTRA +750 BONUS',
    badgeColor: 'bg-gradient-to-r from-purple-500 to-pink-500 text-white',
    description: 'Borong semua bundle, skin Legendary, dan senjata eksklusif!',
  },
];

