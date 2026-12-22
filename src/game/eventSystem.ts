import { CharacterSkinId, WeaponType } from '../types/game';

export interface EventMissionDef {
  id: string;
  tab: 'event' | 'daily';
  title: string;
  target: number;
  icon: 'target' | 'skull' | 'trophy' | 'calendar';
  rewardType: 'coins' | 'weapon_skin' | 'crown_skin';
  rewardAmount?: number;
  rewardLabel: string;
  actionable: boolean; // false for passive multi-day streak while waiting
  statKey: 'matchesPlayed' | 'eliminations' | 'wins' | 'loginStreak' | 'dailyMatches' | 'dailyEliminations' | 'dailyHeadshots' | 'dailyWins';
}

export interface EventMilestoneDef {
  step: 1 | 2 | 3 | 4;
  requiredPoints: number; // 1, 2, 3, 4 missions completed
  rewardType: 'coins' | 'weapon_skin' | 'crown_skin';
  rewardAmount?: number;
  label: string;
}

export interface EventState {
  eventStartTime: number;
  lastLoginDate: string;
  loginStreak: number;
  coins: number;
  matchesPlayed: number;
  eliminations: number;
  wins: number;
  dailyDate: string;
  dailyMatches: number;
  dailyEliminations: number;
  dailyHeadshots: number;
  dailyWins: number;
  claimedMissions: string[];
  claimedMilestones: number[];
  unlockedColorKing: boolean;
  equippedColorKing: boolean;
  unlockedPrismSkin: boolean;
  equippedPrismSkin: boolean;
  unlockedLegendaryAwp: boolean;
  equippedLegendaryAwp: boolean;
  unlockedLegendaryRifle: boolean;
  equippedLegendaryRifle: boolean;
  unlockedLegendaryPistol: boolean;
  equippedLegendaryPistol: boolean;
  unlockedLegendaryShotgun: boolean;
  equippedLegendaryShotgun: boolean;
  unlockedLegendaryRocket: boolean;
  equippedLegendaryRocket: boolean;
  ownedShopItems: string[];
  equippedCharacterSkin: CharacterSkinId;
  equippedWeapon: WeaponType;
  equippedShopWeaponId: string;
  seenShopItems: string[];
}

export const EVENT_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const STORAGE_KEY = 'chroma_strike_color_clash_event_v1';

export const EVENT_MISSIONS: EventMissionDef[] = [
  {
    id: 'ev_play_3',
    tab: 'event',
    title: 'Mainkan 3 pertandingan',
    target: 3,
    icon: 'target',
    rewardType: 'coins',
    rewardAmount: 100,
    rewardLabel: 'x100',
    actionable: true,
    statKey: 'matchesPlayed',
  },
  {
    id: 'ev_elim_20',
    tab: 'event',
    title: 'Eliminasi 20 musuh',
    target: 20,
    icon: 'skull',
    rewardType: 'coins',
    rewardAmount: 200,
    rewardLabel: 'x200',
    actionable: true,
    statKey: 'eliminations',
  },
  {
    id: 'ev_win_5',
    tab: 'event',
    title: 'Menangkan 5 pertandingan',
    target: 5,
    icon: 'trophy',
    rewardType: 'weapon_skin',
    rewardLabel: 'Prism',
    actionable: true,
    statKey: 'wins',
  },
  {
    id: 'ev_login_3',
    tab: 'event',
    title: 'Login selama 3 hari berturut-turut',
    target: 3,
    icon: 'calendar',
    rewardType: 'crown_skin',
    rewardLabel: 'King',
    actionable: false,
    statKey: 'loginStreak',
  },
  // Daily Missions Tab
  {
    id: 'day_play_1',
    tab: 'daily',
    title: 'Mainkan 1 pertandingan hari ini',
    target: 1,
    icon: 'target',
    rewardType: 'coins',
    rewardAmount: 50,
    rewardLabel: 'x50',
    actionable: true,
    statKey: 'dailyMatches',
  },
  {
    id: 'day_elim_8',
    tab: 'daily',
    title: 'Eliminasi 8 musuh hari ini',
    target: 8,
    icon: 'skull',
    rewardType: 'coins',
    rewardAmount: 80,
    rewardLabel: 'x80',
    actionable: true,
    statKey: 'dailyEliminations',
  },
  {
    id: 'day_hs_3',
    tab: 'daily',
    title: 'Cetak 3 Headshot hari ini',
    target: 3,
    icon: 'target',
    rewardType: 'coins',
    rewardAmount: 100,
    rewardLabel: 'x100',
    actionable: true,
    statKey: 'dailyHeadshots',
  },
  {
    id: 'day_win_1',
    tab: 'daily',
    title: 'Menangkan 1 pertandingan hari ini',
    target: 1,
    icon: 'trophy',
    rewardType: 'coins',
    rewardAmount: 120,
    rewardLabel: 'x120',
    actionable: true,
    statKey: 'dailyWins',
  },
];

export const EVENT_MILESTONES: EventMilestoneDef[] = [
  { step: 1, requiredPoints: 1, rewardType: 'coins', rewardAmount: 100, label: 'x100' },
  { step: 2, requiredPoints: 2, rewardType: 'weapon_skin', label: 'Prism' },
  { step: 3, requiredPoints: 3, rewardType: 'crown_skin', label: 'Color King' },
  { step: 4, requiredPoints: 4, rewardType: 'coins', rewardAmount: 300, label: 'x300' },
];

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayDateString(): string {
  const d = new Date(Date.now() - 86400000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function createInitialState(): EventState {
  const today = getTodayDateString();
  return {
    eventStartTime: Date.now(),
    lastLoginDate: today,
    loginStreak: 1,
    coins: 0,
    matchesPlayed: 0,
    eliminations: 0,
    wins: 0,
    dailyDate: today,
    dailyMatches: 0,
    dailyEliminations: 0,
    dailyHeadshots: 0,
    dailyWins: 0,
    claimedMissions: [],
    claimedMilestones: [],
    unlockedColorKing: false,
    equippedColorKing: false,
    unlockedPrismSkin: false,
    equippedPrismSkin: false,
    unlockedLegendaryAwp: true,
    equippedLegendaryAwp: true,
    unlockedLegendaryRifle: true,
    equippedLegendaryRifle: true,
    unlockedLegendaryPistol: true,
    equippedLegendaryPistol: true,
    unlockedLegendaryShotgun: true,
    equippedLegendaryShotgun: true,
    unlockedLegendaryRocket: true,
    equippedLegendaryRocket: true,
    ownedShopItems: ['skin_default', 'wep_pulse4_default'],
    equippedCharacterSkin: 'default',
    equippedWeapon: 'rifle',
    equippedShopWeaponId: 'wep_rifle_inferno',
    seenShopItems: ['skin_default', 'wep_pulse4_default'],
  };
}

export function loadEventState(): EventState {
  const today = getTodayDateString();
  const yesterday = getYesterdayDateString();

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const init = createInitialState();
      saveEventState(init);
      return init;
    }

    const parsed: EventState = { ...createInitialState(), ...JSON.parse(raw) };

    // Reset expired 7-day cycle cleanly if elapsed >= 7 days
    if (Date.now() - parsed.eventStartTime >= EVENT_DURATION_MS) {
      parsed.eventStartTime = Date.now();
    }

    // Update daily streak and daily mission counters on new calendar day
    if (parsed.lastLoginDate !== today) {
      if (parsed.lastLoginDate === yesterday) {
        parsed.loginStreak = Math.min(3, parsed.loginStreak + 1);
      } else {
        parsed.loginStreak = 1;
      }
      parsed.lastLoginDate = today;
    }

    if (parsed.dailyDate !== today) {
      parsed.dailyDate = today;
      parsed.dailyMatches = 0;
      parsed.dailyEliminations = 0;
      parsed.dailyHeadshots = 0;
      parsed.dailyWins = 0;
      parsed.claimedMissions = parsed.claimedMissions.filter((id) => !id.startsWith('day_'));
    }

    saveEventState(parsed);
    return parsed;
  } catch {
    return createInitialState();
  }
}

export function saveEventState(state: EventState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues
  }
}

export function getMissionProgress(state: EventState, mission: EventMissionDef): number {
  return Math.min(mission.target, state[mission.statKey] || 0);
}

export function isMissionCompleted(state: EventState, mission: EventMissionDef): boolean {
  return (state[mission.statKey] || 0) >= mission.target;
}

export function getCompletedEventMissionCount(state: EventState): number {
  return EVENT_MISSIONS.filter(
    (m) => m.tab === 'event' && (isMissionCompleted(state, m) || state.claimedMissions.includes(m.id))
  ).length;
}

export function getClaimableEventCount(state: EventState): number {
  const missionClaims = EVENT_MISSIONS.filter(
    (m) => isMissionCompleted(state, m) && !state.claimedMissions.includes(m.id)
  ).length;
  const completedCount = getCompletedEventMissionCount(state);
  const milestoneClaims = EVENT_MILESTONES.filter(
    (ms) => completedCount >= ms.requiredPoints && !state.claimedMilestones.includes(ms.step)
  ).length;
  return missionClaims + milestoneClaims;
}

export function recordMatchEventProgress(payload: {
  matchesPlayed?: number;
  eliminations?: number;
  headshots?: number;
  won?: boolean;
}): EventState {
  const current = loadEventState();
  const matchesInc = payload.matchesPlayed ?? 1;
  const elimInc = Math.max(0, payload.eliminations ?? 0);
  const hsInc = Math.max(0, payload.headshots ?? 0);
  const winInc = payload.won ? 1 : 0;
  const matchCoinBonus = matchesInc > 0 ? matchesInc * (payload.won ? 35 : 15) : 0;

  const next: EventState = {
    ...current,
    coins: current.coins + matchCoinBonus,
    matchesPlayed: current.matchesPlayed + matchesInc,
    eliminations: current.eliminations + elimInc,
    wins: current.wins + winInc,
    dailyMatches: current.dailyMatches + matchesInc,
    dailyEliminations: current.dailyEliminations + elimInc,
    dailyHeadshots: current.dailyHeadshots + hsInc,
    dailyWins: current.dailyWins + winInc,
  };
  saveEventState(next);
  return next;
}

export function claimMissionReward(missionId: string): EventState {
  const current = loadEventState();
  const mission = EVENT_MISSIONS.find((m) => m.id === missionId);
  if (!mission) return current;
  if (!isMissionCompleted(current, mission)) return current;
  if (current.claimedMissions.includes(missionId)) return current;

  const next: EventState = {
    ...current,
    claimedMissions: [...current.claimedMissions, missionId],
  };

  if (mission.rewardType === 'coins' && mission.rewardAmount) {
    next.coins += mission.rewardAmount;
  } else if (mission.rewardType === 'weapon_skin') {
    next.unlockedPrismSkin = true;
    next.equippedPrismSkin = true;
  } else if (mission.rewardType === 'crown_skin') {
    next.unlockedColorKing = true;
    next.equippedColorKing = true;
  }

  saveEventState(next);
  return next;
}

export function claimMilestoneReward(step: 1 | 2 | 3 | 4): EventState {
  const current = loadEventState();
  const ms = EVENT_MILESTONES.find((m) => m.step === step);
  if (!ms) return current;
  if (current.claimedMilestones.includes(step)) return current;

  const completedCount = getCompletedEventMissionCount(current);
  if (completedCount < ms.requiredPoints) return current;

  const next: EventState = {
    ...current,
    claimedMilestones: [...current.claimedMilestones, step],
  };

  if (ms.rewardType === 'coins' && ms.rewardAmount) {
    next.coins += ms.rewardAmount;
  } else if (ms.rewardType === 'weapon_skin') {
    next.unlockedPrismSkin = true;
    next.equippedPrismSkin = true;
  } else if (ms.rewardType === 'crown_skin') {
    next.unlockedColorKing = true;
    next.equippedColorKing = true;
  }

  saveEventState(next);
  return next;
}

export function toggleColorKingEquip(): EventState {
  const current = loadEventState();
  if (!current.unlockedColorKing) return current;
  const next: EventState = {
    ...current,
    equippedColorKing: !current.equippedColorKing,
  };
  saveEventState(next);
  return next;
}

function resolveFallbackWeaponId(state: EventState): string {
  if (state.equippedLegendaryRifle) return 'wep_rifle_inferno';
  if (state.equippedLegendaryAwp) return 'wep_awp_sovereign';
  if (state.equippedLegendaryPistol) return 'wep_pistol_venom';
  if (state.equippedLegendaryShotgun) return 'wep_shotgun_frost';
  if (state.equippedLegendaryRocket) return 'wep_rocket_singularity';
  if (state.equippedPrismSkin) return 'wep_prism_pulse4';
  return 'wep_pulse4_default';
}

export function togglePrismSkinEquip(): EventState {
  const current = loadEventState();
  if (!current.unlockedPrismSkin) return current;
  const nextVal = !current.equippedPrismSkin;
  const next: EventState = {
    ...current,
    equippedPrismSkin: nextVal,
    equippedLegendaryRifle: nextVal ? false : current.equippedLegendaryRifle,
    equippedShopWeaponId: nextVal
      ? 'wep_prism_pulse4'
      : current.equippedShopWeaponId === 'wep_prism_pulse4'
        ? resolveFallbackWeaponId({ ...current, equippedPrismSkin: false })
        : current.equippedShopWeaponId,
  };
  saveEventState(next);
  return next;
}

export function toggleLegendaryAwpEquip(): EventState {
  const current = loadEventState();
  if (!current.unlockedLegendaryAwp) return current;
  const nextVal = !current.equippedLegendaryAwp;
  const next: EventState = {
    ...current,
    equippedLegendaryAwp: nextVal,
    equippedShopWeaponId: nextVal
      ? 'wep_awp_sovereign'
      : current.equippedShopWeaponId === 'wep_awp_sovereign'
        ? resolveFallbackWeaponId({ ...current, equippedLegendaryAwp: false })
        : current.equippedShopWeaponId,
  };
  saveEventState(next);
  return next;
}

export function toggleLegendaryRifleEquip(): EventState {
  const current = loadEventState();
  if (!current.unlockedLegendaryRifle) return current;
  const nextVal = !current.equippedLegendaryRifle;
  const next: EventState = {
    ...current,
    equippedLegendaryRifle: nextVal,
    equippedPrismSkin: nextVal ? false : current.equippedPrismSkin,
    equippedShopWeaponId: nextVal
      ? 'wep_rifle_inferno'
      : current.equippedShopWeaponId === 'wep_rifle_inferno'
        ? resolveFallbackWeaponId({ ...current, equippedLegendaryRifle: false })
        : current.equippedShopWeaponId,
  };
  saveEventState(next);
  return next;
}

export function toggleLegendaryPistolEquip(): EventState {
  const current = loadEventState();
  if (!current.unlockedLegendaryPistol) return current;
  const nextVal = !current.equippedLegendaryPistol;
  const next: EventState = {
    ...current,
    equippedLegendaryPistol: nextVal,
    equippedShopWeaponId: nextVal
      ? 'wep_pistol_venom'
      : current.equippedShopWeaponId === 'wep_pistol_venom'
        ? resolveFallbackWeaponId({ ...current, equippedLegendaryPistol: false })
        : current.equippedShopWeaponId,
  };
  saveEventState(next);
  return next;
}

export function toggleLegendaryShotgunEquip(): EventState {
  const current = loadEventState();
  if (!current.unlockedLegendaryShotgun) return current;
  const nextVal = !current.equippedLegendaryShotgun;
  const next: EventState = {
    ...current,
    equippedLegendaryShotgun: nextVal,
    equippedShopWeaponId: nextVal
      ? 'wep_shotgun_frost'
      : current.equippedShopWeaponId === 'wep_shotgun_frost'
        ? resolveFallbackWeaponId({ ...current, equippedLegendaryShotgun: false })
        : current.equippedShopWeaponId,
  };
  saveEventState(next);
  return next;
}

export function toggleLegendaryRocketEquip(): EventState {
  const current = loadEventState();
  if (!current.unlockedLegendaryRocket) return current;
  const nextVal = !current.equippedLegendaryRocket;
  const next: EventState = {
    ...current,
    equippedLegendaryRocket: nextVal,
    equippedShopWeaponId: nextVal
      ? 'wep_rocket_singularity'
      : current.equippedShopWeaponId === 'wep_rocket_singularity'
        ? resolveFallbackWeaponId({ ...current, equippedLegendaryRocket: false })
        : current.equippedShopWeaponId,
  };
  saveEventState(next);
  return next;
}

export function equipPrimaryWeapon(weapon: WeaponType): EventState {
  const current = loadEventState();
  let nextShopWeaponId = current.equippedShopWeaponId;
  if (weapon === 'rifle') {
    nextShopWeaponId = current.equippedLegendaryRifle
      ? 'wep_rifle_inferno'
      : current.equippedPrismSkin
        ? 'wep_prism_pulse4'
        : 'wep_pulse4_default';
  } else if (weapon === 'pistol' && current.equippedLegendaryPistol) {
    nextShopWeaponId = 'wep_pistol_venom';
  } else if (weapon === 'shotgun' && current.equippedLegendaryShotgun) {
    nextShopWeaponId = 'wep_shotgun_frost';
  } else if (weapon === 'sniper' && current.equippedLegendaryAwp) {
    nextShopWeaponId = 'wep_awp_sovereign';
  } else if (weapon === 'rocket' && current.equippedLegendaryRocket) {
    nextShopWeaponId = 'wep_rocket_singularity';
  } else {
    nextShopWeaponId = `std_${weapon}`;
  }

  const next: EventState = {
    ...current,
    equippedWeapon: weapon,
    equippedShopWeaponId: nextShopWeaponId,
  };
  saveEventState(next);
  return next;
}

export function setWeaponSkinSelection(weapon: WeaponType, skinId: string): EventState {
  const current = loadEventState();
  const next: EventState = { ...current, equippedWeapon: weapon };

  if (weapon === 'rifle') {
    if (skinId === 'wep_rifle_inferno' && current.unlockedLegendaryRifle) {
      next.equippedLegendaryRifle = true;
      next.equippedPrismSkin = false;
      next.equippedShopWeaponId = 'wep_rifle_inferno';
    } else if (skinId === 'wep_prism_pulse4' && current.unlockedPrismSkin) {
      next.equippedPrismSkin = true;
      next.equippedLegendaryRifle = false;
      next.equippedShopWeaponId = 'wep_prism_pulse4';
    } else {
      next.equippedLegendaryRifle = false;
      next.equippedPrismSkin = false;
      next.equippedShopWeaponId = 'wep_pulse4_default';
    }
  } else if (weapon === 'pistol') {
    const useLegend = skinId === 'wep_pistol_venom' && current.unlockedLegendaryPistol;
    next.equippedLegendaryPistol = useLegend;
    next.equippedShopWeaponId = useLegend ? 'wep_pistol_venom' : 'std_pistol';
  } else if (weapon === 'shotgun') {
    const useLegend = skinId === 'wep_shotgun_frost' && current.unlockedLegendaryShotgun;
    next.equippedLegendaryShotgun = useLegend;
    next.equippedShopWeaponId = useLegend ? 'wep_shotgun_frost' : 'std_shotgun';
  } else if (weapon === 'sniper') {
    const useLegend = skinId === 'wep_awp_sovereign' && current.unlockedLegendaryAwp;
    next.equippedLegendaryAwp = useLegend;
    next.equippedShopWeaponId = useLegend ? 'wep_awp_sovereign' : 'std_sniper';
  } else if (weapon === 'rocket') {
    const useLegend = skinId === 'wep_rocket_singularity' && current.unlockedLegendaryRocket;
    next.equippedLegendaryRocket = useLegend;
    next.equippedShopWeaponId = useLegend ? 'wep_rocket_singularity' : 'std_rocket';
  }

  saveEventState(next);
  return next;
}

export function formatEventCountdown(eventStartTime: number, now: number = Date.now()): {
  shortText: string;
  daysLeft: number;
  hoursLeft: number;
  minutesLeft: number;
} {
  const remaining = Math.max(0, eventStartTime + EVENT_DURATION_MS - now);
  const totalMinutes = Math.floor(remaining / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  // Show "7 Hari" when >= 6d 23h left just like fresh 7-day start, otherwise "XH YJ"
  const shortText =
    days >= 6 && hours >= 23
      ? '7 Hari'
      : days >= 1
        ? `${days} Hari ${hours} Jam`
        : `${hours}J ${minutes}M`;

  return {
    shortText,
    daysLeft: days,
    hoursLeft: hours,
    minutesLeft: minutes,
  };
}

export function addCoinsToAccount(amount: number): EventState {
  const current = loadEventState();
  const next: EventState = {
    ...current,
    coins: Math.max(0, current.coins + amount),
  };
  saveEventState(next);
  return next;
}

