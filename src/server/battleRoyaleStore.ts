import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  BotDifficulty,
  BRLeaderboardEntry,
  BRMatchHistoryEntry,
  BRMatchResult,
  BRRankedProfile,
  BRRankTier,
  BRSeasonConfig,
  BRSeasonReward,
} from '../types/game';
import {
  BR_RANK_TIER_INDEX,
  getDefaultSeasonConfig,
  resolveRankFromRp,
} from '../game/battleRoyaleRank';

interface ActiveMatchSession {
  matchId: string;
  sessionToken: string;
  playerId: string;
  playerName: string;
  botDifficulty: BotDifficulty;
  realPlayerCount: number;
  botCount: number;
  startedAt: number;
  completed: boolean;
}

interface BRDatabaseSchema {
  version: number;
  season: BRSeasonConfig;
  profiles: Record<string, BRRankedProfile>;
  sessions: Record<string, ActiveMatchSession>;
  processedMatchIds: Record<string, number>;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.resolve(DATA_DIR, 'battle_royale_db.json');

const DIFFICULTY_RP_MODIFIER: Record<BotDifficulty, number> = {
  easy: 0.7,
  normal: 1.0,
  hard: 1.2,
};

function sanitizeString(input: unknown, fallback: string, maxLen = 40): string {
  if (typeof input !== 'string') return fallback;
  const cleaned = input.replace(/[<>&"'`]/g, '').trim();
  return cleaned ? cleaned.slice(0, maxLen) : fallback;
}

function clampNumber(value: unknown, min: number, max: number, fallback = min): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.max(min, Math.min(max, n));
}

export class BattleRoyaleStore {
  private schema: BRDatabaseSchema = {
    version: 1,
    season: getDefaultSeasonConfig(),
    profiles: {},
    sessions: {},
    processedMatchIds: {},
  };
  private loaded = false;

  constructor() {
    this.init();
  }

  private init(): void {
    if (this.loaded) return;
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<BRDatabaseSchema>;
        if (parsed && typeof parsed === 'object') {
          this.schema = {
            version: parsed.version || 1,
            season: parsed.season || getDefaultSeasonConfig(),
            profiles: parsed.profiles || {},
            sessions: parsed.sessions || {},
            processedMatchIds: parsed.processedMatchIds || {},
          };
        }
      }
    } catch (err) {
      console.warn('[BR Store] Fallback to in-memory store due to read error:', err);
    }
    this.loaded = true;
  }

  private persist(): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmp = `${DB_FILE}.tmp.${Date.now()}`;
      fs.writeFileSync(tmp, JSON.stringify(this.schema, null, 2), 'utf-8');
      fs.renameSync(tmp, DB_FILE);
    } catch (err) {
      console.warn('[BR Store] Failed to persist database:', err);
    }
  }

  public getSeason(): BRSeasonConfig {
    return this.schema.season;
  }

  public getOrCreateProfile(playerIdRaw: string, playerNameRaw?: string): BRRankedProfile {
    const playerId = sanitizeString(playerIdRaw, 'player_local', 64);
    const existing = this.schema.profiles[playerId];
    if (existing) {
      if (playerNameRaw && playerNameRaw.trim()) {
        existing.playerName = sanitizeString(playerNameRaw, existing.playerName, 24);
      }
      return existing;
    }

    const profile: BRRankedProfile = {
      playerId,
      playerName: sanitizeString(playerNameRaw, 'Striker', 24),
      seasonNumber: this.schema.season.seasonNumber,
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
    this.schema.profiles[playerId] = profile;
    this.persist();
    return profile;
  }

  public startMatchSession(params: {
    playerId: string;
    playerName?: string;
    botDifficulty?: string;
    realPlayerCount?: number;
    botCount?: number;
  }): { matchId: string; sessionToken: string; startedAt: number } {
    const playerId = sanitizeString(params.playerId, 'player_local', 64);
    const playerName = sanitizeString(params.playerName, 'Striker', 24);
    const difficulty: BotDifficulty =
      params.botDifficulty === 'easy' || params.botDifficulty === 'hard'
        ? params.botDifficulty
        : 'normal';

    // Clamp match slot counts to the 10-player Battle Royale rule
    const realPlayerCount = Math.round(clampNumber(params.realPlayerCount, 1, 10, 1));
    const botCount = Math.round(clampNumber(params.botCount, 0, 10 - realPlayerCount, 9));

    const matchId = `br_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const sessionToken = crypto.randomBytes(24).toString('hex');
    const startedAt = Date.now();

    this.schema.sessions[matchId] = {
      matchId,
      sessionToken,
      playerId,
      playerName,
      botDifficulty: difficulty,
      realPlayerCount,
      botCount,
      startedAt,
      completed: false,
    };

    // Prune stale sessions older than 6 hours
    const cutoff = Date.now() - 6 * 60 * 60 * 1000;
    for (const [id, sess] of Object.entries(this.schema.sessions)) {
      if (sess.startedAt < cutoff) {
        delete this.schema.sessions[id];
      }
    }

    this.getOrCreateProfile(playerId, playerName);
    this.persist();
    return { matchId, sessionToken, startedAt };
  }

  public completeMatch(payload: {
    matchId: string;
    sessionToken: string;
    playerId: string;
    playerName?: string;
    placement: number;
    eliminations: number;
    damageDealt: number;
    survivalTime: number;
    killerName?: string | null;
  }): { ok: true; result: BRMatchResult; profile: BRRankedProfile } | { ok: false; error: string; status: number } {
    const matchId = sanitizeString(payload.matchId, '', 64);
    const sessionToken = sanitizeString(payload.sessionToken, '', 80);
    const playerId = sanitizeString(payload.playerId, 'player_local', 64);

    if (!matchId || !sessionToken) {
      return { ok: false, error: 'Missing match session credentials', status: 400 };
    }

    if (this.schema.processedMatchIds[matchId]) {
      return { ok: false, error: 'Match result already submitted', status: 409 };
    }

    const session = this.schema.sessions[matchId];
    if (!session) {
      return { ok: false, error: 'Unknown or expired match session', status: 404 };
    }

    // Constant-time token verification to prevent tampering
    const providedBuf = Buffer.from(sessionToken, 'utf-8');
    const expectedBuf = Buffer.from(session.sessionToken, 'utf-8');
    if (
      providedBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(providedBuf, expectedBuf)
    ) {
      return { ok: false, error: 'Invalid match session token', status: 403 };
    }

    if (session.playerId !== playerId) {
      return { ok: false, error: 'Session does not belong to this player', status: 403 };
    }

    if (session.completed) {
      return { ok: false, error: 'Match session already completed', status: 409 };
    }

    const totalPlayers = session.realPlayerCount + session.botCount;
    const elapsedServerSec = Math.max(1, (Date.now() - session.startedAt) / 1000);

    // Server-side plausibility clamping (never blindly trust client stats)
    const placement = Math.round(clampNumber(payload.placement, 1, totalPlayers, totalPlayers));
    const eliminations = Math.round(clampNumber(payload.eliminations, 0, totalPlayers - 1, 0));
    const maxPlausibleDamage = Math.max(300, eliminations * 350 + 400);
    const damageDealt = Math.round(clampNumber(payload.damageDealt, 0, maxPlausibleDamage, 0));
    const survivalTime = Math.round(
      clampNumber(payload.survivalTime, 0, Math.min(elapsedServerSec + 15, 900), elapsedServerSec)
    );
    const killerName = payload.killerName ? sanitizeString(payload.killerName, 'Unknown', 32) : null;

    const profile = this.getOrCreateProfile(playerId, payload.playerName || session.playerName);
    const rpBefore = profile.rp;
    const resolvedBefore = resolveRankFromRp(rpBefore);

    // Base placement RP table for 10-player Battle Royale
    const placementTable: Record<number, number> = {
      1: 58,
      2: 40,
      3: 28,
      4: 18,
      5: 10,
      6: 4,
      7: -4,
      8: -10,
      9: -16,
      10: -22,
    };
    const rawPlacementRp = placementTable[placement] ?? -18;
    const rawElimRp = eliminations * 9;
    const rawSurvivalRp = Math.min(20, Math.floor(survivalTime / 18));
    const rawPerformanceBonus = Math.min(18, Math.floor(damageDealt / 180));

    // Higher ranks pay a small competitive entry cost so climbing feels meaningful
    const tierIndex = BR_RANK_TIER_INDEX[resolvedBefore.tier];
    const tierPenalty = tierIndex * 4;

    // Anti-bot-farming modifier: scale down RP gains in bot-only or mostly-bot lobbies
    const realRatio = session.realPlayerCount / Math.max(1, totalPlayers);
    const antiBotFarmApplied = session.realPlayerCount <= 1 || realRatio < 0.5;
    const antiBotBase = session.realPlayerCount <= 1 ? 0.65 : Math.min(1, 0.65 + realRatio * 0.45);
    const diffMod = DIFFICULTY_RP_MODIFIER[session.botDifficulty];
    const antiBotFarmMultiplier = Number((antiBotBase * diffMod).toFixed(2));

    const positiveSum =
      Math.max(0, rawPlacementRp) + rawElimRp + rawSurvivalRp + rawPerformanceBonus;
    const negativeSum = Math.min(0, rawPlacementRp) - tierPenalty;
    const adjustedGain = Math.round(positiveSum * antiBotFarmMultiplier);
    const rawDelta = adjustedGain + negativeSum;

    // Cap single-match RP delta to protect leaderboard integrity
    const clampedDelta = Math.max(-45, Math.min(antiBotFarmApplied ? 72 : 120, rawDelta));
    const rpAfter = Math.max(0, rpBefore + clampedDelta);
    const resolvedAfter = resolveRankFromRp(rpAfter);

    const prevHighestIdx = BR_RANK_TIER_INDEX[profile.highestTier];
    const newlyUnlockedRewards: BRSeasonReward[] = [];
    if (rpAfter > profile.highestRp) {
      profile.highestRp = rpAfter;
      profile.highestTier = resolvedAfter.tier;
      profile.highestDivision = resolvedAfter.division;
    }

    const newHighestIdx = BR_RANK_TIER_INDEX[profile.highestTier];
    if (newHighestIdx > prevHighestIdx) {
      for (const reward of this.schema.season.rewards) {
        const reqIdx = BR_RANK_TIER_INDEX[reward.minTier];
        if (reqIdx > prevHighestIdx && reqIdx <= newHighestIdx) {
          newlyUnlockedRewards.push({ ...reward, unlocked: true });
        }
      }
    }

    // Update profile stats
    profile.rp = rpAfter;
    profile.tier = resolvedAfter.tier;
    profile.division = resolvedAfter.division;
    profile.matchesPlayed += 1;
    if (placement === 1) profile.wins += 1;
    if (placement <= 3) profile.top3Finishes += 1;
    profile.totalEliminations += eliminations;
    profile.totalDamageDealt += damageDealt;
    profile.totalSurvivalTime += survivalTime;
    if (placement < profile.bestPlacement || profile.matchesPlayed === 1) {
      profile.bestPlacement = placement;
    }
    profile.updatedAt = Date.now();

    const historyEntry: BRMatchHistoryEntry = {
      matchId,
      playedAt: Date.now(),
      placement,
      totalPlayers,
      realPlayerCount: session.realPlayerCount,
      botCount: session.botCount,
      eliminations,
      damageDealt,
      survivalTime,
      rpDelta: rpAfter - rpBefore,
      rpAfter,
      tierAfter: resolvedAfter.tier,
      divisionAfter: resolvedAfter.division,
      botDifficulty: session.botDifficulty,
      antiBotFarmMultiplier,
      verifiedByServer: true,
    };
    profile.matchHistory = [historyEntry, ...profile.matchHistory].slice(0, 30);

    session.completed = true;
    this.schema.processedMatchIds[matchId] = Date.now();
    this.persist();

    const result: BRMatchResult = {
      matchId,
      isVictory: placement === 1,
      placement,
      totalPlayers,
      realPlayerCount: session.realPlayerCount,
      botCount: session.botCount,
      eliminations,
      damageDealt,
      survivalTime,
      killerName,
      rpBefore,
      rpAfter,
      rpDelta: rpAfter - rpBefore,
      tierBefore: resolvedBefore.tier,
      divisionBefore: resolvedBefore.division,
      tierAfter: resolvedAfter.tier,
      divisionAfter: resolvedAfter.division,
      progressToNext: resolvedAfter.progressToNext,
      nextRankLabel: resolvedAfter.nextRankLabel,
      antiBotFarmApplied,
      antiBotFarmMultiplier,
      breakdown: {
        placementRp: Math.round(rawPlacementRp * (rawPlacementRp > 0 ? antiBotFarmMultiplier : 1)),
        eliminationRp: Math.round(rawElimRp * antiBotFarmMultiplier),
        survivalRp: Math.round(rawSurvivalRp * antiBotFarmMultiplier),
        performanceBonus: Math.round(rawPerformanceBonus * antiBotFarmMultiplier),
        tierPenalty,
      },
      verifiedByServer: true,
      newlyUnlockedRewards,
      botDifficulty: session.botDifficulty,
    };

    return { ok: true, result, profile };
  }

  public claimReward(
    playerIdRaw: string,
    rewardIdRaw: string
  ): { ok: true; profile: BRRankedProfile; reward: BRSeasonReward } | { ok: false; error: string } {
    const playerId = sanitizeString(playerIdRaw, 'player_local', 64);
    const rewardId = sanitizeString(rewardIdRaw, '', 64);
    const profile = this.getOrCreateProfile(playerId);
    const reward = this.schema.season.rewards.find((r) => r.id === rewardId);
    if (!reward) return { ok: false, error: 'Reward not found' };

    const highestIdx = BR_RANK_TIER_INDEX[profile.highestTier];
    const reqIdx = BR_RANK_TIER_INDEX[reward.minTier];
    if (highestIdx < reqIdx) {
      return { ok: false, error: `Requires ${reward.minTier} rank` };
    }
    if (!profile.claimedRewardIds.includes(rewardId)) {
      profile.claimedRewardIds.push(rewardId);
      profile.updatedAt = Date.now();
      this.persist();
    }
    return { ok: true, profile, reward: { ...reward, unlocked: true, claimed: true } };
  }

  public getLeaderboard(currentPlayerId?: string): BRLeaderboardEntry[] {
    const rows = Object.values(this.schema.profiles).map((p) => ({
      rank: 0,
      playerId: p.playerId,
      playerName: p.playerName,
      rp: p.rp,
      tier: p.tier as BRRankTier,
      division: p.division,
      wins: p.wins,
      eliminations: p.totalEliminations,
      matchesPlayed: p.matchesPlayed,
      isCurrentPlayer: p.playerId === currentPlayerId,
      isBot: false,
    }));

    rows.sort((a, b) => b.rp - a.rp || b.wins - a.wins || b.eliminations - a.eliminations);
    return rows.slice(0, 50).map((entry, idx) => ({ ...entry, rank: idx + 1 }));
  }
}

export const brStore = new BattleRoyaleStore();
