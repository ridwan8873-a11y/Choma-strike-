import React from 'react';
import { Trophy, Skull, RotateCcw, Home, Target, Zap } from 'lucide-react';
import { PlayerStats } from '../types/game';

interface GameOverModalProps {
  victory: boolean;
  stats: PlayerStats;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  victory,
  stats,
  onPlayAgain,
  onMainMenu,
}) => {
  const accuracy = stats.shotsFired > 0
    ? Math.round((stats.shotsHit / stats.shotsFired) * 100)
    : 0;

  const kdRatio = stats.deaths > 0
    ? (stats.kills / stats.deaths).toFixed(2)
    : stats.kills.toFixed(2);

  return (
    <div className="absolute inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center safe-screen-pad select-none animate-fade-in">
      <div className="bg-[#121422] border border-white/10 rounded-2xl p-5 sm:p-8 [@media(max-height:520px)]:p-4 max-w-lg w-full max-h-[92dvh] overflow-y-auto shadow-2xl flex flex-col gap-5 [@media(max-height:520px)]:gap-3">
        {/* Banner */}
        <div className="text-center">
          <div
            className={`w-16 h-16 rounded-full mx-auto mb-3 flex items-center justify-center border-2 ${
              victory
                ? 'bg-yellow-400/20 text-yellow-400 border-yellow-400/50'
                : 'bg-red-500/20 text-red-400 border-red-500/50'
            }`}
          >
            {victory ? <Trophy className="w-8 h-8" /> : <Skull className="w-8 h-8" />}
          </div>

          <h2
            className={`text-3xl font-black font-mono tracking-tight uppercase ${
              victory ? 'text-yellow-400' : 'text-red-400'
            }`}
          >
            {victory ? 'VICTORY ACHIEVED' : 'MATCH COMPLETE'}
          </h2>
          <p className="text-xs font-mono text-gray-400 mt-1">
            {victory ? 'CHAMPION OF THE PRISM' : 'COMBAT SIMULATION TERMINATED'}
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-3 bg-black/40 p-4 rounded-xl border border-white/5 font-mono text-xs">
          <div className="bg-white/5 p-3 rounded-lg flex flex-col">
            <span className="text-gray-400 text-[10px] uppercase">TOTAL KILLS</span>
            <span className="text-2xl font-black text-green-400">{stats.kills}</span>
          </div>

          <div className="bg-white/5 p-3 rounded-lg flex flex-col">
            <span className="text-gray-400 text-[10px] uppercase">K / D RATIO</span>
            <span className="text-2xl font-black text-cyan-400">{kdRatio}</span>
          </div>

          <div className="bg-white/5 p-3 rounded-lg flex flex-col">
            <span className="text-gray-400 text-[10px] uppercase">ACCURACY</span>
            <span className="text-2xl font-black text-yellow-400">{accuracy}%</span>
          </div>

          <div className="bg-white/5 p-3 rounded-lg flex flex-col">
            <span className="text-gray-400 text-[10px] uppercase">HEADSHOTS</span>
            <span className="text-2xl font-black text-purple-400">{stats.headshots}</span>
          </div>

          <div className="bg-white/5 p-3 rounded-lg flex flex-col">
            <span className="text-gray-400 text-[10px] uppercase">DAMAGE DEALT</span>
            <span className="text-xl font-black text-orange-400">{stats.damageDealt}</span>
          </div>

          <div className="bg-white/5 p-3 rounded-lg flex flex-col">
            <span className="text-gray-400 text-[10px] uppercase">FINAL SCORE</span>
            <span className="text-xl font-black text-white">{stats.score}</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-3 font-mono">
          <button
            onClick={onPlayAgain}
            className="flex-1 py-3.5 rounded-xl font-bold text-sm bg-cyan-400 text-black hover:bg-cyan-300 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-cyan-500/20"
          >
            <RotateCcw className="w-4 h-4" /> PLAY AGAIN
          </button>

          <button
            onClick={onMainMenu}
            className="flex-1 py-3.5 rounded-xl font-bold text-sm bg-white/10 hover:bg-white/15 text-white active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer border border-white/10"
          >
            <Home className="w-4 h-4" /> MAIN MENU
          </button>
        </div>
      </div>
    </div>
  );
};
