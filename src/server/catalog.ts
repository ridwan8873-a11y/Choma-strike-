import { ProductType } from './types';

export interface ServerProduct {
  id: string;
  name: string;
  type: ProductType;
  priceIdr: number;
  priceUsd: number;
  rewardPayload: {
    coins?: number;
    itemId?: string;
    itemType?: 'skin' | 'weapon';
  };
}

export const SERVER_PRODUCTS: Record<string, ServerProduct> = {
  // Top-up coin packages
  topup_300: {
    id: 'topup_300',
    name: 'Paket Pemula (300 Koin)',
    type: 'coins',
    priceIdr: 5000,
    priceUsd: 0.35,
    rewardPayload: { coins: 300 },
  },
  topup_800: {
    id: 'topup_800',
    name: 'Paket Prajurit (800+50 Koin)',
    type: 'coins',
    priceIdr: 12000,
    priceUsd: 0.8,
    rewardPayload: { coins: 850 },
  },
  topup_2000: {
    id: 'topup_2000',
    name: 'Paket Komandan (2000+200 Koin)',
    type: 'coins',
    priceIdr: 29000,
    priceUsd: 1.9,
    rewardPayload: { coins: 2200 },
  },
  topup_5000: {
    id: 'topup_5000',
    name: 'Paket Sultan VIP (5000+750 Koin)',
    type: 'coins',
    priceIdr: 69000,
    priceUsd: 4.5,
    rewardPayload: { coins: 5750 },
  },

  // Character Skins
  skin_blue_soldier: {
    id: 'skin_blue_soldier',
    name: 'Blue Soldier Skin',
    type: 'skin',
    priceIdr: 10000,
    priceUsd: 0.7,
    rewardPayload: { itemId: 'skin_blue_soldier', itemType: 'skin' },
  },
  skin_white_storm: {
    id: 'skin_white_storm',
    name: 'White Storm Skin',
    type: 'skin',
    priceIdr: 6000,
    priceUsd: 0.4,
    rewardPayload: { itemId: 'skin_white_storm', itemType: 'skin' },
  },
  skin_ninja_red: {
    id: 'skin_ninja_red',
    name: 'Ninja Red Skin',
    type: 'skin',
    priceIdr: 11000,
    priceUsd: 0.75,
    rewardPayload: { itemId: 'skin_ninja_red', itemType: 'skin' },
  },
  skin_king: {
    id: 'skin_king',
    name: 'Royal King Skin (Legendary)',
    type: 'skin',
    priceIdr: 19000,
    priceUsd: 1.25,
    rewardPayload: { itemId: 'skin_king', itemType: 'skin' },
  },
  skin_camo_soldier: {
    id: 'skin_camo_soldier',
    name: 'Camo Soldier Skin',
    type: 'skin',
    priceIdr: 7000,
    priceUsd: 0.45,
    rewardPayload: { itemId: 'skin_camo_soldier', itemType: 'skin' },
  },
  skin_pumpkin: {
    id: 'skin_pumpkin',
    name: 'Pumpkin King Skin',
    type: 'skin',
    priceIdr: 12000,
    priceUsd: 0.8,
    rewardPayload: { itemId: 'skin_pumpkin', itemType: 'skin' },
  },
  skin_astronaut: {
    id: 'skin_astronaut',
    name: 'Astronaut Skin',
    type: 'skin',
    priceIdr: 8000,
    priceUsd: 0.5,
    rewardPayload: { itemId: 'skin_astronaut', itemType: 'skin' },
  },

  // Weapon Skins
  wep_prism_pulse4: {
    id: 'wep_prism_pulse4',
    name: 'Prism Pulse-4 Rifle',
    type: 'weapon',
    priceIdr: 9000,
    priceUsd: 0.6,
    rewardPayload: { itemId: 'wep_prism_pulse4', itemType: 'weapon' },
  },
  wep_rifle_inferno: {
    id: 'wep_rifle_inferno',
    name: 'Inferno Wyrm Rifle (Legendary)',
    type: 'weapon',
    priceIdr: 22000,
    priceUsd: 1.5,
    rewardPayload: { itemId: 'wep_rifle_inferno', itemType: 'weapon' },
  },
  wep_awp_sovereign: {
    id: 'wep_awp_sovereign',
    name: 'Celestial Sovereign AWP (Legendary)',
    type: 'weapon',
    priceIdr: 25000,
    priceUsd: 1.7,
    rewardPayload: { itemId: 'wep_awp_sovereign', itemType: 'weapon' },
  },
  wep_pistol_venom: {
    id: 'wep_pistol_venom',
    name: 'Neon Venom Stinger (Legendary)',
    type: 'weapon',
    priceIdr: 19000,
    priceUsd: 1.25,
    rewardPayload: { itemId: 'wep_pistol_venom', itemType: 'weapon' },
  },
  wep_shotgun_frost: {
    id: 'wep_shotgun_frost',
    name: 'Frostborne Scatter-9 (Legendary)',
    type: 'weapon',
    priceIdr: 20000,
    priceUsd: 1.35,
    rewardPayload: { itemId: 'wep_shotgun_frost', itemType: 'weapon' },
  },
  wep_rocket_singularity: {
    id: 'wep_rocket_singularity',
    name: 'Singularity Nova-X (Legendary)',
    type: 'weapon',
    priceIdr: 24000,
    priceUsd: 1.6,
    rewardPayload: { itemId: 'wep_rocket_singularity', itemType: 'weapon' },
  },

  // Bundles
  bundle_tactical: {
    id: 'bundle_tactical',
    name: 'Tactical Duo Bundle',
    type: 'bundle',
    priceIdr: 11000,
    priceUsd: 0.75,
    rewardPayload: { itemId: 'bundle_tactical', itemType: 'skin' },
  },
  bundle_shadow_spook: {
    id: 'bundle_shadow_spook',
    name: 'Shadow & Spook Bundle',
    type: 'bundle',
    priceIdr: 18000,
    priceUsd: 1.2,
    rewardPayload: { itemId: 'bundle_shadow_spook', itemType: 'skin' },
  },
  bundle_royal_monarch: {
    id: 'bundle_royal_monarch',
    name: 'Royal Monarch Bundle',
    type: 'bundle',
    priceIdr: 25000,
    priceUsd: 1.7,
    rewardPayload: { itemId: 'bundle_royal_monarch', itemType: 'skin' },
  },
};

export function getProduct(productId: string): ServerProduct | undefined {
  return SERVER_PRODUCTS[productId];
}
