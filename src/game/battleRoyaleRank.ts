import {
  BotDifficulty,
  BRLeaderboardEntry,
  BRMatchResult,
  BRRankedProfile,
  BRRankTier,
  BRSeasonConfig,
} from '../types/game';

export interface RankTierDefinition {
  tier: BRRankTier;
  minRp: number;
  maxRp: number | null;
  hasDivisions: boolean;
  color: string;
  gradient: string;
  badgeBg: string;
  icon: string;
}

export const BR_RANK_TIERS: RankTierDefinition[] = [
  { tier: 'Bronze', minRp: 0, maxRp: 599, hasDivisions: true, color: '#CD7F32', gradient: 'from-amber-800 to-amber-600', badgeBg: 'bg-amber-900/60 border-amber-500/70', icon: '🥉' },
  { tier: 'Silver', minRp: 600, maxRp: 1199, hasDivisions: true, color: '#CBD5E1', gradient: 'from-slate-500 to-slate-300', badgeBg: 'bg-slate-700/70 border-slate-300/70', icon: '🥈' },
  { tier: 'Gold', minRp: 1200, maxRp: 1799, hasDivisions: true, color: '#FACC15', gradient: 'from-yellow-600 to-amber-300', badgeBg: 'bg-yellow-700/60 border-yellow-300/80', icon: '🥇' },
  { tier: 'Platinum', minRp: 1800, maxRp: 2399, hasDivisions: true, color: '#22D3EE', gradient: 'from-cyan-600 to-teal-300', badgeBg: 'bg-cyan-800/60 border-cyan-300/80', icon: '💎' },
  { tier: 'Diamond', minRp: 2400, maxRp: 3199, hasDivisions: true, color: '#60A5FA', gradient: 'from-blue-600 to-indigo-300', badgeBg: 'bg-blue-800/70 border-blue-300/80', icon: '🔷' },
  { tier: 'Master', minRp: 3200, maxRp: 3999, hasDivisions: false, color: '#C084FC', gradient: 'from-purple-600 to-fuchsia-400', badgeBg: 'bg-purple-800/70 border-purple-300/80', icon: '👑' },
  { tier: 'Grandmaster', minRp: 4000, maxRp: 4999, hasDivisions: false, color: '#FB7185', gradient: 'from-rose-600 to-orange-400', badgeBg: 'bg-rose-800/70 border-rose-300/80', icon: '🔥' },
  { tier: 'Legendary', minRp: 5000, maxRp: null, hasDivisions: false, color: '#FDE047', gradient: 'from-amber-500 via-yellow-300 to-orange-500', badgeBg: 'bg-amber-700/80 border-yellow-200', icon: '🏆' },
];

export const BR_RANK_TIER_INDEX: Record<BRRankTier, number> = {
  Bronze: 0,
  Silver: 1,
  Gold: 2,
  Platinum: 3,
  Diamond: 4,
  Master: 5,
  Grandmaster: 6,
  Legendary: 7,
};

export function resolveRankFromRp(rp: number): {
  tier: BRRankTier;
  division: string;
  progressToNext: number;
  nextRankLabel: string;
  color: string;
  icon: string;
} {
  const safeRp = Math.max(0, Math.floor(rp));
  let def = BR_RANK_TIERS[0];
  for (const t of BR_RANK_TIERS) {
    if (safeRp >= t.minRp && (t.maxRp === null || safeRp <= t.maxRp)) {
      def = t;
      break;
    }
  }

  if (!def.hasDivisions || def.maxRp === null) {
    const nextIdx = BR_RANK_TIER_INDEX[def.tier] + 1;
    const nextDef = BR_RANK_TIERS[nextIdx];
    const span = def.maxRp !== null ? def.maxRp - def.minRp + 1 : 1000;
    const progress = nextDef ? Math.min(1, (safeRp - def.minRp) / span) : 1;
    return {
      tier: def.tier,
      division: '',
      progressToNext: progress,
      nextRankLabel: nextDef ? `${nextDef.tier} (${nextDef.minRp} RP)` : 'MAX TIER',
      color: def.color,
      icon: def.icon,
    };
  }

  const tierSpan = def.maxRp - def.minRp + 1;
  const divSpan = tierSpan / 3;
  const offset = safeRp - def.minRp;
  const divIdx = Math.min(2, Math.floor(offset / divSpan));
  const divisions = ['III', 'II', 'I'];
  const division = divisions[divIdx];
  const divStart = def.minRp + divIdx * divSpan;
  const progress = Math.min(1, (safeRp - divStart) / divSpan);

  let nextRankLabel: string;
  if (divIdx < 2) {
    nextRankLabel = `${def.tier} ${divisions[divIdx + 1]}`;
  } else {
    const nextDef = BR_RANK_TIERS[BR_RANK_TIER_INDEX[def.tier] + 1];
    nextRankLabel = nextDef ? (nextDef.hasDivisions ? `${nextDef.tier} III` : nextDef.tier) : 'MAX';
  }

  return {
    tier: def.tier,
    division,
    progressToNext: progress,
    nextRankLabel,
    color: def.color,
    icon: def.icon,
  };
}

export function getTierMeta(tier: BRRankTier): RankTierDefinition {
  return BR_RANK_TIERS[BR_RANK_TIER_INDEX[tier]] || BR_RANK_TIERS[0];
}

export function formatRankLabel(tier: BRRankTier, division: string): string {
  return division ? `${tier} ${division}` : tier;
}

export function getDefaultSeasonConfig(): BRSeasonConfig {
  return {
    seasonNumber: 1,
    name: 'Season 1: Chroma Rising',
    startDate: '2026-11-01T00:00:00Z',
    endDate: '2027-01-31T23:59:59Z',
    resetPolicy: 'soft_reset_2_tiers',
    resetDescription: 'At season end, players soft-reset two tiers (min Silver III) while keeping all skins, badges, wins, and match history.',
    rewards: [
      { id: 's1_bronze_badge', minTier: 'Bronze', type: 'badge', name: 'Season 1 Recruit Badge', description: 'Compete in Battle Royale Season 1.' },
      { id: 's1_silver_coins', minTier: 'Silver', type: 'coins', name: '500 Arena Coins', description: 'Bonus coins awarded at Silver rank.' },
      { id: 's1_gold_title', minTier: 'Gold', type: 'title', name: 'Title: Zone Striker', description: 'Equipable profile title for Gold players.' },
      { id: 's1_plat_weapon', minTier: 'Platinum', type: 'weapon_skin', name: 'Cobalt Pulse-4 Skin', description: 'Exclusive Season 1 Platinum rifle finish.' },
      { id: 's1_diamond_char', minTier: 'Diamond', type: 'character_skin', name: 'Frost Vanguard Suit', description: 'Exclusive Season 1 Diamond armor tint.' },
      { id: 's1_master_coins', minTier: 'Master', type: 'coins', name: '1,500 Arena Coins', description: 'High-tier competitive payout.' },
      { id: 's1_legend_title', minTier: 'Legendary', type: 'title', name: 'Title: Island Monarch', description: 'Supreme crown decoration for Legendary tier.' },
    ],
  };
}

const LOCAL_CACHE_KEY = 'chroma_strike_br_profile_cache_v1';

export function getLocalPlayerId(): string {
  try {
    const existing = localStorage.getItem('chroma_strike_player_id');
    if (existing) return existing;
    const generated = `player_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem('chroma_strike_player_id', generated);
    return generated;
  } catch {
    return 'player_local';
  }
}

export function getLocalCachedProfile(): BRRankedProfile {
  const playerId = getLocalPlayerId();
  try {
    const raw = localStorage.getItem(LOCAL_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as BRRankedProfile;
      if (parsed && typeof parsed.rp === 'number') return parsed;
    }
  } catch {
    // ignore
  }
  return {
    playerId,
    playerName: 'Striker',
    seasonNumber: 1,
    rp: 0,
    tier: 'Bronze',
    division: 'III',
    highestRp: 0,
    highestTier: 'Bronze',
    highestDivision: 'III',
    matchesPlayed: 0,
    wins: 0,
    top3Finishes: 0,
    totalEliminations: 0,
    totalDamageDealt: 0,
    totalSurvivalTime: 0,
    bestPlacement: 10,
    claimedRewardIds: [],
    matchHistory: [],
    updatedAt: Date.now(),
  };
}

function saveLocalCachedProfile(profile: BRRankedProfile): void {
  try {
    localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(profile));
  } catch {
    // ignore quota errors
  }
}

export async function fetchBRProfile(playerId?: string): Promise<BRRankedProfile> {
  const pid = playerId || getLocalPlayerId();
  try {
    const res = await fetch(`/api/br/profile?playerId=${encodeURIComponent(pid)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { profile: BRRankedProfile };
    if (data?.profile) {
      saveLocalCachedProfile(data.profile);
      return data.profile;
    }
  } catch {
    // fallback to cached profile when offline
  }
  return getLocalCachedProfile();
}

export async function fetchBRSeason(): Promise<BRSeasonConfig> {
  try {
    const res = await fetch('/api/br/season');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { season: BRSeasonConfig };
    if (data?.season) return data.season;
  } catch {
    // fallback
  }
  return getDefaultSeasonConfig();
}

export async function fetchBRLeaderboard(playerId?: string): Promise<BRLeaderboardEntry[]> {
  const pid = playerId || getLocalPlayerId();
  try {
    const res = await fetch(`/api/br/leaderboard?playerId=${encodeURIComponent(pid)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { entries: BRLeaderboardEntry[] };
    if (Array.isArray(data?.entries)) return data.entries;
  } catch {
    // ignore
  }
  return [];
}

export async function startBRMatchSession(params: {
  playerId?: string;
  playerName?: string;
  botDifficulty: BotDifficulty;
  realPlayerCount: number;
  botCount: number;
}): Promise<{ matchId: string; sessionToken: string } | null> {
  try {
    const res = await fetch('/api/br/match/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId: params.playerId || getLocalPlayerId(),
        playerName: params.playerName || 'Striker',
        botDifficulty: params.botDifficulty,
        realPlayerCount: params.realPlayerCount,
        botCount: params.botCount,
      }),
    });
    if (!res.ok) return null;
    return (await res.json()) as { matchId: string; sessionToken: string };
  } catch {
    return null;
  }
}

export async function submitBRMatchResult(payload: {
  matchId: string;
  sessionToken: string;
  playerId?: string;
  playerName?: string;
  placement: number;
  eliminations: number;
  damageDealt: number;
  survivalTime: number;
  killerName: string | null;
  botDifficulty: BotDifficulty;
  realPlayerCount: number;
  botCount: number;
}): Promise<{ result: BRMatchResult; profile: BRRankedProfile }> {
  const playerId = payload.playerId || getLocalPlayerId();
  try {
    const res = await fetch('/api/br/match/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        playerId,
      }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { result: BRMatchResult; profile: BRRankedProfile };
    saveLocalCachedProfile(data.profile);
    return data;
  } catch {
    // Offline fallback display only (clearly flagged verifiedByServer: false)
    const profile = getLocalCachedProfile();
    const resolvedBefore = resolveRankFromRp(profile.rp);
    const botMult = payload.realPlayerCount <= 1 ? 0.55 : 1.0;
    const basePlacement = Math.max(-15, (11 - payload.placement) * 8);
    const elimRp = payload.eliminations * 6;
    const survivalRp = Math.min(18, Math.floor(payload.survivalTime / 20));
    const delta = Math.round((basePlacement + elimRp + survivalRp) * botMult);
    const nextRp = Math.max(0, profile.rp + delta);
    const resolvedAfter = resolveRankFromRp(nextRp);
    const result: BRMatchResult = {
      matchId: payload.matchId,
      isVictory: payload.placement === 1,
      placement: payload.placement,
      totalPlayers: payload.realPlayerCount + payload.botCount,
      realPlayerCount: payload.realPlayerCount,
      botCount: payload.botCount,
      eliminations: payload.eliminations,
      damageDealt: Math.round(payload.damageDealt),
      survivalTime: Math.round(payload.survivalTime),
      killerName: payload.killerName,
      rpBefore: profile.rp,
      rpAfter: nextRp,
      rpDelta: nextRp - profile.rp,
      tierBefore: resolvedBefore.tier,
      divisionBefore: resolvedBefore.division,
      tierAfter: resolvedAfter.tier,
      divisionAfter: resolvedAfter.division,
      progressToNext: resolvedAfter.progressToNext,
      nextRankLabel: resolvedAfter.nextRankLabel,
      antiBotFarmApplied: payload.realPlayerCount <= 1,
      antiBotFarmMultiplier: botMult,
      breakdown: {
        placementRp: Math.round(basePlacement * botMult),
        eliminationRp: Math.round(elimRp * botMult),
        survivalRp: Math.round(survivalRp * botMult),
        performanceBonus: 0,
        tierPenalty: 0,
      },
      verifiedByServer: false,
      newlyUnlockedRewards: [],
      botDifficulty: payload.botDifficulty,
    };
    return { result, profile };
  }
}
