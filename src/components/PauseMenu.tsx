import React, { useState } from 'react';
import { Play, RotateCcw, Home, Sliders } from 'lucide-react';
import { GameSettings } from '../types/game';
import { t } from '../game/localization';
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
  const lang = settings.language;

  return (
    <div className="absolute inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center safe-screen-pad select-none">
      <div className="bg-[#112446] border-2 border-white/25 rounded-2xl p-5 sm:p-8 [@media(max-height:520px)]:p-4 max-w-md w-full max-h-[92dvh] overflow-y-auto shadow-2xl flex flex-col gap-4 [@media(max-height:520px)]:gap-2.5">
        <div className="text-center">
          <h2 className="text-2xl font-black font-mono tracking-tight text-white uppercase">
            {t(lang, 'matchPaused')}
          </h2>
          <p className="text-xs font-mono text-sky-300 mt-1">CHROMA STRIKE 3D</p>
        </div>

        {/* Customize Controls Button */}
        <button
          onClick={() => setShowControlEditor(true)}
          className="w-full py-3 px-4 rounded-xl font-black text-xs sm:text-sm bg-gradient-to-b from-[#fde047] to-[#facc15] hover:from-[#fef08a] hover:to-[#fde047] border-2 border-[#fef9c3] text-slate-900 flex items-center justify-center gap-2 shadow-[0_4px_0_#b45309] active:translate-y-0.5 transition-all cursor-pointer"
        >
          <Sliders className="w-4 h-4" />
          <span>{t(lang, 'customizeHud')}</span>
        </button>

        {/* Quick sensitivity adjuster in pause */}
        <div className="bg-[#0b1633]/80 p-4 rounded-xl border border-white/15 space-y-3 font-mono text-xs">
          <div className="flex justify-between text-sky-100">
            <span>{t(lang, 'cameraSensTouch')}</span>
            <span className="text-[#fde047] font-bold">{settings.touchSensitivity.toFixed(1)}</span>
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
            className="w-full accent-[#facc15]"
          />

          <div className="flex justify-between text-sky-100 pt-1">
            <span>{t(lang, 'cameraSensMouse')}</span>
            <span className="text-[#fde047] font-bold">{settings.mouseSensitivity.toFixed(1)}</span>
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
            className="w-full accent-[#facc15]"
          />

          <div className="flex justify-between text-sky-100 pt-1">
            <span>{t(lang, 'masterVolume')}</span>
            <span className="text-[#fde047] font-bold">{Math.round(settings.masterVolume * 100)}%</span>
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
            className="w-full accent-[#facc15]"
          />

          <div className="flex justify-between text-sky-100 pt-1">
            <span>{t(lang, 'cameraTilt')}</span>
            <span className="text-[#fde047] font-bold">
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
            className="w-full accent-[#facc15]"
          />

          <label className="flex items-center justify-between pt-2 border-t border-white/10 cursor-pointer text-sky-100">
            <span>{t(lang, 'aimAssist')}</span>
            <input
              type="checkbox"
              checked={settings.mobileAutoAim ?? true}
              onChange={(e) =>
                onUpdateSettings({ ...settings, mobileAutoAim: e.target.checked })
              }
              className="w-4 h-4 accent-[#facc15]"
            />
          </label>
        </div>

        {/* Buttons */}
        <div className="flex flex-col gap-3 font-mono">
          <button
            onClick={onResume}
            className="w-full py-3.5 rounded-xl font-black text-sm bg-gradient-to-b from-[#38bdf8] to-[#0284c7] border border-cyan-200 text-white hover:brightness-110 active:translate-y-0.5 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-cyan-500/20"
          >
            <Play className="w-4 h-4 fill-white" /> {t(lang, 'resumeMatch')}
          </button>

          <button
            onClick={onRestart}
            className="w-full py-3 rounded-xl font-bold text-sm bg-[#1b3668] hover:bg-[#24488a] text-white active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer border border-white/20"
          >
            <RotateCcw className="w-4 h-4" /> {t(lang, 'restartMatch')}
          </button>

          <button
            onClick={onQuit}
            className="w-full py-3 rounded-xl font-bold text-sm bg-red-500/20 hover:bg-red-500/30 text-red-300 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer border border-red-500/35"
          >
            <Home className="w-4 h-4" /> {t(lang, 'mainMenu')}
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
