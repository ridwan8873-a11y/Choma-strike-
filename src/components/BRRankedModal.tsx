import React, { useEffect, useState } from 'react';
import { Trophy, Award, History, X, ShieldCheck, Calendar, CheckCircle2 } from 'lucide-react';
import { BRLeaderboardEntry, BRRankedProfile, BRSeasonConfig } from '../types/game';
import {
  BR_RANK_TIER_INDEX,
  fetchBRLeaderboard,
  fetchBRProfile,
  fetchBRSeason,
  formatRankLabel,
  getDefaultSeasonConfig,
  getLocalPlayerId,
  getTierMeta,
  resolveRankFromRp,
} from '../game/battleRoyaleRank';

interface BRRankedModalProps {
  profile: BRRankedProfile;
  onProfileUpdated: (profile: BRRankedProfile) => void;
  onClose: () => void;
}

type RankedTab = 'overview' | 'rewards' | 'leaderboard' | 'history';

export const BRRankedModal: React.FC<BRRankedModalProps> = ({
  profile,
  onProfileUpdated,
  onClose,
}) => {
  const [tab, setTab] = useState<RankedTab>('overview');
  const [season, setSeason] = useState<BRSeasonConfig>(getDefaultSeasonConfig());
  const [leaderboard, setLeaderboard] = useState<BRLeaderboardEntry[]>([]);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    const pid = getLocalPlayerId();
    fetchBRProfile(pid).then(onProfileUpdated).catch(() => {});
    fetchBRSeason().then(setSeason).catch(() => {});
    fetchBRLeaderboard(pid).then(setLeaderboard).catch(() => {});
  }, [onProfileUpdated]);

  const rankInfo = resolveRankFromRp(profile.rp);
  const tierMeta = getTierMeta(profile.tier);
  const highestIdx = BR_RANK_TIER_INDEX[profile.highestTier];

  const handleClaimReward = async (rewardId: string) => {
    setClaimingId(rewardId);
    setFeedback(null);
    try {
      const res = await fetch('/api/br/rewards/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: profile.playerId, rewardId }),
      });
      const data = await res.json();
      if (res.ok && data.profile) {
        onProfileUpdated(data.profile);
        setFeedback(`Claimed: ${data.reward?.name || 'Reward'}`);
      } else {
        setFeedback(data.error || 'Could not claim reward');
      }
    } catch {
      setFeedback('Server unavailable — try again later.');
    } finally {
      setClaimingId(null);
    }
  };

  const endDate = new Date(season.endDate);
  const daysLeft = Math.max(0, Math.ceil((endDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#050d21]/85 p-3 sm:p-5">
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-3xl border-2 border-amber-400/70 bg-gradient-to-b from-[#11285c] to-[#081533] shadow-2xl overflow-hidden text-white">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-blue-400/30 bg-[#0b1b42]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-300 to-yellow-500 flex items-center justify-center text-[#0b1b42] shadow-lg">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-black text-lg uppercase tracking-wide">
                Battle Royale Ranked
              </h2>
              <p className="text-[11px] font-bold text-cyan-300 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" /> {season.name} · {daysLeft}d remaining
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-blue-900/80 hover:bg-blue-800 border border-blue-400/40 flex items-center justify-center"
            aria-label="Close Ranked"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-4 gap-1.5 p-2.5 bg-[#091839] border-b border-blue-500/25">
          {[
            { id: 'overview', label: 'Rank', icon: Trophy },
            { id: 'rewards', label: 'Rewards', icon: Award },
            { id: 'leaderboard', label: 'Top 50', icon: ShieldCheck },
            { id: 'history', label: 'History', icon: History },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id as RankedTab)}
                className={`py-2 px-2 rounded-xl text-xs font-black uppercase flex items-center justify-center gap-1.5 transition-all ${
                  active
                    ? 'bg-gradient-to-b from-amber-300 to-yellow-500 text-[#091839] shadow-md'
                    : 'bg-blue-900/50 text-sky-200 hover:bg-blue-800/70'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {feedback && (
            <div className="rounded-xl bg-cyan-500/20 border border-cyan-300/60 px-3 py-2 text-xs font-bold text-cyan-200">
              {feedback}
            </div>
          )}

          {tab === 'overview' && (
            <>
              <div className={`rounded-2xl border-2 p-4 sm:p-5 bg-gradient-to-r ${tierMeta.gradient} bg-opacity-20 border-amber-300/70`}>
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="w-16 h-16 rounded-2xl bg-[#071533]/80 border-2 border-amber-300 flex items-center justify-center text-4xl shadow-lg">
                      {rankInfo.icon}
                    </div>
                    <div>
                      <div className="text-[11px] font-black uppercase tracking-widest text-white/85">
                        Current Rank
                      </div>
                      <div className="text-2xl sm:text-3xl font-black text-white drop-shadow">
                        {formatRankLabel(profile.tier, profile.division)}
                      </div>
                      <div className="text-xs font-black text-yellow-100">
                        {profile.rp.toLocaleString()} RP
                      </div>
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#071533]/75 px-4 py-2.5 text-right border border-white/20">
                    <div className="text-[10px] font-bold uppercase text-cyan-300">Peak Season Rank</div>
                    <div className="text-sm font-black">
                      {formatRankLabel(profile.highestTier, profile.highestDivision)}
                    </div>
                    <div className="text-[11px] text-amber-300 font-bold">
                      {profile.highestRp.toLocaleString()} RP
                    </div>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-4">
                  <div className="flex justify-between text-[11px] font-bold mb-1">
                    <span>Progress to {rankInfo.nextRankLabel}</span>
                    <span>{Math.round(rankInfo.progressToNext * 100)}%</span>
                  </div>
                  <div className="h-3.5 rounded-full bg-[#071533]/75 overflow-hidden border border-white/25">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-300 via-yellow-300 to-amber-400 transition-all duration-300"
                      style={{ width: `${Math.max(4, Math.round(rankInfo.progressToNext * 100))}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Season Stats Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  { label: 'Matches', value: profile.matchesPlayed },
                  { label: 'Wins (#1)', value: profile.wins },
                  { label: 'Top 3', value: profile.top3Finishes },
                  { label: 'Eliminations', value: profile.totalEliminations },
                  { label: 'Damage Dealt', value: profile.totalDamageDealt.toLocaleString() },
                  { label: 'Best Place', value: profile.matchesPlayed ? `#${profile.bestPlacement}` : '—' },
                  {
                    label: 'Win Rate',
                    value: profile.matchesPlayed
                      ? `${Math.round((profile.wins / profile.matchesPlayed) * 100)}%`
                      : '0%',
                  },
                  {
                    label: 'Avg Elims',
                    value: profile.matchesPlayed
                      ? (profile.totalEliminations / profile.matchesPlayed).toFixed(1)
                      : '0.0',
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-blue-400/30 bg-[#0b1f4d] p-3 text-center"
                  >
                    <div className="text-[10px] font-bold uppercase text-sky-300">{stat.label}</div>
                    <div className="text-lg font-black text-white mt-0.5">{stat.value}</div>
                  </div>
                ))}
              </div>

              {/* Season Policy & Anti-Bot Note */}
              <div className="rounded-xl border border-cyan-400/30 bg-[#071636] p-3.5 text-xs text-sky-100/90 space-y-1.5">
                <div className="font-black text-cyan-300 uppercase flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" /> Competitive Integrity & Reset Policy
                </div>
                <p>{season.resetDescription}</p>
                <p className="text-sky-200/80">
                  RP is calculated and verified server-side. Bot-filled solo lobbies apply an anti-bot-farming RP modifier so leaderboard climbs remain fair.
                </p>
              </div>
            </>
          )}

          {tab === 'rewards' && (
            <div className="space-y-2.5">
              {season.rewards.map((r) => {
                const reqIdx = BR_RANK_TIER_INDEX[r.minTier];
                const unlocked = highestIdx >= reqIdx;
                const claimed = profile.claimedRewardIds.includes(r.id);
                return (
                  <div
                    key={r.id}
                    className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 ${
                      unlocked ? 'border-amber-400/70 bg-blue-900/50' : 'border-blue-500/25 bg-[#081737]/70 opacity-75'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-amber-400/20 text-amber-300 border border-amber-400/40">
                          {r.minTier}
                        </span>
                        <span className="font-black text-sm">{r.name}</span>
                      </div>
                      <p className="text-xs text-sky-200/80 mt-1">{r.description}</p>
                    </div>
                    {claimed ? (
                      <span className="text-xs font-black text-emerald-300 flex items-center gap-1 shrink-0">
                        <CheckCircle2 className="w-4 h-4" /> Claimed
                      </span>
                    ) : unlocked ? (
                      <button
                        onClick={() => handleClaimReward(r.id)}
                        disabled={claimingId === r.id}
                        className="px-3.5 py-2 rounded-xl bg-gradient-to-b from-amber-300 to-yellow-500 text-[#091839] font-black text-xs uppercase shrink-0"
                      >
                        {claimingId === r.id ? 'Claiming...' : 'Claim'}
                      </button>
                    ) : (
                      <span className="text-[11px] font-bold text-slate-400 uppercase shrink-0">
                        Locked
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'leaderboard' && (
            <div className="space-y-2">
              {leaderboard.length === 0 ? (
                <div className="rounded-xl border border-blue-400/30 bg-[#071636] p-6 text-center text-sm text-sky-200">
                  Play a ranked Battle Royale match to appear on the server leaderboard.
                </div>
              ) : (
                leaderboard.map((entry) => (
                  <div
                    key={entry.playerId}
                    className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 ${
                      entry.isCurrentPlayer
                        ? 'border-amber-300 bg-blue-700/50'
                        : 'border-blue-500/25 bg-[#091a40]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-7 text-center font-black text-amber-300 text-sm">
                        #{entry.rank}
                      </span>
                      <div className="min-w-0">
                        <div className="font-black text-sm truncate">
                          {entry.playerName}{' '}
                          {entry.isCurrentPlayer && (
                            <span className="text-[10px] text-cyan-300">(YOU)</span>
                          )}
                        </div>
                        <div className="text-[11px] text-sky-300 font-semibold">
                          {formatRankLabel(entry.tier, entry.division)} · {entry.wins}W · {entry.eliminations} Elims
                        </div>
                      </div>
                    </div>
                    <div className="font-black text-amber-300 text-sm shrink-0">
                      {entry.rp.toLocaleString()} RP
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'history' && (
            <div className="space-y-2">
              {profile.matchHistory.length === 0 ? (
                <div className="rounded-xl border border-blue-400/30 bg-[#071636] p-6 text-center text-sm text-sky-200">
                  No ranked Battle Royale matches recorded yet.
                </div>
              ) : (
                profile.matchHistory.map((m) => (
                  <div
                    key={m.matchId}
                    className="rounded-xl border border-blue-500/30 bg-[#091a40] px-3.5 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-black text-sm">
                        #{m.placement}/{m.totalPlayers}{' '}
                        <span className="text-xs font-semibold text-sky-300">
                          · {m.eliminations} Elims · {m.damageDealt} DMG · {m.survivalTime}s
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-300">
                        {m.realPlayerCount} Real / {m.botCount} Bots · {m.botDifficulty.toUpperCase()} ·{' '}
                        {m.verifiedByServer ? 'Server Verified' : 'Local'}
                      </div>
                    </div>
                    <div
                      className={`font-black text-sm shrink-0 ${
                        m.rpDelta >= 0 ? 'text-emerald-300' : 'text-rose-400'
                      }`}
                    >
                      {m.rpDelta >= 0 ? `+${m.rpDelta}` : m.rpDelta} RP
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
