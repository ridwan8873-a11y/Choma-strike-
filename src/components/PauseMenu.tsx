import React from 'react';
import { Play, RotateCcw, Home, Settings as SettingsIcon } from 'lucide-react';
import { GameSettings } from '../types/game';

interface PauseMenuProps {
  onResume: () => void;
  onRestart: () => void;
  onQuit: () => void;
  settings: GameSettings;
  onUpdateSettings: (settings: GameSettings) => void;
}

export const PauseMenu: React.FC<PauseMenuProps> = ({
  onResume,
  onRestart,
  onQuit,
  settings,
  onUpdateSettings,
}) => {
  return (
    <div className="absolute inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-6 select-none">
      <div className="bg-[#121420] border border-white/10 rounded-2xl p-8 max-w-md w-full shadow-2xl flex flex-col gap-6">
        <div className="text-center">
          <h2 className="text-2xl font-black font-mono tracking-tight text-white uppercase">
            MATCH PAUSED
          </h2>
          <p className="text-xs font-mono text-gray-400 mt-1">CHROMA STRIKE 3D</p>
        </div>

        {/* Quick sensitivity adjuster in pause */}
        <div className="bg-black/40 p-4 rounded-xl border border-white/5 space-y-3 font-mono text-xs">
          <div className="flex justify-between text-gray-300">
            <span>SENSITIVITY</span>
            <span className="text-cyan-400 font-bold">{settings.mouseSensitivity.toFixed(1)}</span>
          </div>
          <input
            type="range"
            min="0.5"
            max="4.0"
            step="0.1"
            value={settings.mouseSensitivity}
            onChange={(e) =>
              onUpdateSettings({ ...settings, mouseSensitivity: parseFloat(e.target.value) })
            }
            className="w-full accent-cyan-400"
          />

          <div className="flex justify-between text-gray-300 pt-2">
            <span>VOLUME</span>
            <span className="text-cyan-400 font-bold">{Math.round(settings.masterVolume * 100)}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="1.0"
            step="0.05"
            value={settings.masterVolume}
            onChange={(e) =>
              onUpdateSettings({ ...settings, masterVolume: parseFloat(e.target.value) })
            }
            className="w-full accent-cyan-400"
          />

          <div className="flex justify-between text-gray-300 pt-2">
            <span>CAMERA TILT & LEAN (MIRING)</span>
            <span className="text-cyan-400 font-bold">{Math.round((settings.cameraTiltAmount ?? 1.0) * 100)}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="2.0"
            step="0.1"
            value={settings.cameraTiltAmount ?? 1.0}
            onChange={(e) =>
              onUpdateSettings({ ...settings, cameraTiltAmount: parseFloat(e.target.value) })
            }
            className="w-full accent-cyan-400"
          />
        </div>

        {/* Buttons */}
        <div className="flex flex-col gap-3 font-mono">
          <button
            onClick={onResume}
            className="w-full py-3.5 rounded-xl font-bold text-sm bg-cyan-400 text-black hover:bg-cyan-300 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-cyan-500/20"
          >
            <Play className="w-4 h-4 fill-black" /> RESUME MATCH
          </button>

          <button
            onClick={onRestart}
            className="w-full py-3 rounded-xl font-bold text-sm bg-white/10 hover:bg-white/15 text-white active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer border border-white/10"
          >
            <RotateCcw className="w-4 h-4" /> RESTART MATCH
          </button>

          <button
            onClick={onQuit}
            className="w-full py-3 rounded-xl font-bold text-sm bg-red-500/20 hover:bg-red-500/30 text-red-400 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer border border-red-500/30"
          >
            <Home className="w-4 h-4" /> MAIN MENU
          </button>
        </div>
      </div>
    </div>
  );
};
