import React, { useState } from 'react';
import { Play, RotateCcw, Home, Sliders } from 'lucide-react';
import { GameSettings } from '../types/game';
import { ControlCustomizerModal } from './ControlCustomizerModal';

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
  const [showControlEditor, setShowControlEditor] = useState(false);

  return (
    <div className="absolute inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center safe-screen-pad select-none">
      <div className="bg-[#121420] border border-white/10 rounded-2xl p-5 sm:p-8 [@media(max-height:520px)]:p-4 max-w-md w-full max-h-[92dvh] overflow-y-auto shadow-2xl flex flex-col gap-4 [@media(max-height:520px)]:gap-2.5">
        <div className="text-center">
          <h2 className="text-2xl font-black font-mono tracking-tight text-white uppercase">
            MATCH PAUSED
          </h2>
          <p className="text-xs font-mono text-gray-400 mt-1">CHROMA STRIKE 3D</p>
        </div>

        {/* Customize Controls Button */}
        <button
          onClick={() => setShowControlEditor(true)}
          className="w-full py-3 px-4 rounded-xl font-black text-xs sm:text-sm bg-gradient-to-r from-[#facc15] to-[#eab308] hover:from-[#fde047] hover:to-[#facc15] text-slate-900 flex items-center justify-center gap-2 shadow-lg cursor-pointer"
        >
          <Sliders className="w-4 h-4" />
          <span>ATUR KONTROL SENDIRI (CUSTOM HUD)</span>
        </button>

        {/* Quick sensitivity adjuster in pause */}
        <div className="bg-black/40 p-4 rounded-xl border border-white/5 space-y-3 font-mono text-xs">
          <div className="flex justify-between text-gray-300">
            <span>TOUCH SENSITIVITY (HP)</span>
            <span className="text-cyan-400 font-bold">{settings.touchSensitivity.toFixed(1)}</span>
          </div>
          <input
            type="range"
            min="0.5"
            max="4.0"
            step="0.1"
            value={settings.touchSensitivity}
            onChange={(e) =>
              onUpdateSettings({ ...settings, touchSensitivity: parseFloat(e.target.value) })
            }
            className="w-full accent-cyan-400"
          />

          <div className="flex justify-between text-gray-300 pt-1">
            <span>MOUSE SENSITIVITY (PC)</span>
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

          <div className="flex justify-between text-gray-300 pt-1">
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

          <div className="flex justify-between text-gray-300 pt-1">
            <span>CAMERA TILT &amp; LEAN (MIRING)</span>
            <span className="text-cyan-400 font-bold">
              {Math.round((settings.cameraTiltAmount ?? 1.0) * 100)}%
            </span>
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

          <label className="flex items-center justify-between pt-2 border-t border-white/10 cursor-pointer text-gray-200">
            <span>ANDROID AUTO-AIM</span>
            <input
              type="checkbox"
              checked={settings.mobileAutoAim ?? true}
              onChange={(e) =>
                onUpdateSettings({ ...settings, mobileAutoAim: e.target.checked })
              }
              className="w-4 h-4 accent-yellow-400"
            />
          </label>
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

      {showControlEditor && (
        <ControlCustomizerModal
          initialConfig={settings.customControls}
          onSave={(nextControls) => {
            onUpdateSettings({ ...settings, customControls: nextControls });
            setShowControlEditor(false);
          }}
          onClose={() => setShowControlEditor(false)}
        />
      )}
    </div>
  );
};
