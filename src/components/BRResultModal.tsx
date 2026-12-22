import React from 'react';
import { Trophy, Skull, ShieldCheck, RotateCcw, Home, Sparkles } from 'lucide-react';
import { BRMatchResult } from '../types/game';
import { formatRankLabel, resolveRankFromRp } from '../game/battleRoyaleRank';

interface BRResultModalProps {
  result: BRMatchResult;
  onPlayAgain: () => void;
  onReturnLobby: () => void;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const BRResultModal: React.FC<BRResultModalProps> = ({
  result,
  onPlayAgain,
  onReturnLobby,
}) => {
  const rankInfo = resolveRankFromRp(result.rpAfter);
  const positive = result.rpDelta >= 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#040c1f]/90 p-3 sm:p-5 overflow-y-auto">
      <div
        className={`w-full max-w-xl rounded-3xl border-2 shadow-2xl overflow-hidden text-white ${
          result.isVictory
            ? 'border-yellow-300 bg-gradient-to-b from-[#1a336b] via-[#0e2250] to-[#081533]'
            : 'border-rose-400/70 bg-gradient-to-b from-[#2b183a] via-[#131d45] to-[#08142e]'
        }`}
      >
        {/* Top Victory / Defeat Banner */}
        <div className="relative px-5 pt-6 pb-4 text-center overflow-hidden">
          {result.isVictory && (
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(250,204,21,0.35),transparent_65%)] animate-pulse pointer-events-none" />
          )}
          <div className="relative flex flex-col items-center">
            <div
              className={`w-20 h-20 rounded-2xl border-2 flex items-center justify-center shadow-xl mb-3 ${
                result.isVictory
                  ? 'bg-gradient-to-br from-amber-300 to-yellow-500 border-yellow-100 text-[#091839] animate-bounce'
                  : 'bg-rose-900/70 border-rose-400 text-rose-200'
              }`}
            >
              {result.isVictory ? <Trophy className="w-11 h-11" /> : <Skull className="w-11 h-11" />}
            </div>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight uppercase drop-shadow">
              {result.isVictory ? 'VICTORY ROYALE!' : 'ELIMINATED'}
            </h1>
            <div className="mt-1.5 inline-flex items-center gap-2 rounded-full bg-black/35 border border-white/20 px-4 py-1 text-sm font-black">
              <span className={result.isVictory ? 'text-yellow-300' : 'text-rose-300'}>
                #{result.placement} / {result.totalPlayers}
              </span>
              <span className="text-white/50">·</span>
              <span className="text-sky-200 text-xs">
                {result.realPlayerCount} Real / {result.botCount} Bots
              </span>
            </div>
            {!result.isVictory && result.killerName && (
              <p className="mt-1.5 text-xs font-bold text-rose-200/90">
                Eliminated by <span className="text-white">{result.killerName}</span>
              </p>
            )}
          </div>
        </div>

        {/* Stats Grid */}
        <div className="px-5 pb-4 space-y-3.5">
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-blue-400/35 bg-[#0a1c44]/90 p-2.5 text-center">
              <div className="text-[10px] font-bold uppercase text-sky-300">Eliminations</div>
              <div className="text-xl font-black">{result.eliminations}</div>
            </div>
            <div className="rounded-xl border border-blue-400/35 bg-[#0a1c44]/90 p-2.5 text-center">
              <div className="text-[10px] font-bold uppercase text-sky-300">Damage</div>
              <div className="text-xl font-black">{result.damageDealt.toLocaleString()}</div>
            </div>
            <div className="rounded-xl border border-blue-400/35 bg-[#0a1c44]/90 p-2.5 text-center">
              <div className="text-[10px] font-bold uppercase text-sky-300">Survived</div>
              <div className="text-xl font-black">{formatDuration(result.survivalTime)}</div>
            </div>
          </div>

          {/* Ranked RP Update Card */}
          <div className="rounded-2xl border-2 border-cyan-400/45 bg-[#081736] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="text-3xl">{rankInfo.icon}</span>
                <div>
                  <div className="text-[10px] font-bold uppercase text-cyan-300">Ranked Tier</div>
                  <div className="text-lg font-black">
                    {formatRankLabel(result.tierAfter, result.divisionAfter)}
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div
                  className={`text-2xl font-black ${positive ? 'text-emerald-300' : 'text-rose-400'}`}
                >
                  {positive ? `+${result.rpDelta}` : result.rpDelta} RP
                </div>
                <div className="text-[11px] font-bold text-amber-300">
                  {result.rpAfter.toLocaleString()} Total RP
                </div>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-[11px] font-bold text-sky-200 mb-1">
                <span>Next: {result.nextRankLabel}</span>
                <span>{Math.round(result.progressToNext * 100)}%</span>
              </div>
              <div className="h-3 rounded-full bg-slate-900 overflow-hidden border border-white/15">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 via-yellow-300 to-amber-400 transition-all duration-500"
                  style={{ width: `${Math.max(4, Math.round(result.progressToNext * 100))}%` }}
                />
              </div>
            </div>

            {/* Breakdown */}
            <div className="grid grid-cols-4 gap-1.5 pt-1 text-[10px] font-bold text-center">
              <div className="rounded-lg bg-blue-950/70 py-1.5">
                <div className="text-slate-300">Place</div>
                <div className={result.breakdown.placementRp >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                  {result.breakdown.placementRp >= 0 ? `+${result.breakdown.placementRp}` : result.breakdown.placementRp}
                </div>
              </div>
              <div className="rounded-lg bg-blue-950/70 py-1.5">
                <div className="text-slate-300">Elims</div>
                <div className="text-emerald-300">+{result.breakdown.eliminationRp}</div>
              </div>
              <div className="rounded-lg bg-blue-950/70 py-1.5">
                <div className="text-slate-300">Time</div>
                <div className="text-emerald-300">+{result.breakdown.survivalRp}</div>
              </div>
              <div className="rounded-lg bg-blue-950/70 py-1.5">
                <div className="text-slate-300">Perf</div>
                <div className="text-amber-300">+{result.breakdown.performanceBonus}</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-sky-200/80 pt-1">
              <span className="flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-cyan-300" />
                {result.verifiedByServer ? 'Server-verified RP' : 'Offline preview RP'}
              </span>
              {result.antiBotFarmApplied && (
                <span className="text-amber-300 font-bold">
                  Bot-lobby RP modifier: x{result.antiBotFarmMultiplier}
                </span>
              )}
            </div>
          </div>

          {result.newlyUnlockedRewards.length > 0 && (
            <div className="rounded-xl border border-yellow-300/70 bg-amber-500/20 p-3 flex items-center gap-2 text-xs font-black text-yellow-200">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>
                Unlocked Season Reward: {result.newlyUnlockedRewards.map((r) => r.name).join(', ')}
              </span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              onClick={onReturnLobby}
              className="py-3 rounded-2xl border-2 border-blue-400/60 bg-blue-900/70 hover:bg-blue-800 font-black uppercase text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <Home className="w-4 h-4" /> Lobby
            </button>
            <button
              onClick={onPlayAgain}
              className="py-3 rounded-2xl border-2 border-yellow-200 bg-gradient-to-b from-amber-300 to-yellow-500 hover:brightness-105 text-[#091839] font-black uppercase text-sm flex items-center justify-center gap-2 shadow-lg transition-all"
            >
              <RotateCcw className="w-4 h-4" /> Play Again
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
