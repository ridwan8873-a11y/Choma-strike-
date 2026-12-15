import React, { useState } from 'react';
import {
  Play,
  Settings as SettingsIcon,
  Crosshair,
  Shield,
  Layers,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  CharacterColor,
  CHARACTER_COLORS,
  GameMode,
  GameSettings,
  WeaponType,
} from '../types/game';
import { MAPS } from '../game/maps';
import { WEAPON_CONFIGS } from '../game/weapons';

interface MainMenuProps {
  onStartGame: (mapId: string, mode: GameMode, color: CharacterColor) => void;
  settings: GameSettings;
  onUpdateSettings: (settings: GameSettings) => void;
  initialColor: CharacterColor;
  initialMap: string;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  onStartGame,
  settings,
  onUpdateSettings,
  initialColor,
  initialMap,
}) => {
  const [selectedMap, setSelectedMap] = useState<string>(initialMap);
  const [selectedMode, setSelectedMode] = useState<GameMode>('ffa');
  const [selectedColor, setSelectedColor] = useState<CharacterColor>(initialColor);
  const [activeTab, setActiveTab] = useState<'play' | 'weapons' | 'settings'>('play');
  const [selectedWeaponPreview, setSelectedWeaponPreview] = useState<WeaponType>('rifle');

  const colorOptions: CharacterColor[] = [
    'cyan',
    'orange',
    'red',
    'blue',
    'green',
    'yellow',
    'purple',
  ];

  const currentMap = MAPS[selectedMap] || MAPS.prism;

  return (
    <div className="relative w-full h-full flex flex-col justify-between bg-[#0b0d14] text-white p-6 md:p-12 overflow-y-auto select-none">
      {/* Background geometric ambient accents */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-20">
        <div className="absolute -top-40 -left-40 w-96 h-96 rounded-full bg-cyan-500 blur-[120px]" />
        <div className="absolute top-1/2 -right-40 w-96 h-96 rounded-full bg-orange-500 blur-[140px]" />
        <div className="absolute -bottom-40 left-1/3 w-96 h-96 rounded-full bg-purple-500 blur-[130px]" />
      </div>

      {/* Header bar */}
      <div className="relative z-10 flex items-center justify-between border-b border-white/10 pb-6">
        <div>
          <div className="flex items-center gap-3">
            <span className="w-4 h-4 rounded-full bg-cyan-400 ring-4 ring-cyan-500/20" />
            <h1 className="text-3xl md:text-5xl font-black tracking-tighter uppercase font-mono">
              CHROMA <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-yellow-400 to-pink-500">STRIKE</span> 3D
            </h1>
          </div>
          <p className="text-gray-400 text-xs md:text-sm tracking-wide mt-1 font-mono">
            MINIMALIST COLOR COMBAT • ZERO TEXTURES • PURE GEOMETRY
          </p>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 bg-[#141724] p-1.5 rounded-xl border border-white/10">
          <button
            onClick={() => setActiveTab('play')}
            className={`px-4 py-2 rounded-lg font-mono text-xs font-bold transition-all ${
              activeTab === 'play'
                ? 'bg-cyan-500 text-black shadow-lg shadow-cyan-500/30'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            PLAY
          </button>
          <button
            onClick={() => setActiveTab('weapons')}
            className={`px-4 py-2 rounded-lg font-mono text-xs font-bold transition-all ${
              activeTab === 'weapons'
                ? 'bg-cyan-500 text-black shadow-lg shadow-cyan-500/30'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            ARSENAL
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={`p-2 rounded-lg font-mono text-xs font-bold transition-all ${
              activeTab === 'settings'
                ? 'bg-cyan-500 text-black shadow-lg shadow-cyan-500/30'
                : 'text-gray-400 hover:text-white'
            }`}
            title="Settings"
          >
            <SettingsIcon className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              if (!document.fullscreenElement) {
                document.documentElement.requestFullscreen().catch(() => {});
              } else {
                if (document.exitFullscreen) {
                  document.exitFullscreen().catch(() => {});
                }
              }
            }}
            onTouchStart={(e) => {
              e.stopPropagation();
              if (!document.fullscreenElement) {
                document.documentElement.requestFullscreen().catch(() => {});
              } else {
                if (document.exitFullscreen) {
                  document.exitFullscreen().catch(() => {});
                }
              }
            }}
            className="p-2.5 rounded-xl bg-cyan-500/20 border border-cyan-500/40 hover:bg-cyan-500/30 text-cyan-300 transition-all flex items-center gap-1.5 font-mono text-xs font-bold cursor-pointer"
            title="Toggle Fullscreen"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-5v4m0-4h-4m4 4l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
            </svg>
            <span className="hidden sm:inline">FULLSCREEN</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="relative z-10 my-8 flex-1 flex flex-col justify-center">
        {activeTab === 'play' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Map & Mode selection (7 cols) */}
            <div className="lg:col-span-7 flex flex-col gap-6">
              {/* Game Mode */}
              <div>
                <label className="text-xs font-mono font-bold tracking-wider text-gray-400 uppercase mb-3 block">
                  SELECT GAME MODE
                </label>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { id: 'ffa', name: 'Free For All', desc: '8-Bot Deathmatch' },
                    { id: 'team', name: 'Team Strike', desc: 'Color vs Color' },
                    { id: 'survival', name: 'Survival', desc: 'Wave Defense' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      onClick={() => setSelectedMode(m.id as GameMode)}
                      className={`p-4 rounded-xl border text-left transition-all ${
                        selectedMode === m.id
                          ? 'border-cyan-400 bg-cyan-500/10 shadow-lg shadow-cyan-500/10'
                          : 'border-white/10 bg-[#121522] hover:border-white/20'
                      }`}
                    >
                      <div className="font-mono font-bold text-sm text-white">{m.name}</div>
                      <div className="text-[11px] text-gray-400 mt-1">{m.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Map Selection */}
              <div>
                <label className="text-xs font-mono font-bold tracking-wider text-gray-400 uppercase mb-3 block">
                  SELECT MAP
                </label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {Object.values(MAPS).map((map) => (
                    <button
                      key={map.id}
                      onClick={() => setSelectedMap(map.id)}
                      className={`p-4 rounded-xl border text-left transition-all relative overflow-hidden ${
                        selectedMap === map.id
                          ? 'border-yellow-400 bg-yellow-400/10 shadow-lg shadow-yellow-400/10'
                          : 'border-white/10 bg-[#121522] hover:border-white/20'
                      }`}
                    >
                      <div
                        className="w-full h-2 rounded-full mb-3"
                        style={{ backgroundColor: `#${map.skyColor.toString(16).padStart(6, '0')}` }}
                      />
                      <div className="font-mono font-bold text-sm text-white">{map.name}</div>
                      <div className="text-[11px] text-gray-400 mt-1 line-clamp-2">{map.description}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Character Color Customization & Deploy (5 cols) */}
            <div className="lg:col-span-5 bg-[#121522] border border-white/10 rounded-2xl p-6 flex flex-col justify-between shadow-2xl">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-mono font-bold tracking-wider text-gray-400 uppercase">
                    CHARACTER COLOR IDENTITY
                  </span>
                  <span
                    className="text-xs font-mono font-bold px-2.5 py-1 rounded-full uppercase"
                    style={{
                      backgroundColor: `${CHARACTER_COLORS[selectedColor].hex}25`,
                      color: CHARACTER_COLORS[selectedColor].hex,
                      border: `1px solid ${CHARACTER_COLORS[selectedColor].hex}50`,
                    }}
                  >
                    {CHARACTER_COLORS[selectedColor].name}
                  </span>
                </div>

                {/* Character Color Swatches */}
                <div className="grid grid-cols-7 gap-2 mb-6">
                  {colorOptions.map((c) => {
                    const def = CHARACTER_COLORS[c];
                    const isSelected = selectedColor === c;
                    return (
                      <button
                        key={c}
                        onClick={() => setSelectedColor(c)}
                        className={`aspect-square rounded-xl transition-all relative flex items-center justify-center ${
                          isSelected
                            ? 'ring-4 ring-white scale-110 shadow-xl'
                            : 'opacity-70 hover:opacity-100 hover:scale-105'
                        }`}
                        style={{ backgroundColor: def.hex }}
                        title={def.name}
                      >
                        {isSelected && (
                          <div className="w-2.5 h-2.5 rounded-full bg-white shadow-md" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Stylized Humanoid Bot Preview Graphic */}
                <div className="relative h-44 rounded-xl bg-black/40 border border-white/5 flex items-center justify-center overflow-hidden mb-6">
                  {/* Geometric Bot Visualizer */}
                  <div className="flex flex-col items-center">
                    {/* Head */}
                    <div
                      className="w-10 h-10 rounded-md relative shadow-md transition-colors"
                      style={{ backgroundColor: CHARACTER_COLORS[selectedColor].hex }}
                    >
                      <div className="absolute top-2 left-1.5 right-1.5 h-2.5 bg-slate-900 rounded-sm" />
                    </div>
                    {/* Torso */}
                    <div
                      className="w-16 h-18 mt-1.5 rounded-md relative shadow-md transition-colors"
                      style={{ backgroundColor: CHARACTER_COLORS[selectedColor].hex }}
                    >
                      <div className="absolute inset-x-2 top-2 h-8 bg-black/15 rounded" />
                    </div>
                    {/* Legs */}
                    <div className="flex gap-2 mt-1">
                      <div
                        className="w-5 h-16 rounded-md shadow-md transition-colors"
                        style={{ backgroundColor: CHARACTER_COLORS[selectedColor].hex }}
                      />
                      <div
                        className="w-5 h-16 rounded-md shadow-md transition-colors"
                        style={{ backgroundColor: CHARACTER_COLORS[selectedColor].hex }}
                      />
                    </div>
                  </div>
                  <div className="absolute bottom-2 text-[10px] font-mono text-gray-400">
                    SOLID FLAT TINT • DISTINGUISHABLE AT DISTANCE
                  </div>
                </div>
              </div>

              {/* Big Deploy Button */}
              <button
                onClick={() => onStartGame(selectedMap, selectedMode, selectedColor)}
                className="w-full py-4 rounded-xl font-black font-mono text-base tracking-wider text-black bg-gradient-to-r from-cyan-400 via-teal-300 to-green-400 hover:scale-[1.02] active:scale-[0.98] transition-all shadow-xl shadow-cyan-500/25 flex items-center justify-center gap-3 cursor-pointer"
              >
                <Play className="w-5 h-5 fill-black" />
                ENTER ARENA [{currentMap.name.toUpperCase()}]
              </button>
            </div>
          </div>
        )}

        {/* Weapons Arsenal Tab */}
        {activeTab === 'weapons' && (
          <div className="bg-[#121522] border border-white/10 rounded-2xl p-6 md:p-8 max-w-4xl mx-auto w-full">
            <h2 className="text-xl font-black font-mono uppercase mb-4 text-cyan-400">
              WEAPONS ARSENAL (CLEAN SOLID COLORS)
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-6">
              {(Object.keys(WEAPON_CONFIGS) as WeaponType[]).map((wKey) => {
                const w = WEAPON_CONFIGS[wKey];
                const isSelected = selectedWeaponPreview === wKey;
                return (
                  <button
                    key={wKey}
                    onClick={() => setSelectedWeaponPreview(wKey)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      isSelected
                        ? 'border-white bg-white/10'
                        : 'border-white/10 bg-black/30 hover:border-white/20'
                    }`}
                  >
                    <div
                      className="w-full h-3 rounded-md mb-2"
                      style={{ backgroundColor: w.colorHex }}
                    />
                    <div className="font-mono font-bold text-xs text-white uppercase">{w.name}</div>
                    <div className="text-[10px] text-gray-400 uppercase">{wKey}</div>
                  </button>
                );
              })}
            </div>

            {/* Weapon Details */}
            {(() => {
              const currentWep = WEAPON_CONFIGS[selectedWeaponPreview];
              return (
                <div className="bg-black/40 border border-white/5 rounded-xl p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <div className="flex items-center gap-3 mb-2">
                      <div
                        className="w-4 h-4 rounded-full"
                        style={{ backgroundColor: currentWep.colorHex }}
                      />
                      <h3 className="text-2xl font-black font-mono text-white uppercase">
                        {currentWep.name}
                      </h3>
                    </div>
                    <p className="text-gray-300 text-sm mb-4">{currentWep.description}</p>
                    <div className="text-xs font-mono text-gray-400">
                      Distinctive Solid Color:{' '}
                      <span className="font-bold text-white uppercase">{currentWep.colorHex}</span>
                    </div>
                  </div>

                  <div className="space-y-3 font-mono text-xs">
                    <div>
                      <div className="flex justify-between text-gray-400 mb-1">
                        <span>DAMAGE</span>
                        <span className="text-white font-bold">{currentWep.damage * currentWep.pelletCount}</span>
                      </div>
                      <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, (currentWep.damage * currentWep.pelletCount) / 1.2)}%`,
                            backgroundColor: currentWep.colorHex,
                          }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-gray-400 mb-1">
                        <span>FIRE RATE</span>
                        <span className="text-white font-bold">{currentWep.fireRate} rps</span>
                      </div>
                      <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${(currentWep.fireRate / 10) * 100}%`,
                            backgroundColor: currentWep.colorHex,
                          }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-gray-400 mb-1">
                        <span>MAGAZINE CAPACITY</span>
                        <span className="text-white font-bold">{currentWep.magSize} rounds</span>
                      </div>
                      <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${(currentWep.magSize / 30) * 100}%`,
                            backgroundColor: currentWep.colorHex,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* Settings Tab */}
        {activeTab === 'settings' && (
          <div className="bg-[#121522] border border-white/10 rounded-2xl p-6 md:p-8 max-w-2xl mx-auto w-full">
            <h2 className="text-xl font-black font-mono uppercase mb-6 text-cyan-400">
              SETTINGS & CONTROLS
            </h2>
            <div className="space-y-6">
              {/* Mouse Sensitivity */}
              <div>
                <div className="flex justify-between text-xs font-mono font-bold text-gray-300 mb-2">
                  <span>MOUSE SENSITIVITY</span>
                  <span className="text-cyan-400">{settings.mouseSensitivity.toFixed(1)}</span>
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
              </div>

              {/* Touch Sensitivity (Mobile) */}
              <div>
                <div className="flex justify-between text-xs font-mono font-bold text-gray-300 mb-2">
                  <span>TOUCH SENSITIVITY (MOBILE)</span>
                  <span className="text-cyan-400">{settings.touchSensitivity.toFixed(1)}</span>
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
              </div>

              {/* FOV */}
              <div>
                <div className="flex justify-between text-xs font-mono font-bold text-gray-300 mb-2">
                  <span>FIELD OF VIEW (FOV)</span>
                  <span className="text-cyan-400">{settings.fov}°</span>
                </div>
                <input
                  type="range"
                  min="60"
                  max="105"
                  step="1"
                  value={settings.fov}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, fov: parseInt(e.target.value, 10) })
                  }
                  className="w-full accent-cyan-400"
                />
              </div>

              {/* Master Volume */}
              <div>
                <div className="flex justify-between text-xs font-mono font-bold text-gray-300 mb-2">
                  <span>SOUND EFFECTS VOLUME</span>
                  <span className="text-cyan-400">{Math.round(settings.masterVolume * 100)}%</span>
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
              </div>

              {/* Camera Strafe Tilt & Weapon Canting (Miring) */}
              <div>
                <div className="flex justify-between text-xs font-mono font-bold text-gray-300 mb-2">
                  <span>CAMERA STRAFE TILT & WEAPON LEAN (MIRING)</span>
                  <span className="text-cyan-400">{Math.round((settings.cameraTiltAmount ?? 1.0) * 100)}%</span>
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
                <div className="text-[10px] text-gray-400 font-mono mt-1">
                  Dynamic camera Dutch-angle roll saat strafe & posisi senjata condong/miring realistis.
                </div>
              </div>

              {/* Invert Y & Damage Numbers */}
              <div className="grid grid-cols-2 gap-4 pt-2">
                <label className="flex items-center gap-3 cursor-pointer bg-black/30 p-3 rounded-xl border border-white/5">
                  <input
                    type="checkbox"
                    checked={settings.invertY}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, invertY: e.target.checked })
                    }
                    className="w-4 h-4 accent-cyan-400"
                  />
                  <span className="text-xs font-mono text-gray-300">INVERT Y-AXIS</span>
                </label>

                <label className="flex items-center gap-3 cursor-pointer bg-black/30 p-3 rounded-xl border border-white/5">
                  <input
                    type="checkbox"
                    checked={settings.showDamageNumbers}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, showDamageNumbers: e.target.checked })
                    }
                    className="w-4 h-4 accent-cyan-400"
                  />
                  <span className="text-xs font-mono text-gray-300">FLOATING DAMAGE NUMBERS</span>
                </label>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer Info */}
      <div className="relative z-10 flex flex-wrap items-center justify-between text-[11px] font-mono text-gray-500 border-t border-white/5 pt-4">
        <span>Flats-Inspired Minimalist 3D FPS Engine</span>
        <div className="flex items-center gap-4">
          <span>WebGL 2.0 • 60 FPS Optimized</span>
          <span>Target Mobile & Desktop</span>
        </div>
      </div>
    </div>
  );
};
