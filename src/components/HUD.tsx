import React from 'react';
import {
  Shield,
  Crosshair as CrosshairIcon,
  Pause,
  Volume2,
  VolumeX,
  RotateCw,
  Skull,
  AlertTriangle,
  Flag,
  Trophy,
} from 'lucide-react';
import {
  CharacterColor,
  CHARACTER_COLORS,
  CTFState,
  DamageIndicator,
  GameMode,
  HitMarkerState,
  KillFeedEntry,
  LanguageCode,
  MinimapSnapshot,
  PlayerStats,
  SectorDominationState,
  TeamScoreState,
  WeaponType,
} from '../types/game';
import { WEAPON_CONFIGS } from '../game/weapons';
import { Minimap } from './Minimap';

interface HUDProps {
  health: number;
  maxHealth: number;
  ammo: number;
  magSize: number;
  isReloading: boolean;
  reloadProgress?: number;
  activeWeapon: WeaponType;
  playerColor: CharacterColor;
  killFeed: KillFeedEntry[];
  hitMarker: HitMarkerState;
  damageIndicators: DamageIndicator[];
  stats: PlayerStats;
  onSelectWeapon: (weapon: WeaponType) => void;
  onPause: () => void;
  isPointerLocked: boolean;
  allowUnlockedPlay: boolean;
  onRequestPointerLock: () => void;
  isMobile: boolean;
  isMuted: boolean;
  onToggleMute: () => void;
  isDead?: boolean;
  respawnCountdown?: number;
  killerInfo?: {
    name: string;
    color: CharacterColor;
    weapon?: WeaponType;
  } | null;
  gameMode?: GameMode;
  mapId?: string;
  sectorState?: SectorDominationState | null;
  ctfState?: CTFState | null;
  teamScoreState?: TeamScoreState | null;
  autoAimLocked?: boolean;
  minimapSnapshot?: MinimapSnapshot | null;
  isCrouching?: boolean;
  isAds?: boolean;
  hasLegendaryAwp?: boolean;
  showHitMarker?: boolean;
  showKillFeed?: boolean;
  showFps?: boolean;
  fps?: number;
  language?: LanguageCode;
  brDropPhase?: 'plane' | 'freefall' | 'parachute' | 'grounded';
  onNextRound?: () => void;
  onMainMenu?: () => void;
}

export const HUD: React.FC<HUDProps> = ({
  health,
  maxHealth,
  ammo,
  magSize,
  isReloading,
  reloadProgress = 0,
  activeWeapon,
  playerColor,
  killFeed,
  hitMarker,
  damageIndicators,
  stats,
  onSelectWeapon,
  onPause,
  isPointerLocked,
  allowUnlockedPlay,
  onRequestPointerLock,
  isMobile,
  isMuted,
  onToggleMute,
  isDead = false,
  respawnCountdown = 0,
  killerInfo = null,
  gameMode = 'ffa',
  mapId = 'prism',
  sectorState = null,
  ctfState = null,
  teamScoreState = null,
  autoAimLocked = false,
  minimapSnapshot = null,
  isCrouching = false,
  isAds = false,
  hasLegendaryAwp = false,
  showHitMarker = true,
  showKillFeed = true,
  showFps = true,
  fps = 60,
  language: _language = 'en',
  brDropPhase = 'grounded',
  onNextRound,
  onMainMenu,
}) => {
  const currentWeaponCfg = WEAPON_CONFIGS[activeWeapon];
  const playerColorDef = CHARACTER_COLORS[playerColor];

  const weaponSlots: WeaponType[] =
    gameMode === 'sniper_duel'
      ? ['sniper']
      : ['rifle', 'pistol', 'shotgun', 'sniper', 'rocket'];
  const healthPercent = Math.max(0, Math.min(100, (health / maxHealth) * 100));
  const reloadPct = Math.round(Math.max(0, Math.min(1, reloadProgress)) * 100);
  const isSectorMode = gameMode === 'sector_domination' && sectorState !== null;
  const isCTFMode = gameMode === 'ctf' && ctfState !== null;
  const isTeamMode = gameMode === 'team' && teamScoreState !== null;

  const formatTimer = (secs: number) => {
    const s = Math.max(0, Math.floor(secs));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r.toString().padStart(2, '0')}`;
  };

  const toggleFullscreen = (e: React.SyntheticEvent) => {
    e.stopPropagation();
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else if (document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  };

  const killerColorDef = killerInfo
    ? CHARACTER_COLORS[killerInfo.color] || { hex: '#FFF' }
    : { hex: '#FFF' };

  return (
    <div className="absolute inset-0 pointer-events-none select-none overflow-hidden">
      {/* 1. Fullscreen Death Vignette & Elimination Screen */}
      {isDead && (
        <div className="absolute inset-0 z-35 flex flex-col items-center justify-center pointer-events-none animate-fadeIn">
          {/* Blood-red edge vignette */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_35%,rgba(185,28,28,0.4)_70%,rgba(69,10,10,0.88)_100%)] animate-pulse" />
          <div className="absolute inset-0 bg-black/40 backdrop-blur-[1px]" />

          {/* Central Elimination Notice Card */}
          <div className="relative z-10 flex flex-col items-center text-center px-6 py-6 sm:px-10 sm:py-8 rounded-3xl bg-black/75 border border-red-500/40 shadow-[0_0_50px_rgba(239,68,68,0.35)] backdrop-blur-md max-w-sm sm:max-w-md w-[90vw]">
            <div className="w-16 h-16 rounded-full bg-red-600/25 border-2 border-red-500/60 flex items-center justify-center mb-3 shadow-[0_0_20px_rgba(239,68,68,0.5)]">
              <Skull className="w-9 h-9 text-red-400 animate-pulse" />
            </div>

            <div className="text-xs font-mono font-black tracking-widest text-red-400 uppercase mb-1">
              STATUS
            </div>
            <h2 className="text-3xl sm:text-4xl font-black font-mono tracking-tight text-white mb-3">
              YOU DIED
            </h2>

            {killerInfo ? (
              <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5 w-full mb-5 flex flex-col items-center gap-1.5">
                <span className="text-[11px] font-mono text-gray-400 uppercase">
                  Eliminated By
                </span>
                <div className="flex items-center gap-2">
                  <span
                    className="w-3.5 h-3.5 rounded-full ring-2 ring-white/30"
                    style={{ backgroundColor: killerColorDef.hex }}
                  />
                  <span
                    className="text-lg font-black font-mono"
                    style={{ color: killerColorDef.hex }}
                  >
                    {killerInfo.name}
                  </span>
                </div>
                {killerInfo.weapon && (
                  <span className="text-xs font-mono text-gray-300 bg-white/10 px-2 py-0.5 rounded-full uppercase mt-0.5">
                    with {killerInfo.weapon}
                  </span>
                )}
              </div>
            ) : (
              <div className="text-sm font-mono text-gray-400 mb-5">
                Eliminated in combat
              </div>
            )}

            {/* Respawn Countdown */}
            <div className="flex flex-col items-center gap-2 w-full">
              <div className="flex items-center gap-2 text-cyan-400 font-mono font-bold text-xs uppercase tracking-wider">
                <RotateCw className="w-3.5 h-3.5 animate-spin" />
                <span>Respawning in {respawnCountdown}s</span>
              </div>
              <div className="w-48 h-2 bg-white/15 rounded-full overflow-hidden">
                <div
                  className="h-full bg-cyan-400 rounded-full transition-all duration-200"
                  style={{
                    width: `${Math.min(100, Math.max(10, ((3 - respawnCountdown) / 3) * 100))}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 1b. Sector Domination Top-Center Scoreboard, Timer & Sector A/B Bars */}
      {isSectorMode && sectorState && (
        <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-25 flex flex-col items-center gap-1.5 w-[56vw] sm:w-auto max-w-md pointer-events-none">
          {/* Scoreboard + Match Timer */}
          <div className="bg-black/75 border border-white/15 rounded-xl px-2.5 py-1 flex items-center gap-2 sm:gap-3 shadow-xl backdrop-blur-sm">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] sm:text-xs font-mono font-black text-red-400 tracking-wide">
                INV
              </span>
              <span className="px-1.5 py-0.5 rounded bg-red-600/30 border border-red-500/40 text-xs sm:text-sm font-mono font-black text-white">
                {sectorState.roundScores.invaders}
              </span>
            </div>

            <div className="flex flex-col items-center px-2 border-x border-white/10">
              {sectorState.phase === 'prep' ? (
                <span className="text-xs sm:text-sm font-mono font-black text-amber-400 animate-pulse whitespace-nowrap">
                  PREP {sectorState.prepTimeRemaining}s
                </span>
              ) : (
                <span className="text-xs sm:text-sm font-mono font-black text-white whitespace-nowrap">
                  {formatTimer(sectorState.roundTimeRemaining)}
                </span>
              )}
              <span className="text-[9px] font-mono font-bold text-gray-400 uppercase leading-none">
                R{sectorState.roundNumber} · {sectorState.playerTeam === 'invaders' ? 'INV' : 'DEF'}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="px-1.5 py-0.5 rounded bg-blue-600/30 border border-blue-500/40 text-xs sm:text-sm font-mono font-black text-white">
                {sectorState.roundScores.defenders}
              </span>
              <span className="text-[10px] sm:text-xs font-mono font-black text-blue-400 tracking-wide">
                DEF
              </span>
            </div>
          </div>

          {/* Sector A & Sector B Progress Indicators */}
          <div className="grid grid-cols-2 gap-1.5 sm:gap-2 w-full">
            {sectorState.sectors.map((sec) => {
              const isInv = sec.owner === 'invaders';
              const isContested = sec.status === 'contested';
              const isAlert =
                (sec.owner === 'defenders' && (sec.status === 'capturing' || isContested)) ||
                (sec.owner === 'invaders' && (sec.status === 'decapping' || isContested));

              return (
                <div
                  key={sec.id}
                  className={`rounded-lg px-2 py-1 border backdrop-blur-sm transition-colors ${
                    isAlert
                      ? 'bg-black/85 border-amber-400 animate-pulse'
                      : isInv
                        ? 'bg-red-950/75 border-red-500/60'
                        : 'bg-blue-950/75 border-blue-500/60'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] sm:text-xs font-mono font-black">
                    <span className={isInv ? 'text-red-300' : 'text-blue-300'}>
                      SEC {sec.id}
                    </span>
                    <span className="text-[9px] sm:text-[10px] font-bold text-white">
                      {isContested ? (
                        <span className="text-amber-300">CONTEST</span>
                      ) : isInv ? (
                        <span className="text-red-300">HOLD {Math.ceil(sec.holdTimer)}s</span>
                      ) : sec.status === 'capturing' ? (
                        <span className="text-red-300">{sec.captureProgress}%</span>
                      ) : (
                        <span className="text-blue-300">SAFE</span>
                      )}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-black/50 rounded-full overflow-hidden mt-1">
                    <div
                      className={`h-full transition-all duration-100 rounded-full ${
                        isContested
                          ? 'bg-amber-400'
                          : isInv
                            ? 'bg-red-500'
                            : sec.captureProgress > 0
                              ? 'bg-red-400'
                              : 'bg-blue-500'
                      }`}
                      style={{
                        width: `${isInv ? Math.max(4, (sec.holdTimer / sec.holdDuration) * 100) : Math.max(sec.captureProgress > 0 ? sec.captureProgress : 100, 4)}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Dynamic Notification Banner (UNDER ATTACK / CAPTURED / PREP) */}
          {sectorState.notification && (
            <div
              className={`px-3 py-1.5 rounded-xl border shadow-2xl flex items-center gap-2 text-center animate-fadeIn ${
                sectorState.notification.teamColor === 'red'
                  ? 'bg-red-600/90 border-red-300 text-white'
                  : sectorState.notification.teamColor === 'blue'
                    ? 'bg-blue-600/90 border-blue-300 text-white'
                    : 'bg-amber-500/90 border-amber-200 text-black'
              }`}
            >
              {sectorState.notification.type === 'under_attack' ? (
                <AlertTriangle className="w-4 h-4 shrink-0 animate-bounce" />
              ) : (
                <Flag className="w-4 h-4 shrink-0" />
              )}
              <div className="flex flex-col leading-tight text-left">
                <span className="text-[11px] sm:text-xs font-mono font-black tracking-wide uppercase">
                  {sectorState.notification.title}
                </span>
                <span className="text-[9px] sm:text-[10px] font-mono opacity-90 hidden sm:block">
                  {sectorState.notification.subtitle}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 1b-ii. Team Deathmatch Top-Center Scoreboard */}
      {isTeamMode && teamScoreState && (
        <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-25 flex flex-col items-center gap-1 pointer-events-none">
          <div className="bg-black/75 border border-white/15 rounded-xl px-3 py-1.5 flex items-center gap-3 shadow-xl backdrop-blur-sm">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] sm:text-xs font-mono font-black text-red-400">RED</span>
              <span className="px-2 py-0.5 rounded bg-red-600/35 border border-red-500/50 text-xs sm:text-sm font-mono font-black text-white">
                {teamScoreState.redScore}
              </span>
            </div>

            <div className="flex flex-col items-center px-2 border-x border-white/15">
              <span className="text-xs sm:text-sm font-mono font-black text-white">
                {formatTimer(teamScoreState.timeRemaining)}
              </span>
              <span className="text-[9px] font-mono font-bold text-gray-400 leading-none">
                TDM · {teamScoreState.targetKills}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="px-2 py-0.5 rounded bg-blue-600/35 border border-blue-500/50 text-xs sm:text-sm font-mono font-black text-white">
                {teamScoreState.blueScore}
              </span>
              <span className="text-[10px] sm:text-xs font-mono font-black text-blue-400">BLUE</span>
            </div>
          </div>
        </div>
      )}

      {/* 1b-ii-b. Sniper Duel Top-Center Mode Badge */}
      {gameMode === 'sniper_duel' && (
        <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-25 pointer-events-none">
          <div className="bg-black/75 border border-emerald-400/40 rounded-xl px-3.5 py-1 flex items-center gap-2 shadow-xl backdrop-blur-sm">
            <CrosshairIcon className="w-3.5 h-3.5 text-emerald-400" />
            <span className="text-[10px] sm:text-xs font-mono font-black text-emerald-300 uppercase tracking-wider">
              SNIPER ROOFTOPS · SNIPER ONLY
            </span>
          </div>
        </div>
      )}

      {/* 1b-iii. Capture The Flag Top-Center Scoreboard & Flag Status */}
      {isCTFMode && ctfState && (
        <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-25 flex flex-col items-center gap-1.5 w-[56vw] sm:w-auto max-w-md pointer-events-none">
          <div className="bg-black/75 border border-white/15 rounded-xl px-3 py-1 flex items-center gap-2.5 sm:gap-3 shadow-xl backdrop-blur-sm">
            <div className="flex items-center gap-1.5">
              <Flag className="w-3.5 h-3.5 text-red-400 fill-red-400" />
              <span className="px-2 py-0.5 rounded bg-red-600/35 border border-red-500/50 text-xs sm:text-sm font-mono font-black text-white">
                {ctfState.redScore}/{ctfState.targetCaptures}
              </span>
            </div>

            <div className="flex flex-col items-center px-2 border-x border-white/15">
              <span className="text-xs sm:text-sm font-mono font-black text-white">
                {formatTimer(ctfState.timeRemaining)}
              </span>
              <span className="text-[9px] font-mono font-bold text-amber-300 leading-none uppercase">
                CTF · {ctfState.playerTeam}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="px-2 py-0.5 rounded bg-blue-600/35 border border-blue-500/50 text-xs sm:text-sm font-mono font-black text-white">
                {ctfState.blueScore}/{ctfState.targetCaptures}
              </span>
              <Flag className="w-3.5 h-3.5 text-blue-400 fill-blue-400" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 w-full text-[9px] sm:text-[10px] font-mono font-bold">
            {(['red', 'blue'] as const).map((t) => {
              const fl = ctfState.flags[t];
              const isRed = t === 'red';
              return (
                <div
                  key={t}
                  className={`rounded-lg px-2 py-0.5 border flex items-center justify-between gap-1 backdrop-blur-sm ${
                    isRed
                      ? 'bg-red-950/75 border-red-500/55 text-red-200'
                      : 'bg-blue-950/75 border-blue-500/55 text-blue-200'
                  }`}
                >
                  <span className="font-black uppercase">{isRed ? 'RED FLAG' : 'BLUE FLAG'}</span>
                  <span className="truncate text-white">
                    {fl.status === 'at_base'
                      ? 'AT BASE'
                      : fl.status === 'carried'
                        ? `TAKEN (${fl.carrierName || '?'})`
                        : `DROP ${Math.ceil(fl.returnTimer)}s`}
                  </span>
                </div>
              );
            })}
          </div>

          {ctfState.playerCarryingFlag && (
            <div className="px-3 py-1 rounded-xl bg-amber-400/95 border border-yellow-100 text-slate-900 text-[10px] sm:text-xs font-mono font-black uppercase shadow-lg animate-pulse">
              KAMU MEMBAWA BENDERA MUSUH — BAWA KE MARKAS!
            </div>
          )}

          {ctfState.notification && (
            <div
              className={`px-3 py-1 rounded-xl border shadow-xl flex items-center gap-2 ${
                ctfState.notification.teamColor === 'red'
                  ? 'bg-red-600/90 border-red-300 text-white'
                  : ctfState.notification.teamColor === 'blue'
                    ? 'bg-blue-600/90 border-blue-300 text-white'
                    : 'bg-amber-500/90 border-amber-200 text-black'
              }`}
            >
              <Flag className="w-3.5 h-3.5 shrink-0" />
              <div className="flex flex-col leading-tight text-left">
                <span className="text-[11px] font-mono font-black uppercase">
                  {ctfState.notification.title}
                </span>
                <span className="text-[9px] font-mono opacity-90 hidden sm:block">
                  {ctfState.notification.subtitle}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 1c. Round Victory Screen for Sector Domination */}
      {isSectorMode && sectorState?.phase === 'round_end' && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 pointer-events-auto">
          <div
            className={`max-w-md w-full rounded-3xl p-6 sm:p-8 border-2 shadow-2xl text-center bg-[#121522] ${
              sectorState.roundWinner === 'invaders'
                ? 'border-red-500/70 shadow-red-500/30'
                : 'border-blue-500/70 shadow-blue-500/30'
            }`}
          >
            <div
              className={`w-16 h-16 rounded-2xl mx-auto mb-3 flex items-center justify-center border ${
                sectorState.roundWinner === 'invaders'
                  ? 'bg-red-500/20 border-red-400 text-red-400'
                  : 'bg-blue-500/20 border-blue-400 text-blue-400'
              }`}
            >
              <Trophy className="w-9 h-9" />
            </div>

            <div className="text-xs font-mono font-bold text-gray-400 uppercase tracking-widest mb-1">
              ROUND {sectorState.roundNumber} SELESAI
            </div>
            <h2
              className={`text-2xl sm:text-3xl font-black font-mono uppercase tracking-tight mb-2 ${
                sectorState.roundWinner === 'invaders' ? 'text-red-400' : 'text-blue-400'
              }`}
            >
              {sectorState.roundWinner === 'invaders'
                ? 'INVADERS WIN!'
                : 'DEFENDERS WIN!'}
            </h2>
            <p className="text-xs sm:text-sm text-gray-300 mb-5">
              {sectorState.roundEndReason}
            </p>

            {/* Scoreboard */}
            <div className="grid grid-cols-2 gap-3 bg-black/40 border border-white/10 rounded-2xl p-4 mb-5 font-mono">
              <div className="flex flex-col items-center">
                <span className="text-[11px] font-bold text-red-400">INVADERS</span>
                <span className="text-3xl font-black text-white">
                  {sectorState.roundScores.invaders}
                </span>
              </div>
              <div className="flex flex-col items-center border-l border-white/10">
                <span className="text-[11px] font-bold text-blue-400">DEFENDERS</span>
                <span className="text-3xl font-black text-white">
                  {sectorState.roundScores.defenders}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              {onNextRound && (
                <button
                  onClick={onNextRound}
                  className="flex-1 py-3 px-4 rounded-xl font-mono font-black text-sm text-black bg-gradient-to-r from-cyan-400 to-green-400 hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer"
                >
                  NEXT ROUND ({sectorState.roundNumber + 1})
                </button>
              )}
              {onMainMenu && (
                <button
                  onClick={onMainMenu}
                  className="py-3 px-4 rounded-xl font-mono font-bold text-sm text-gray-200 bg-white/10 hover:bg-white/20 border border-white/15 transition-all cursor-pointer"
                >
                  MAIN MENU
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. Click-to-Play Overlay if Pointer Lock lost (Desktop, only when alive & grounded) */}
      {!isPointerLocked &&
        !isMobile &&
        !allowUnlockedPlay &&
        !isDead &&
        !(gameMode === 'battle_royale' && brDropPhase !== 'grounded') &&
        sectorState?.phase !== 'round_end' && (
        <div
          onClick={onRequestPointerLock}
          className="pointer-events-auto absolute inset-0 bg-black/45 backdrop-blur-[2px] flex flex-col items-center justify-center cursor-pointer z-40 transition-opacity p-4"
        >
          <div className="bg-[#181a24] border border-white/10 rounded-2xl p-6 sm:p-8 max-w-md w-full text-center shadow-2xl">
            <div className="w-14 h-14 rounded-full bg-cyan-500/20 text-cyan-400 flex items-center justify-center mx-auto mb-3 border border-cyan-500/40">
              <CrosshairIcon className="w-7 h-7 animate-pulse" />
            </div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white mb-1.5">
              CLICK TO RESUME COMBAT
            </h2>
            <p className="text-gray-400 text-xs sm:text-sm mb-5">
              Click to lock mouse cursor (or drag to look &amp; click to shoot).
            </p>
            <div className="grid grid-cols-2 gap-2.5 text-xs text-left bg-black/40 p-3.5 rounded-xl border border-white/5 font-mono">
              <div><span className="text-cyan-400 font-bold">WASD</span>: Move</div>
              <div><span className="text-cyan-400 font-bold">Space / C</span>: Jump / Crouch</div>
              <div><span className="text-cyan-400 font-bold">L-Click</span>: Shoot</div>
              <div><span className="text-cyan-400 font-bold">R-Click</span>: Aim (ADS)</div>
              <div><span className="text-cyan-400 font-bold">1-5 / Wheel</span>: Weapons</div>
              <div><span className="text-cyan-400 font-bold">R</span>: Reload</div>
            </div>
          </div>
        </div>
      )}

      {/* 3. Top-Left: Compact Match Score + Sleek Health Bar + Compact Minimap Radar */}
      <div className="absolute top-2.5 left-2.5 z-20 flex flex-col items-start gap-1 max-w-[44vw]">
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="bg-black/70 border border-white/15 rounded-xl px-2 py-1 flex items-center gap-1.5 shadow-lg">
            <div
              className="w-2 h-2 rounded-full ring-2 ring-white/25 shrink-0"
              style={{ backgroundColor: playerColorDef.hex }}
            />
            <div className="flex items-center gap-1.5 text-[11px] sm:text-sm font-black font-mono whitespace-nowrap">
              <span className="text-white">
                K <span className="text-green-400">{stats.kills}</span>
                {!isSectorMode && !isCTFMode && !isTeamMode && (
                  <span className="text-gray-500 font-normal">/20</span>
                )}
              </span>
              <span className="text-white/20">|</span>
              <span className="text-white">
                D <span className="text-red-400">{stats.deaths}</span>
              </span>
              <span className="text-white/20 hidden sm:inline">|</span>
              <span className="text-cyan-400 font-bold hidden sm:inline">
                {stats.score} PTS
              </span>
            </div>
          </div>

          {/* Mobile-only compact Health pill tucked neatly alongside Score at Top-Left */}
          {isMobile && (
            <div className="bg-black/70 border border-white/15 rounded-xl px-2 py-1 flex items-center gap-1.5 w-[104px] shadow-lg">
              <Shield className="w-3 h-3 text-red-400 shrink-0" />
              <div className="flex-1 h-1.5 bg-white/15 rounded-full overflow-hidden">
                <div
                  className="h-full transition-all duration-150 rounded-full"
                  style={{
                    width: `${healthPercent}%`,
                    backgroundColor: health > 30 ? playerColorDef.hex : '#EF4444',
                  }}
                />
              </div>
              <span className="text-[11px] font-black font-mono text-white tabular-nums">
                {health}
              </span>
            </div>
          )}
        </div>

        {/* Live 2D Minimap showing Sector A/B and Players */}
        <div className="flex items-start gap-1.5">
          <Minimap mapId={mapId} snapshot={minimapSnapshot} isMobile={isMobile} />
          <div className="flex flex-col gap-1 items-start">
            {showFps && (
              <div className="bg-black/70 border border-cyan-400/35 rounded-lg px-2 py-0.5 text-[10px] font-mono font-black text-cyan-300 shadow tabular-nums">
                {fps} FPS
              </div>
            )}
            {isCrouching && (
              <div className="bg-amber-500/25 border border-amber-400/60 rounded-lg px-2 py-0.5 text-[9px] font-mono font-bold text-amber-300">
                CROUCH
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 4. Top-Right: Quick Actions + Mobile Weapon/Ammo Bar + Compact Killfeed */}
      <div className="absolute top-2.5 right-2.5 z-[45] flex flex-col items-end gap-1 max-w-[44vw]">
        <div className="flex items-center gap-1 pointer-events-auto bg-black/70 border border-white/15 rounded-xl p-1 shadow-lg">
          <button
            onClick={(e) => {
              e.stopPropagation();
              toggleFullscreen(e);
            }}
            onTouchStart={(e) => e.stopPropagation()}
            className="p-1.5 sm:p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer select-none touch-manipulation"
            title="Toggle Fullscreen"
          >
            <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-5v4m0-4h-4m4 4l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
            </svg>
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleMute();
            }}
            onTouchStart={(e) => e.stopPropagation()}
            className="p-1.5 sm:p-2 rounded-lg hover:bg-white/10 text-gray-300 hover:text-white transition-colors cursor-pointer touch-manipulation"
            title={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted ? <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-red-400" /> : <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onPause();
            }}
            onTouchStart={(e) => e.stopPropagation()}
            className="px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg hover:bg-white/10 text-gray-200 hover:text-white transition-colors flex items-center gap-1 cursor-pointer touch-manipulation"
            title="Pause Match"
          >
            <Pause className="w-3.5 h-3.5" />
            <span className="text-[10px] sm:text-[11px] font-mono font-bold">MENU</span>
          </button>
        </div>

        {/* Mobile-only compact Ammo & Weapon bar tucked at Top-Right */}
        {isMobile && (
          <div className="pointer-events-auto bg-black/70 border border-white/15 rounded-xl px-2.5 py-1 flex items-center gap-2 shadow-lg">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: currentWeaponCfg.colorHex }}
            />
            <span className="font-mono font-bold text-[10px] uppercase text-gray-200 whitespace-nowrap">
              {currentWeaponCfg.name}
            </span>
            <span className="text-white/20">|</span>
            {isReloading ? (
              <div className="flex items-center gap-1">
                <span className="text-yellow-400 text-[10px] font-mono font-bold animate-pulse">
                  {reloadPct}%
                </span>
                <div className="w-7 h-1.5 bg-white/15 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-yellow-400 rounded-full transition-all duration-75"
                    style={{ width: `${reloadPct}%` }}
                  />
                </div>
              </div>
            ) : (
              <span className="font-mono text-[11px] font-black tabular-nums">
                <span style={{ color: ammo > 0 ? currentWeaponCfg.colorHex : '#EF4444' }}>
                  {ammo}
                </span>
                <span className="text-gray-400 font-bold">/{magSize}</span>
              </span>
            )}
          </div>
        )}

        {/* Dynamic Kill Feed (compact on mobile so it stays clear of right-side ADS/Reload buttons) */}
        {showKillFeed && (
          <div className="flex flex-col gap-1 items-end mt-0.5">
            {killFeed.slice(isMobile ? -2 : -3).map((entry) => {
              const killerDef = CHARACTER_COLORS[entry.killerColor] || { hex: '#FFF' };
              const victimDef = CHARACTER_COLORS[entry.victimColor] || { hex: '#FFF' };
              return (
                <div
                  key={entry.id}
                  className="bg-black/65 border border-white/10 rounded-lg px-2 py-0.5 sm:py-1 text-[9px] sm:text-xs font-mono flex items-center gap-1 shadow-md"
                >
                  <span className="font-bold truncate max-w-[64px] sm:max-w-[110px]" style={{ color: killerDef.hex }}>
                    {entry.killerName}
                  </span>
                  <span className="text-gray-300 text-[8px] sm:text-[10px] bg-white/10 px-1 py-0.5 rounded uppercase">
                    {entry.weapon}
                    {entry.isHeadshot && <span className="text-red-400 ml-0.5">★</span>}
                  </span>
                  <span className="font-bold truncate max-w-[64px] sm:max-w-[110px]" style={{ color: victimDef.hex }}>
                    {entry.victimName}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 5A. Tactical Sniper Scope Overlay when Aiming Down Sights with Sniper */}
      {!isDead && isAds && activeWeapon === 'sniper' && hasLegendaryAwp && (
        <div className="fixed inset-0 pointer-events-none z-20 flex items-center justify-center overflow-hidden">
          {/* Royal Obsidian-Indigo Vignette Outer Mask */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle min(44vw, 44vh) at center, rgba(0,245,255,0.03) 0%, transparent 72%, rgba(251,191,36,0.12) 89%, rgba(8,10,24,0.92) 95%, #03050d 100%)',
            }}
          />

          {/* Main Sovereign Lens Frame */}
          <div className="relative w-[min(90vw,90vh)] h-[min(90vw,90vh)] rounded-full flex items-center justify-center">
            {/* Outer Imperial Gold Rim */}
            <div className="absolute inset-0 rounded-full border-[3px] border-amber-400/85 shadow-[0_0_45px_rgba(251,191,36,0.45),inset_0_0_32px_rgba(0,245,255,0.22)]" />

            {/* Counter-Rotating Sacred Geometry Outer Ring (SVG) */}
            <svg
              className="absolute inset-1 w-[calc(100%-8px)] h-[calc(100%-8px)] animate-[spin_26s_linear_infinite]"
              viewBox="0 0 400 400"
            >
              <circle
                cx="200"
                cy="200"
                r="192"
                fill="none"
                stroke="#fbbf24"
                strokeWidth="1.4"
                strokeDasharray="18 10 4 10"
                opacity="0.72"
              />
              {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                <polygon
                  key={`sg_${deg}`}
                  points="200,2 205,12 200,22 195,12"
                  fill={deg % 90 === 0 ? '#fbbf24' : '#00f5ff'}
                  transform={`rotate(${deg} 200 200)`}
                  opacity="0.9"
                />
              ))}
            </svg>

            {/* Inner Reverse-Spinning Astral Cyan Compass Ring */}
            <svg
              className="absolute inset-7 w-[calc(100%-56px)] h-[calc(100%-56px)] animate-[spin_18s_linear_infinite_reverse]"
              viewBox="0 0 360 360"
            >
              <circle
                cx="180"
                cy="180"
                r="168"
                fill="none"
                stroke="#00f5ff"
                strokeWidth="1.2"
                strokeDasharray="2 14 28 14"
                opacity="0.65"
              />
              <circle
                cx="180"
                cy="180"
                r="152"
                fill="none"
                stroke="#e879f9"
                strokeWidth="0.9"
                strokeDasharray="6 24"
                opacity="0.55"
              />
            </svg>

            {/* Precision Corner Wing Brackets */}
            <div className="absolute w-[64%] h-[64%] rounded-full border border-cyan-300/20" />
            <div className="absolute w-[22%] h-[22%] rotate-45 border border-amber-300/45 shadow-[0_0_16px_rgba(251,191,36,0.3)]" />

            {/* Iridescent Gold-Cyan Crosshair Lines */}
            <div
              className="absolute w-full h-[1.5px]"
              style={{
                background:
                  'linear-gradient(90deg, rgba(251,191,36,0.95) 0%, rgba(0,245,255,0.8) 38%, transparent 47%, transparent 53%, rgba(0,245,255,0.8) 62%, rgba(251,191,36,0.95) 100%)',
              }}
            />
            <div
              className="absolute h-full w-[1.5px]"
              style={{
                background:
                  'linear-gradient(180deg, rgba(251,191,36,0.95) 0%, rgba(0,245,255,0.8) 38%, transparent 47%, transparent 53%, rgba(0,245,255,0.8) 62%, rgba(251,191,36,0.95) 100%)',
              }}
            />

            {/* Thick Royal Side Stadia Bars */}
            <div className="absolute left-3 w-[18%] h-[4px] bg-gradient-to-r from-amber-400 via-yellow-200 to-cyan-300 rounded-r-full shadow-[0_0_10px_#fbbf24]" />
            <div className="absolute right-3 w-[18%] h-[4px] bg-gradient-to-l from-amber-400 via-yellow-200 to-cyan-300 rounded-l-full shadow-[0_0_10px_#fbbf24]" />
            <div className="absolute bottom-3 h-[16%] w-[4px] bg-gradient-to-t from-amber-400 via-fuchsia-400 to-cyan-300 rounded-t-full shadow-[0_0_10px_#00f5ff]" />

            {/* Precision Horizontal Diamond Mil-Dots */}
            {[-130, -90, -50, 50, 90, 130].map((x) => (
              <div
                key={`lmh_${x}`}
                className="absolute w-2 h-2 rotate-45 border border-amber-300 bg-cyan-300/80 shadow-[0_0_6px_#00f5ff]"
                style={{ transform: `translateX(${x}px) rotate(45deg)` }}
              />
            ))}

            {/* Precision Vertical Rangefinder Ticks (bullet drop marks) */}
            {[45, 90, 135, 180].map((y) => (
              <div
                key={`lmv_${y}`}
                className="absolute h-[1.5px] w-7 bg-gradient-to-r from-amber-300 via-cyan-300 to-amber-300 flex items-center justify-end"
                style={{ transform: `translateY(${y}px)` }}
              >
                <span className="text-[9px] font-mono font-black text-amber-200 mr-8 select-none drop-shadow-[0_0_4px_#000]">
                  {y / 45}00M
                </span>
              </div>
            ))}

            {/* Center Hollow Diamond + Micro Cyan-Gold Core Dot */}
            <div className="relative flex items-center justify-center z-10">
              <div className="w-4 h-4 rotate-45 border-[1.5px] border-amber-300 shadow-[0_0_10px_#fbbf24]" />
              <div className="absolute w-1.5 h-1.5 rounded-full bg-cyan-300 shadow-[0_0_10px_#00f5ff]" />
            </div>

            {/* Luxury Sovereign Crest Header */}
            <div className="absolute top-6 left-1/2 -translate-x-1/2 flex items-center gap-2 px-4 py-1 rounded-full bg-[#090d1e]/90 border border-amber-400/75 shadow-[0_0_20px_rgba(251,191,36,0.35)] text-[10px] sm:text-[11px] font-mono font-black tracking-[0.22em] uppercase">
              <span className="text-amber-300">✦</span>
              <span className="bg-gradient-to-r from-amber-300 via-cyan-200 to-fuchsia-300 bg-clip-text text-transparent">
                CELESTIAL SOVEREIGN · 8X
              </span>
              <span className="text-amber-300">✦</span>
            </div>

            {/* Sovereign Status Telemetry Footer */}
            <div className="absolute bottom-7 left-1/2 -translate-x-1/2 flex items-center gap-3 px-4 py-1 rounded-full bg-[#090d1e]/90 border border-cyan-300/45 text-[9px] sm:text-[10px] font-mono font-bold uppercase tracking-widest">
              <span className="text-amber-300">CORE: PRISM-XII</span>
              <span className="text-white/30">|</span>
              <span className="text-cyan-300">{isReloading ? 'RECHARGING' : 'OVERDRIVE READY'}</span>
              <span className="text-white/30">|</span>
              <span className="text-fuchsia-300">.50 AETHER</span>
            </div>
          </div>
        </div>
      )}

      {!isDead && isAds && activeWeapon === 'sniper' && !hasLegendaryAwp && (
        <div className="fixed inset-0 pointer-events-none z-20 flex items-center justify-center overflow-hidden">
          {/* Black Vignette & Lens Outer Mask */}
          <div
            className="absolute inset-0"
            style={{
              background: 'radial-gradient(circle min(44vw, 44vh) at center, transparent 0%, transparent 92%, rgba(0,0,0,0.88) 96%, #030712 100%)',
            }}
          />

          {/* Scope Reticle Outer Ring */}
          <div className="relative w-[min(88vw,88vh)] h-[min(88vw,88vh)] rounded-full border-2 border-emerald-400/50 shadow-[0_0_30px_rgba(16,185,129,0.35)] flex items-center justify-center">
            {/* Inner Precision Ticks Ring */}
            <div className="absolute inset-4 rounded-full border border-emerald-500/25 border-dashed" />

            {/* Horizontal & Vertical Crosshair Lines */}
            <div className="absolute w-full h-[1.5px] bg-emerald-400/70" />
            <div className="absolute h-full w-[1.5px] bg-emerald-400/70" />

            {/* Precision Mil-dots along horizontal line */}
            {[-120, -80, -40, 40, 80, 120].map((x) => (
              <div
                key={`mh_${x}`}
                className="absolute w-[1px] h-3 bg-emerald-300"
                style={{ transform: `translateX(${x}px)` }}
              />
            ))}

            {/* Precision Mil-dots along vertical line (bullet drop compensation) */}
            {[40, 80, 120, 160].map((y) => (
              <div
                key={`mv_${y}`}
                className="absolute h-[1px] w-4 bg-emerald-300 flex items-center justify-end"
                style={{ transform: `translateY(${y}px)` }}
              >
                <span className="text-[9px] font-mono font-bold text-emerald-400/90 mr-5 select-none">
                  {y / 40}00m
                </span>
              </div>
            ))}

            {/* Red Center Aiming Dot */}
            <div className="w-1.5 h-1.5 rounded-full bg-red-500 shadow-[0_0_8px_#ef4444] z-10" />

            {/* Tactical Scope Telemetry Readouts */}
            <div className="absolute top-6 left-1/2 -translate-x-1/2 flex items-center gap-2 px-3 py-1 rounded-full bg-black/60 border border-emerald-400/30 text-[10px] font-mono font-black text-emerald-300 uppercase tracking-widest">
              <span>APEX VECTOR · 8X SCOPE</span>
            </div>

            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-4 text-[10px] font-mono font-bold text-emerald-400/80 uppercase">
              <span>ELEV: +0.0</span>
              <span>WIND: 0.0 M/S</span>
              <span>CAL: 12.7MM</span>
            </div>
          </div>
        </div>
      )}

      {/* 5B. Center: Minimalist Crosshair & Reload Animation (when alive & not in airplane) */}
      {!isDead && !(gameMode === 'battle_royale' && brDropPhase === 'plane') && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="relative w-16 h-16 flex items-center justify-center">
            {/* Circular Reload Ring Indicator around Crosshair */}
            {isReloading && (
              <>
                <svg
                  className="w-16 h-16 absolute inset-0 -rotate-90 pointer-events-none"
                  viewBox="0 0 64 64"
                >
                  <circle
                    cx="32"
                    cy="32"
                    r="24"
                    fill="none"
                    stroke="rgba(255,255,255,0.15)"
                    strokeWidth="3.5"
                  />
                  <circle
                    cx="32"
                    cy="32"
                    r="24"
                    fill="none"
                    stroke="#FBBF24"
                    strokeWidth="3.5"
                    strokeDasharray={150.8}
                    strokeDashoffset={150.8 * (1 - Math.max(0, Math.min(1, reloadProgress)))}
                    strokeLinecap="round"
                    className="transition-all duration-75"
                  />
                </svg>

                {/* Sub-crosshair Reload Badge */}
                <div className="absolute -bottom-8 flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/85 border border-yellow-400/60 text-[10px] font-mono font-bold text-yellow-300 shadow-xl whitespace-nowrap">
                  <RotateCw className="w-2.5 h-2.5 animate-spin text-yellow-400" />
                  <span>RELOADING {reloadPct}%</span>
                </div>
              </>
            )}

            {/* Crosshair Dots & Lines (hidden if zoomed into sniper scope) */}
            {!(isAds && activeWeapon === 'sniper') && (
              <>
                <div
                  className={`w-1.5 h-1.5 rounded-full transition-colors ${
                    autoAimLocked
                      ? 'bg-amber-400 shadow-[0_0_10px_rgba(250,204,21,0.95)]'
                      : 'bg-white/90 shadow-[0_0_8px_rgba(255,255,255,0.8)]'
                  }`}
                />
                <div className={`absolute w-3.5 h-[2px] -left-4 ${autoAimLocked ? 'bg-amber-400' : 'bg-white/70'}`} />
                <div className={`absolute w-3.5 h-[2px] -right-4 ${autoAimLocked ? 'bg-amber-400' : 'bg-white/70'}`} />
                <div className={`absolute h-3.5 w-[2px] -top-4 ${autoAimLocked ? 'bg-amber-400' : 'bg-white/70'}`} />
                <div className={`absolute h-3.5 w-[2px] -bottom-4 ${autoAimLocked ? 'bg-amber-400' : 'bg-white/70'}`} />
              </>
            )}

            {/* Mobile Auto-Aim Lock Corner Brackets */}
            {autoAimLocked && isMobile && (
              <div className="absolute inset-0 pointer-events-none">
                <div className="absolute top-1 left-1 w-3 h-3 border-t-2 border-l-2 border-amber-400" />
                <div className="absolute top-1 right-1 w-3 h-3 border-t-2 border-r-2 border-amber-400" />
                <div className="absolute bottom-1 left-1 w-3 h-3 border-b-2 border-l-2 border-amber-400" />
                <div className="absolute bottom-1 right-1 w-3 h-3 border-b-2 border-r-2 border-amber-400" />
                <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-[9px] font-mono font-black text-amber-300 tracking-wider whitespace-nowrap drop-shadow">
                  LOCK
                </span>
              </div>
            )}

            {/* Hit Marker */}
            {showHitMarker && hitMarker.active && Date.now() - hitMarker.time < 160 && (
              <div
                className={`absolute inset-0 flex items-center justify-center transition-transform scale-110 ${
                  hitMarker.isHeadshot ? 'text-red-500' : 'text-white'
                }`}
              >
                <div className="absolute w-3.5 h-[2px] bg-current -rotate-45 -translate-x-3 -translate-y-3" />
                <div className="absolute w-3.5 h-[2px] bg-current rotate-45 translate-x-3 -translate-y-3" />
                <div className="absolute w-3.5 h-[2px] bg-current rotate-45 -translate-x-3 translate-y-3" />
                <div className="absolute w-3.5 h-[2px] bg-current -rotate-45 translate-x-3 translate-y-3" />
              </div>
            )}
          </div>
        </div>
      )}

      {/* 6. 3D Floating Damage Numbers (Screen-projected, when alive) */}
      {!isDead &&
        damageIndicators.map((ind) => (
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

      {/* 7. Desktop Bottom Dock (Hidden on mobile) */}
      {!isMobile && (
        <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-4 pointer-events-none z-30">
          {/* Left: Health & Vitals */}
          <div className="bg-[#12141f]/90 border border-white/10 rounded-2xl px-4 py-3 min-w-[190px] shadow-2xl flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs font-mono font-bold">
              <span className="flex items-center gap-1.5 text-red-400">
                <Shield className="w-4 h-4" /> HEALTH
              </span>
              <span className="text-xl font-black text-white">{health}</span>
            </div>
            <div className="w-full h-2.5 bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full transition-all duration-150 rounded-full"
                style={{
                  width: `${healthPercent}%`,
                  backgroundColor: health > 30 ? playerColorDef.hex : '#EF4444',
                }}
              />
            </div>
          </div>

          {/* Center: Clean Weapon Hotbar (hidden in BR since weapons come from backpack loot) */}
          {gameMode !== 'battle_royale' && (
          <div className="hidden md:flex items-center gap-1.5 bg-[#12141f]/90 border border-white/10 rounded-2xl p-1.5 shadow-2xl pointer-events-auto">
            {weaponSlots.map((type, idx) => {
              const cfg = WEAPON_CONFIGS[type];
              const isCurrent = activeWeapon === type;
              return (
                <button
                  key={type}
                  onClick={() => onSelectWeapon(type)}
                  className={`px-3 py-2 rounded-xl flex items-center gap-2 transition-all font-mono text-xs cursor-pointer ${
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
          )}

          {/* Right: Ammo Counter & Active Weapon readout + Reload Progress Bar */}
          <div className="bg-[#12141f]/90 border border-white/10 rounded-2xl px-4 py-3 min-w-[185px] shadow-2xl flex flex-col items-end gap-1">
            <div className="flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: currentWeaponCfg.colorHex }}
              />
              <span className="font-mono font-black text-xs uppercase tracking-wide text-white">
                {currentWeaponCfg.name}
              </span>
            </div>

            <div className="flex items-baseline gap-1 font-mono">
              {isReloading ? (
                <div className="flex flex-col items-end gap-1">
                  <div className="flex items-center gap-1.5 text-yellow-400 text-xs font-bold font-mono">
                    <RotateCw className="w-3 h-3 animate-spin" />
                    <span>RELOADING {reloadPct}%</span>
                  </div>
                  <div className="w-32 h-1.5 bg-white/15 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-yellow-400 rounded-full transition-all duration-75"
                      style={{ width: `${reloadPct}%` }}
                    />
                  </div>
                </div>
              ) : (
                <>
                  <span
                    className="text-2xl font-black"
                    style={{ color: ammo > 0 ? currentWeaponCfg.colorHex : '#EF4444' }}
                  >
                    {ammo}
                  </span>
                  <span className="text-gray-400 text-base font-bold">/{magSize}</span>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
