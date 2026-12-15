import React from 'react';
import {
  Shield,
  Crosshair as CrosshairIcon,
  Pause,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CharacterColor,
  CHARACTER_COLORS,
  DamageIndicator,
  HitMarkerState,
  KillFeedEntry,
  PlayerStats,
  WeaponType,
} from '../types/game';
import { WEAPON_CONFIGS } from '../game/weapons';

interface HUDProps {
  health: number;
  maxHealth: number;
  ammo: number;
  magSize: number;
  isReloading: boolean;
  activeWeapon: WeaponType;
  playerColor: CharacterColor;
  killFeed: KillFeedEntry[];
  hitMarker: HitMarkerState;
  damageIndicators: DamageIndicator[];
  stats: PlayerStats;
  onSelectWeapon: (weapon: WeaponType) => void;
  onPause: () => void;
  isPointerLocked: boolean;
  onRequestPointerLock: () => void;
  isMobile: boolean;
  isMuted: boolean;
  onToggleMute: () => void;
}

export const HUD: React.FC<HUDProps> = ({
  health,
  maxHealth,
  ammo,
  magSize,
  isReloading,
  activeWeapon,
  playerColor,
  killFeed,
  hitMarker,
  damageIndicators,
  stats,
  onSelectWeapon,
  onPause,
  isPointerLocked,
  onRequestPointerLock,
  isMobile,
  isMuted,
  onToggleMute,
}) => {
  const currentWeaponCfg = WEAPON_CONFIGS[activeWeapon];
  const playerColorDef = CHARACTER_COLORS[playerColor];

  // Weapon slot array
  const weaponSlots: WeaponType[] = ['rifle', 'pistol', 'shotgun', 'sniper', 'rocket'];

  const healthPercent = Math.max(0, Math.min(100, (health / maxHealth) * 100));

  return (
    <div className="absolute inset-0 pointer-events-none select-none overflow-hidden">
      {/* 1. Click-to-Play Overlay if Pointer Lock lost (Desktop) */}
      {!isPointerLocked && !isMobile && (
        <div
          onClick={onRequestPointerLock}
          className="pointer-events-auto absolute inset-0 bg-black/45 backdrop-blur-[2px] flex flex-col items-center justify-center cursor-pointer z-40 transition-opacity"
        >
          <div className="bg-[#181a24] border border-white/10 rounded-2xl p-8 max-w-md text-center shadow-2xl">
            <div className="w-16 h-16 rounded-full bg-cyan-500/20 text-cyan-400 flex items-center justify-center mx-auto mb-4 border border-cyan-500/40">
              <CrosshairIcon className="w-8 h-8 animate-pulse" />
            </div>
            <h2 className="text-2xl font-black tracking-tight text-white mb-2">
              CLICK TO RESUME COMBAT
            </h2>
            <p className="text-gray-400 text-sm mb-6">
              Lock your mouse cursor to look, aim, and fire in 3D.
            </p>
            <div className="grid grid-cols-2 gap-3 text-xs text-left bg-black/40 p-4 rounded-xl border border-white/5 font-mono">
              <div><span className="text-cyan-400 font-bold">WASD</span>: Move</div>
              <div><span className="text-cyan-400 font-bold">Space</span>: Jump</div>
              <div><span className="text-cyan-400 font-bold">L-Click</span>: Shoot</div>
              <div><span className="text-cyan-400 font-bold">R-Click</span>: Aim (ADS)</div>
              <div><span className="text-cyan-400 font-bold">1-5 / Wheel</span>: Weapons</div>
              <div><span className="text-cyan-400 font-bold">R</span>: Reload</div>
            </div>
          </div>
        </div>
      )}

      {/* 2. Top-Left: Spec & Match Score Header */}
      <div className="absolute top-4 left-4 z-20 flex items-center gap-3">
        <div className="bg-black/60 border border-white/10 rounded-xl px-4 py-2 flex items-center gap-3 backdrop-blur-none">
          <div
            className="w-3.5 h-3.5 rounded-full ring-2 ring-white/30"
            style={{ backgroundColor: playerColorDef.hex }}
          />
          <div className="flex flex-col">
            <span className="text-[10px] tracking-wider font-mono text-gray-400 uppercase">
              Player [{playerColorDef.name}]
            </span>
            <div className="flex items-center gap-3 text-sm font-black font-mono">
              <span className="text-white">KILLS: <span className="text-green-400">{stats.kills}</span></span>
              <span className="text-gray-500">|</span>
              <span className="text-white">DEATHS: <span className="text-red-400">{stats.deaths}</span></span>
              <span className="text-gray-500">|</span>
              <span className="text-cyan-400 font-bold">SCORE: {stats.score}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Top-Right: Killfeed & Quick Actions */}
      <div className="absolute top-4 right-4 z-20 flex flex-col items-end gap-3 max-w-sm pointer-events-none">
        {/* Quick buttons */}
        <div className="flex items-center gap-2 pointer-events-auto bg-black/60 border border-white/10 rounded-2xl p-1.5 backdrop-blur-sm shadow-xl">
          <button
            onClick={(e) => {
              e.stopPropagation();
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
            }}
            onPointerDown={(e) => {
              e.stopPropagation();
              if (!document.fullscreenElement) {
                document.documentElement.requestFullscreen().catch(() => {});
              } else {
                if (document.exitFullscreen) {
                  document.exitFullscreen().catch(() => {});
                }
              }
            }}
            className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer select-none"
            title="Toggle Fullscreen"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-5v4m0-4h-4m4 4l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
            </svg>
          </button>
          <button
            onClick={onToggleMute}
            className="p-2 rounded-xl hover:bg-white/10 text-gray-300 hover:text-white transition-colors"
            title={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            onClick={onPause}
            className="px-3 py-2 rounded-xl hover:bg-white/10 text-gray-300 hover:text-white transition-colors flex items-center gap-1.5"
            title="Pause Match"
          >
            <Pause className="w-4 h-4" />
            <span className="text-xs font-mono font-bold">MENU</span>
          </button>
        </div>

        {/* Dynamic Kill Feed */}
        <div className="flex flex-col gap-1.5 w-full items-end mt-1">
          {killFeed.slice(-4).map((entry) => {
            const killerDef = CHARACTER_COLORS[entry.killerColor] || { hex: '#FFF' };
            const victimDef = CHARACTER_COLORS[entry.victimColor] || { hex: '#FFF' };
            return (
              <div
                key={entry.id}
                className="bg-black/70 border border-white/10 rounded-lg px-3 py-1.5 text-xs font-mono flex items-center gap-2 shadow-lg animate-fade-in"
              >
                <span className="font-bold" style={{ color: killerDef.hex }}>
                  {entry.killerName}
                </span>
                <span className="text-gray-400 text-[10px] bg-white/10 px-1.5 py-0.5 rounded">
                  {entry.weapon.toUpperCase()}
                  {entry.isHeadshot && <span className="text-red-400 ml-1">★HEADSHOT</span>}
                </span>
                <span className="font-bold" style={{ color: victimDef.hex }}>
                  {entry.victimName}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. Center: Minimalist Crosshair & Dynamic Hit Marker */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="relative w-12 h-12 flex items-center justify-center">
          {/* Default Crosshair */}
          <div className="w-1.5 h-1.5 bg-white/90 rounded-full shadow-[0_0_8px_rgba(255,255,255,0.8)]" />
          <div className="absolute w-3.5 h-[2px] bg-white/70 -left-4" />
          <div className="absolute w-3.5 h-[2px] bg-white/70 -right-4" />
          <div className="absolute h-3.5 w-[2px] bg-white/70 -top-4" />
          <div className="absolute h-3.5 w-[2px] bg-white/70 -bottom-4" />

          {/* Hit Confirmation Marker */}
          {hitMarker.active && Date.now() - hitMarker.time < 160 && (
            <div
              className={`absolute inset-0 flex items-center justify-center transition-transform scale-110 ${
                hitMarker.isHeadshot ? 'text-red-500' : 'text-white'
              }`}
            >
              {/* Four diagonal tick marks */}
              <div className="absolute w-3.5 h-[2px] bg-current -rotate-45 -translate-x-3 -translate-y-3" />
              <div className="absolute w-3.5 h-[2px] bg-current rotate-45 translate-x-3 -translate-y-3" />
              <div className="absolute w-3.5 h-[2px] bg-current rotate-45 -translate-x-3 translate-y-3" />
              <div className="absolute w-3.5 h-[2px] bg-current -rotate-45 translate-x-3 translate-y-3" />
            </div>
          )}
        </div>
      </div>

      {/* 5. 3D Floating Damage Numbers (Screen-projected) */}
      {damageIndicators.map((ind) => (
        <div
          key={ind.id}
          className="absolute font-black font-mono text-sm pointer-events-none transition-transform"
          style={{
            left: `${ind.x}%`,
            top: `${ind.y}%`,
            color: ind.color,
            opacity: ind.opacity,
            transform: `translate(-50%, -50%) scale(${ind.isHeadshot ? 1.4 : 1})`,
            textShadow: '0 2px 4px rgba(0,0,0,0.8)',
          }}
        >
          {ind.isHeadshot ? `CRIT -${ind.damage}!` : `-${ind.damage}`}
        </div>
      ))}

      {/* 6. Bottom Dock: Health, Weapons, and Ammo (Zero Center Occlusion) */}
      <div className="absolute bottom-20 left-1/2 -translate-x-1/2 w-[94vw] max-w-[960px] flex items-end justify-between pointer-events-none z-15">
        {/* Left: Health & Vitals */}
        <div className="bg-[#12141f]/90 border border-white/10 rounded-2xl p-4 min-w-[200px] shadow-2xl flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs font-mono font-bold">
            <span className="flex items-center gap-1.5 text-red-400">
              <Shield className="w-4 h-4" /> HEALTH
            </span>
            <span className="text-xl font-black text-white">{health}</span>
          </div>
          {/* Health Bar */}
          <div className="w-full h-3 bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full transition-all duration-150 rounded-full"
              style={{
                width: `${healthPercent}%`,
                backgroundColor: health > 30 ? playerColorDef.hex : '#EF4444',
              }}
            />
          </div>
        </div>

        {/* Center: Clean Weapon Hotbar */}
        <div className="hidden md:flex items-center gap-2 bg-[#12141f]/90 border border-white/10 rounded-2xl p-2 shadow-2xl pointer-events-auto">
          {weaponSlots.map((type, idx) => {
            const cfg = WEAPON_CONFIGS[type];
            const isCurrent = activeWeapon === type;
            return (
              <button
                key={type}
                onClick={() => onSelectWeapon(type)}
                className={`px-3 py-2 rounded-xl flex items-center gap-2 transition-all font-mono text-xs ${
                  isCurrent
                    ? 'bg-white/15 border border-white/30 text-white font-bold shadow-md'
                    : 'text-gray-400 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <span className="text-gray-500 font-bold">{idx + 1}</span>
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: cfg.colorHex }}
                />
                <span className="uppercase">{cfg.name}</span>
              </button>
            );
          })}
        </div>

        {/* Right: Ammo Counter & Active Weapon readout */}
        <div className="bg-[#12141f]/90 border border-white/10 rounded-2xl p-4 min-w-[190px] shadow-2xl flex flex-col items-end gap-1">
          <div className="flex items-center gap-2">
            <span
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: currentWeaponCfg.colorHex }}
            />
            <span className="font-mono font-black text-sm uppercase tracking-wide text-white">
              {currentWeaponCfg.name}
            </span>
          </div>

          <div className="flex items-baseline gap-1 font-mono">
            {isReloading ? (
              <span className="text-yellow-400 text-sm font-bold animate-pulse">
                RELOADING...
              </span>
            ) : (
              <>
                <span
                  className="text-3xl font-black"
                  style={{ color: ammo > 0 ? currentWeaponCfg.colorHex : '#EF4444' }}
                >
                  {ammo}
                </span>
                <span className="text-gray-400 text-lg font-bold">/{magSize}</span>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
