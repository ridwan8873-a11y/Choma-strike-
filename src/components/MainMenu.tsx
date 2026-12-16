import React, { useState } from 'react';
import {
  Play,
  Settings as SettingsIcon,
  Crosshair,
  Shield,
  Flag,
  Skull,
  Users,
  Crown,
  ChevronLeft,
  Check,
  Clock,
  MapPin,
  Trophy,
  Volume2,
  VolumeX,
  Info,
  Smartphone,
  Maximize2,
  Gift,
  RotateCw,
  Sliders,
} from 'lucide-react';
import {
  CharacterColor,
  CHARACTER_COLORS,
  DominationTeam,
  FlagTeam,
  GameMode,
  GameSettings,
  WeaponType,
} from '../types/game';
import { MAPS } from '../game/maps';
import { WEAPON_CONFIGS } from '../game/weapons';
import {
  EventState,
  getClaimableEventCount,
  loadEventState,
  togglePrismSkinEquip,
} from '../game/eventSystem';
import { Lobby3DBackground } from './Lobby3DBackground';
import { MapPreviewCanvas } from './MapPreviewCanvas';
import { EventModal } from './EventModal';
import { CoinsStackSvg } from './ColorClashBannerCanvas';
import { ControlCustomizerModal } from './ControlCustomizerModal';
import { formatKeyCode, mergeCustomControls } from '../game/controlsConfig';

interface MainMenuProps {
  onStartGame: (
    mapId: string,
    mode: GameMode,
    color: CharacterColor,
    dominationTeam?: DominationTeam
  ) => void;
  settings: GameSettings;
  onUpdateSettings: (settings: GameSettings) => void;
  initialColor: CharacterColor;
  initialMap: string;
  initialMode?: GameMode;
  isMuted?: boolean;
  onToggleMute?: () => void;
  eventState?: EventState;
  onUpdateEventState?: (next: EventState) => void;
}

interface ModeDefinition {
  id: GameMode;
  shortTitle: string;
  title: string;
  subtitle: string;
  description: string;
  playersLabel: string;
  timeLabel: string;
  accentBg: string;
  cardTint: string;
  icon: React.FC<{ className?: string }>;
}

const SELECTABLE_MODES: ModeDefinition[] = [
  {
    id: 'ffa',
    shortTitle: 'Deathmatch',
    title: 'DEATHMATCH',
    subtitle: 'Kill as many enemies as you can!',
    description: 'Semua pemain bertarung individu. Raih eliminasi terbanyak sebelum waktu habis!',
    playersLabel: '8 Solo',
    timeLabel: '5:00',
    accentBg: 'from-red-500 to-red-700',
    cardTint: 'from-red-900/60 via-[#2a2335]/85 to-[#16284c]/90',
    icon: Skull,
  },
  {
    id: 'team',
    shortTitle: 'TDM',
    title: 'TDM',
    subtitle: 'Team Deathmatch · Work together to win!',
    description: 'Tim Merah melawan Tim Biru 4 vs 4. Tim dengan eliminasi terbanyak menang!',
    playersLabel: '4 vs 4',
    timeLabel: '3:00',
    accentBg: 'from-sky-500 to-blue-700',
    cardTint: 'from-blue-800/60 via-[#1f3b70]/85 to-[#16284c]/90',
    icon: Users,
  },
  {
    id: 'ctf',
    shortTitle: 'Capture The Flag',
    title: 'CAPTURE THE FLAG',
    subtitle: 'Take the enemy flag and bring it home!',
    description: 'Rebut bendera musuh dan bawa pulang ke markasmu untuk mencetak poin!',
    playersLabel: '4 vs 4',
    timeLabel: '3:00',
    accentBg: 'from-purple-500 to-violet-700',
    cardTint: 'from-purple-800/60 via-[#322866]/85 to-[#16284c]/90',
    icon: Flag,
  },
  {
    id: 'sector_domination',
    shortTitle: 'Sector Domination',
    title: 'SECTOR DOMINATION',
    subtitle: 'Capture and hold the sectors!',
    description: 'Invaders merebut Sector A/B & tahan 30 detik, Defenders bertahan!',
    playersLabel: '4 vs 4',
    timeLabel: '3:00',
    accentBg: 'from-emerald-500 to-teal-700',
    cardTint: 'from-teal-800/60 via-[#164a5b]/85 to-[#16284c]/90',
    icon: Shield,
  },
];

export const MainMenu: React.FC<MainMenuProps> = ({
  onStartGame,
  settings,
  onUpdateSettings,
  initialColor,
  initialMap,
  initialMode = 'ffa',
  isMuted = false,
  onToggleMute,
  eventState: externalEventState,
  onUpdateEventState,
}) => {
  const [screen, setScreen] = useState<'lobby' | 'select_room' | 'event' | 'weapons' | 'settings' | 'controls'>('lobby');
  const [localEventState, setLocalEventState] = useState<EventState>(() => loadEventState());
  const eventState = externalEventState ?? localEventState;
  const setEventState = (next: EventState) => {
    setLocalEventState(next);
    onUpdateEventState?.(next);
  };
  const claimableEventCount = getClaimableEventCount(eventState);

  const [selectedMap, setSelectedMap] = useState<string>(MAPS[initialMap] ? initialMap : 'coastal');
  const [selectedMode, setSelectedMode] = useState<GameMode>(
    SELECTABLE_MODES.some((m) => m.id === initialMode) ? initialMode : 'ffa'
  );
  const [selectedColor, setSelectedColor] = useState<CharacterColor>(initialColor);
  const [selectedDomTeam, setSelectedDomTeam] = useState<DominationTeam>('invaders');
  const [selectedFlagTeam, setSelectedFlagTeam] = useState<FlagTeam>('red');
  const [selectedWeaponPreview, setSelectedWeaponPreview] = useState<WeaponType>('rifle');
  const [showControlEditor, setShowControlEditor] = useState<boolean>(false);

  const effectivePreviewColor: CharacterColor =
    screen === 'select_room'
      ? selectedMode === 'sector_domination'
        ? selectedDomTeam === 'invaders'
          ? 'red'
          : 'blue'
        : selectedMode === 'team' || selectedMode === 'ctf'
          ? selectedFlagTeam
          : selectedColor
      : selectedColor;

  const colorOptions: CharacterColor[] = [
    'red',
    'blue',
    'cyan',
    'orange',
    'green',
    'yellow',
    'purple',
  ];

  const currentMap = MAPS[selectedMap] || MAPS.coastal || MAPS.prism;
  const activeModeInfo =
    SELECTABLE_MODES.find((m) => m.id === selectedMode) || SELECTABLE_MODES[0];

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else if (document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  };

  const handleLaunchMatch = () => {
    const launchColor: CharacterColor =
      selectedMode === 'sector_domination'
        ? selectedDomTeam === 'invaders'
          ? 'red'
          : 'blue'
        : selectedMode === 'team' || selectedMode === 'ctf'
          ? selectedFlagTeam
          : selectedColor;
    onStartGame(selectedMap, selectedMode, launchColor, selectedDomTeam);
  };

  const isTeamChoiceMode =
    selectedMode === 'team' ||
    selectedMode === 'ctf' ||
    selectedMode === 'sector_domination';

  const currentTeamLabel =
    selectedMode === 'sector_domination'
      ? selectedDomTeam === 'invaders'
        ? 'INVADERS'
        : 'DEFENDERS'
      : selectedFlagTeam === 'red'
        ? 'RED TEAM'
        : 'BLUE TEAM';

  const isRedSide =
    selectedMode === 'sector_domination'
      ? selectedDomTeam === 'invaders'
      : selectedFlagTeam === 'red';

  const toggleSelectedTeam = () => {
    if (selectedMode === 'sector_domination') {
      setSelectedDomTeam((t) => (t === 'invaders' ? 'defenders' : 'invaders'));
    } else {
      setSelectedFlagTeam((t) => (t === 'red' ? 'blue' : 'red'));
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden select-none text-white font-sans">
      {/* Live Low-Poly Flat-Shaded 3D Arena Background */}
      <Lobby3DBackground
        characterColor={effectivePreviewColor}
        blurred={screen !== 'lobby'}
        interactive={screen === 'lobby'}
        hasCrown={eventState.equippedColorKing}
        hasPrismSkin={eventState.equippedPrismSkin}
      />

      {/* Subtle atmospheric contrast vignette */}
      <div className="absolute inset-0 bg-gradient-to-b from-sky-900/20 via-transparent to-slate-950/50 pointer-events-none" />

      {/* ========================================================= */}
      {/* SCREEN 1: LOBBY                                           */}
      {/* ========================================================= */}
      {screen === 'lobby' && (
        <div className="relative z-10 w-full h-full flex flex-col justify-between p-4 sm:p-6 md:p-8 overflow-y-auto pointer-events-none">
          {/* Top Bar */}
          <div className="flex items-start justify-between gap-3 shrink-0">
            <div className="pointer-events-auto inline-flex items-center gap-2.5 bg-[#1e3a6d]/90 border-2 border-white/25 rounded-2xl px-4 py-2 sm:px-5 sm:py-2.5 shadow-[0_6px_0_rgba(15,23,42,0.55)] -skew-x-6 backdrop-blur-sm">
              <div className="skew-x-6 flex items-center gap-2.5">
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-amber-400/15 border border-amber-300/40 flex items-center justify-center">
                  <Crown className="w-5 h-5 sm:w-6 sm:h-6 text-[#facc15] fill-[#facc15] drop-shadow" />
                </div>
                <div className="leading-none">
                  <div className="text-base sm:text-2xl font-black tracking-tight uppercase text-white drop-shadow">
                    CHROMA
                  </div>
                  <div className="text-xs sm:text-base font-black tracking-wider uppercase text-[#fde047] -mt-0.5">
                    STRIKE
                  </div>
                </div>
              </div>
            </div>

            <div className="pointer-events-auto flex items-center gap-2">
              <button
                onClick={() => setScreen('event')}
                className="h-9 sm:h-11 px-3 rounded-xl bg-gradient-to-r from-red-600 to-rose-500 hover:from-red-500 hover:to-rose-400 border-2 border-amber-300/70 flex items-center gap-1.5 shadow-[0_4px_0_rgba(127,29,29,0.75)] active:translate-y-0.5 transition-all cursor-pointer"
                title="Buka Event Color Clash"
              >
                <CoinsStackSvg className="w-5 h-5" />
                <span className="text-xs sm:text-sm font-black text-[#fde047] tabular-nums">
                  {eventState.coins}
                </span>
                <span className="text-[10px] sm:text-xs font-black uppercase text-white hidden sm:inline">
                  · EVENT
                </span>
              </button>

              {onToggleMute && (
                <button
                  onClick={onToggleMute}
                  className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-[#1e3a6d]/90 hover:bg-[#274b8c] border-2 border-white/25 flex items-center justify-center shadow-[0_4px_0_rgba(15,23,42,0.55)] active:translate-y-0.5 transition-all cursor-pointer"
                  title={isMuted ? 'Unmute Sound' : 'Mute Sound'}
                >
                  {isMuted ? (
                    <VolumeX className="w-4 h-4 sm:w-5 sm:h-5 text-red-400" />
                  ) : (
                    <Volume2 className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                  )}
                </button>
              )}
              <button
                onClick={toggleFullscreen}
                className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-[#1e3a6d]/90 hover:bg-[#274b8c] border-2 border-white/25 flex items-center justify-center shadow-[0_4px_0_rgba(15,23,42,0.55)] active:translate-y-0.5 transition-all cursor-pointer"
                title="Fullscreen"
              >
                <Maximize2 className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
              </button>
              <button
                onClick={() => setScreen('settings')}
                className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-[#1e3a6d]/90 hover:bg-[#274b8c] border-2 border-white/25 flex items-center justify-center shadow-[0_4px_0_rgba(15,23,42,0.55)] active:translate-y-0.5 transition-all cursor-pointer"
                title="Settings"
              >
                <SettingsIcon className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
              </button>
            </div>
          </div>

          {/* Left Stack + Bottom-Right Color Picker */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 my-auto sm:my-0 py-2">
            <div className="pointer-events-auto flex flex-col gap-2 w-56 sm:w-64">
              <button
                onClick={() => setScreen('select_room')}
                className="w-full py-3.5 sm:py-4 px-5 rounded-2xl bg-gradient-to-b from-[#fde047] to-[#facc15] hover:from-[#fef08a] hover:to-[#fde047] border-[3px] border-[#fef9c3] text-slate-900 font-black text-xl sm:text-3xl tracking-wide flex items-center justify-center gap-2.5 shadow-[0_6px_0_#b45309,0_14px_25px_rgba(0,0,0,0.45)] active:translate-y-1 active:shadow-[0_2px_0_#b45309] transition-all cursor-pointer"
              >
                <Play className="w-6 h-6 sm:w-7 sm:h-7 fill-slate-900 text-slate-900" />
                <span>PLAY</span>
              </button>

              <button
                onClick={() => setScreen('event')}
                className="relative w-full py-2.5 sm:py-3 px-4 rounded-xl bg-gradient-to-r from-[#ef4444] to-[#e11d48] hover:from-[#f87171] hover:to-[#f43f5e] border-2 border-amber-300/75 text-white font-black text-xs sm:text-sm tracking-wider uppercase flex items-center justify-between gap-2 shadow-[0_4px_0_rgba(127,29,29,0.75)] active:translate-y-0.5 transition-all cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Gift className="w-4 h-4 sm:w-5 sm:h-5 text-[#fde047] shrink-0" />
                  <span>EVENT · COLOR CLASH</span>
                </span>
                {claimableEventCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-[#fde047] text-slate-900 text-[10px] font-black tabular-nums">
                    {claimableEventCount}
                  </span>
                )}
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setScreen('weapons')}
                  className="py-2.5 px-3 rounded-xl bg-[#244375]/90 hover:bg-[#2d528f] border-2 border-white/25 text-white font-black text-[11px] sm:text-xs tracking-wide uppercase flex items-center gap-2 shadow-[0_4px_0_rgba(15,23,42,0.6)] active:translate-y-0.5 transition-all cursor-pointer backdrop-blur-sm"
                >
                  <Crosshair className="w-4 h-4 text-[#fde047] shrink-0" />
                  <span>WEAPONS</span>
                </button>

                <button
                  onClick={() => setScreen('settings')}
                  className="py-2.5 px-3 rounded-xl bg-[#244375]/90 hover:bg-[#2d528f] border-2 border-white/25 text-white font-black text-[11px] sm:text-xs tracking-wide uppercase flex items-center gap-2 shadow-[0_4px_0_rgba(15,23,42,0.6)] active:translate-y-0.5 transition-all cursor-pointer backdrop-blur-sm"
                >
                  <SettingsIcon className="w-4 h-4 text-sky-300 shrink-0" />
                  <span>SETTINGS</span>
                </button>
              </div>

              <button
                onClick={() => setScreen('controls')}
                className="w-full py-2 sm:py-2.5 px-4 rounded-xl bg-[#244375]/90 hover:bg-[#2d528f] border-2 border-white/25 text-white font-black text-[11px] sm:text-xs tracking-wider uppercase flex items-center gap-3 shadow-[0_4px_0_rgba(15,23,42,0.6)] active:translate-y-0.5 transition-all cursor-pointer backdrop-blur-sm"
              >
                <Info className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>CONTROLS &amp; GUIDE</span>
              </button>
            </div>

            <div className="pointer-events-none hidden sm:flex items-center gap-1.5 bg-[#162a4f]/70 border border-white/15 rounded-full px-3 py-1 text-[11px] font-bold text-sky-100/90 backdrop-blur-sm self-end">
              <RotateCw className="w-3.5 h-3.5 text-[#fde047]" />
              <span>Geser layar untuk putar 360°</span>
            </div>

            <div className="pointer-events-auto bg-[#162a4f]/88 border-2 border-white/20 rounded-2xl p-2.5 sm:p-3 backdrop-blur-md shadow-2xl self-start sm:self-end">
              <div className="flex items-center justify-between gap-3 mb-1.5">
                <span className="text-[10px] font-black uppercase tracking-wider text-sky-200">
                  CHARACTER COLOR
                </span>
                <span
                  className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-black/35"
                  style={{ color: CHARACTER_COLORS[selectedColor].hex }}
                >
                  {CHARACTER_COLORS[selectedColor].name}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {colorOptions.map((c) => {
                  const def = CHARACTER_COLORS[c];
                  const active = selectedColor === c;
                  return (
                    <button
                      key={c}
                      onClick={() => setSelectedColor(c)}
                      className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg transition-all cursor-pointer flex items-center justify-center ${
                        active
                          ? 'ring-2 ring-white scale-110 shadow-lg'
                          : 'opacity-80 hover:opacity-100 hover:scale-105'
                      }`}
                      style={{ backgroundColor: def.hex }}
                      title={def.name}
                    >
                      {active && <Check className="w-3.5 h-3.5 text-white drop-shadow" strokeWidth={3} />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* SCREEN 2: SELECT ROOM (Exact Reference Image 2 Layout)    */}
      {/* ========================================================= */}
      {screen === 'select_room' && (
        <div className="relative z-10 w-full h-full flex flex-col justify-between px-3 py-2 sm:px-5 sm:py-2.5 lg:px-7 lg:py-4 overflow-y-auto gap-2">
          {/* Top Bar */}
          <div className="flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 sm:gap-3">
              <button
                onClick={() => setScreen('lobby')}
                className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-[#1e3a6d]/95 hover:bg-[#2b5296] border-2 border-white/30 flex items-center justify-center shadow-[0_3px_0_rgba(15,23,42,0.55)] active:translate-y-0.5 transition-all cursor-pointer"
                title="Back to Lobby"
              >
                <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6 text-white" strokeWidth={3} />
              </button>

              <div className="bg-[#1e3a6d]/95 border-2 border-white/30 rounded-xl px-4 py-1 sm:px-6 sm:py-1.5 -skew-x-12 shadow-[0_3px_0_rgba(15,23,42,0.55)]">
                <h1 className="skew-x-12 text-sm sm:text-xl lg:text-2xl font-black uppercase tracking-wider text-white drop-shadow">
                  SELECT ROOM
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={toggleFullscreen}
                className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-[#1e3a6d]/95 hover:bg-[#2b5296] border-2 border-white/30 flex items-center justify-center shadow-[0_3px_0_rgba(15,23,42,0.55)] cursor-pointer"
                title="Fullscreen"
              >
                <Maximize2 className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
              </button>
              <button
                onClick={() => setScreen('settings')}
                className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-[#1e3a6d]/95 hover:bg-[#2b5296] border-2 border-white/30 flex items-center justify-center shadow-[0_3px_0_rgba(15,23,42,0.55)] cursor-pointer"
                title="Settings"
              >
                <SettingsIcon className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
              </button>
            </div>
          </div>

          {/* Center Two-Column Room Configuration (Side-by-side on sm+ including Android landscape!) */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 sm:gap-4 lg:gap-5 flex-1 items-stretch">
            {/* LEFT PANEL: SELECT MODE (Vertical Stack of 4 Modes) */}
            <div className="sm:col-span-5 flex flex-col">
              {/* Skewed Tab Header */}
              <div className="inline-flex items-center gap-1.5 self-start bg-[#1e3a6d] border-2 border-white/30 border-b-0 rounded-t-xl px-3.5 py-1 ml-2.5 -skew-x-12 shadow">
                <div className="skew-x-12 flex items-center gap-1.5">
                  <Crosshair className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
                  <span className="text-[11px] sm:text-xs lg:text-sm font-black uppercase tracking-wider text-white">
                    SELECT MODE
                  </span>
                </div>
              </div>

              {/* Left Panel Container */}
              <div className="flex-1 bg-[#112446]/82 border-2 border-white/25 rounded-2xl p-2 sm:p-2.5 lg:p-3.5 backdrop-blur-md shadow-2xl flex flex-col justify-between gap-1.5 sm:gap-2">
                {SELECTABLE_MODES.map((mode) => {
                  const isSelected = selectedMode === mode.id;
                  const Icon = mode.icon;
                  return (
                    <button
                      key={mode.id}
                      onClick={() => {
                        setSelectedMode(mode.id);
                        if (mode.id === 'sector_domination' && MAPS.coastal) {
                          setSelectedMap('coastal');
                        }
                      }}
                      className={`relative w-full flex-1 rounded-xl px-2 py-1.5 sm:px-2.5 sm:py-2 flex items-center gap-2.5 sm:gap-3 text-left transition-all cursor-pointer bg-gradient-to-r ${mode.cardTint} ${
                        isSelected
                          ? 'border-[3px] border-[#facc15] ring-2 ring-[#fde047]/50 shadow-[0_0_16px_rgba(250,204,21,0.35)]'
                          : 'border-2 border-white/20 hover:border-white/55 opacity-90 hover:opacity-100'
                      }`}
                    >
                      {/* Left Colored Graphic Icon Box */}
                      <div
                        className={`w-10 h-10 sm:w-12 sm:h-12 lg:w-14 lg:h-14 rounded-lg bg-gradient-to-br ${mode.accentBg} border border-white/30 flex items-center justify-center shrink-0 shadow-md`}
                      >
                        <Icon className="w-6 h-6 sm:w-7 sm:h-7 lg:w-8 lg:h-8 text-white drop-shadow" />
                      </div>

                      {/* Middle Title & Description */}
                      <div className="min-w-0 flex-1 pr-1">
                        <div className="font-black text-xs sm:text-sm lg:text-base uppercase tracking-tight text-white leading-tight truncate">
                          {mode.title}
                        </div>
                        <div className="text-[10px] sm:text-[11px] lg:text-xs font-semibold text-sky-100/85 leading-snug line-clamp-2 mt-0.5">
                          {mode.subtitle}
                        </div>
                      </div>

                      {/* Right Checkmark Box */}
                      <div
                        className={`w-5 h-5 sm:w-6 sm:h-6 rounded-md border-2 flex items-center justify-center shrink-0 transition-all ${
                          isSelected
                            ? 'bg-[#facc15] border-[#fef08a] text-slate-900 shadow'
                            : 'bg-slate-900/60 border-white/35 text-transparent'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={3.5} />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* RIGHT PANEL: SELECT MAP (Map Cards + Selected Map Info Card inside) */}
            <div className="sm:col-span-7 flex flex-col">
              {/* Skewed Tab Header */}
              <div className="inline-flex items-center gap-1.5 self-start bg-[#1e3a6d] border-2 border-white/30 border-b-0 rounded-t-xl px-3.5 py-1 ml-2.5 -skew-x-12 shadow">
                <div className="skew-x-12 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
                  <span className="text-[11px] sm:text-xs lg:text-sm font-black uppercase tracking-wider text-white">
                    SELECT MAP
                  </span>
                </div>
              </div>

              {/* Right Panel Container */}
              <div className="flex-1 bg-[#112446]/82 border-2 border-white/25 rounded-2xl p-2 sm:p-2.5 lg:p-3.5 backdrop-blur-md shadow-2xl flex flex-col justify-between gap-2">
                {/* Scrollable Picture Map Cards */}
                <div className="flex-1 overflow-y-auto space-y-2 pr-0.5 max-h-[168px] sm:max-h-[210px] lg:max-h-[300px]">
                  {Object.values(MAPS).map((map) => {
                    const isSelected = selectedMap === map.id;
                    return (
                      <button
                        key={map.id}
                        onClick={() => setSelectedMap(map.id)}
                        className={`relative w-full h-[74px] sm:h-[94px] lg:h-[132px] rounded-xl overflow-hidden text-left transition-all cursor-pointer block ${
                          isSelected
                            ? 'border-[3px] border-[#facc15] ring-2 ring-[#fde047]/50 shadow-[0_0_16px_rgba(250,204,21,0.4)]'
                            : 'border-2 border-white/30 hover:border-white/70 opacity-90 hover:opacity-100'
                        }`}
                      >
                        <MapPreviewCanvas map={map} />

                        {/* Top-Right Checkmark Box */}
                        <div
                          className={`absolute top-2 right-2 w-5 h-5 sm:w-6 sm:h-6 rounded-md border-2 flex items-center justify-center shadow transition-all ${
                            isSelected
                              ? 'bg-[#facc15] border-[#fef08a] text-slate-900'
                              : 'bg-slate-900/65 border-white/40 text-transparent'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={3.5} />
                        </div>

                        {/* Authentic Map Name Bottom-Left */}
                        <div className="absolute bottom-1.5 left-2.5 right-10 pointer-events-none">
                          <div className="text-sm sm:text-base lg:text-xl font-black text-white tracking-tight drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]">
                            {map.name}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Map Detail Box inside Right Panel (Matches Reference Image 2) */}
                <div className="bg-[#0b1830]/85 border border-white/20 rounded-xl p-2 sm:p-2.5 flex items-center justify-between gap-2.5 shrink-0">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div className="w-16 h-10 sm:w-20 sm:h-12 rounded-lg overflow-hidden border border-white/25 shrink-0">
                      <MapPreviewCanvas map={currentMap} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-black text-[#fde047] truncate">
                        {currentMap.name}
                      </div>
                      <div className="text-[10px] sm:text-[11px] text-slate-200 leading-tight line-clamp-2">
                        {currentMap.description}
                      </div>
                    </div>
                  </div>

                  {/* Players & Round Time Metadata */}
                  <div className="flex sm:flex-col lg:flex-row items-center sm:items-end lg:items-center gap-2.5 sm:gap-1 lg:gap-4 border-l border-white/15 pl-2.5 shrink-0">
                    <div className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-300 shrink-0" />
                      <div className="leading-tight">
                        <div className="text-[9px] text-sky-200/75 font-bold">Players</div>
                        <div className="text-[11px] sm:text-xs font-black text-white whitespace-nowrap">
                          {activeModeInfo.playersLabel}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-300 shrink-0" />
                      <div className="leading-tight">
                        <div className="text-[9px] text-sky-200/75 font-bold">Round Time</div>
                        <div className="text-[11px] sm:text-xs font-black text-white whitespace-nowrap">
                          {activeModeInfo.timeLabel}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Summary Bar + Big Yellow START MATCH Button */}
          <div className="shrink-0 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 sm:gap-3">
            {/* Active Info Bar */}
            <div className="flex-1 bg-[#112446]/90 border-2 border-white/25 rounded-xl px-3 py-1.5 sm:py-2 backdrop-blur-md flex flex-wrap items-center justify-between sm:justify-start gap-x-3 gap-y-1 shadow-xl text-[11px] sm:text-xs">
              <div className="flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#fde047] shrink-0" />
                <span className="text-sky-200 font-bold">Mode :</span>
                <span className="font-black text-[#fde047]">{activeModeInfo.shortTitle}</span>
              </div>

              <span className="text-white/20 hidden sm:inline">|</span>

              <div className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white shrink-0" />
                <span className="text-sky-200 font-bold">Map :</span>
                <span className="font-black text-[#fde047]">{currentMap.name}</span>
              </div>

              <span className="text-white/20 hidden sm:inline">|</span>

              <div className="flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white shrink-0" />
                <span className="text-sky-200 font-bold">Players :</span>
                <span className="font-black text-[#fde047]">{activeModeInfo.playersLabel}</span>
              </div>

              {isTeamChoiceMode && (
                <>
                  <span className="text-white/20 hidden md:inline">|</span>
                  <button
                    onClick={toggleSelectedTeam}
                    className={`ml-auto sm:ml-1 px-2.5 py-0.5 rounded-lg border font-black uppercase text-[10px] sm:text-[11px] cursor-pointer transition-colors ${
                      isRedSide
                        ? 'bg-red-600/85 border-red-300 text-white hover:bg-red-500'
                        : 'bg-blue-600/85 border-blue-300 text-white hover:bg-blue-500'
                    }`}
                    title="Tap to switch team"
                  >
                    TEAM: {currentTeamLabel} ⇄
                  </button>
                </>
              )}
            </div>

            {/* Big Yellow START MATCH Button */}
            <button
              onClick={handleLaunchMatch}
              className="sm:w-52 lg:w-64 py-2 sm:py-2.5 lg:py-3.5 px-5 rounded-xl bg-gradient-to-b from-[#fde047] to-[#facc15] hover:from-[#fef08a] hover:to-[#fde047] border-[3px] border-[#fef9c3] text-slate-900 font-black text-base sm:text-lg lg:text-xl tracking-wide uppercase flex items-center justify-center gap-2 shadow-[0_5px_0_#b45309,0_10px_20px_rgba(0,0,0,0.45)] active:translate-y-0.5 active:shadow-[0_2px_0_#b45309] transition-all cursor-pointer shrink-0"
            >
              <span>START MATCH</span>
              <Play className="w-5 h-5 fill-slate-900 text-slate-900" />
            </button>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* SCREEN 2B: COLOR CLASH EVENT PAGE                         */}
      {/* ========================================================= */}
      {screen === 'event' && (
        <EventModal
          eventState={eventState}
          onUpdateEventState={setEventState}
          onClose={() => setScreen('lobby')}
          onGoToPlay={() => setScreen('select_room')}
        />
      )}

      {/* ========================================================= */}
      {/* SCREEN 3: WEAPONS ARSENAL                                 */}
      {/* ========================================================= */}
      {screen === 'weapons' && (
        <div className="relative z-10 w-full h-full flex flex-col p-4 sm:p-6 md:p-8 overflow-y-auto">
          <div className="flex items-center justify-between mb-4 max-w-4xl mx-auto w-full">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setScreen('lobby')}
                className="w-10 h-10 rounded-xl bg-[#1e3a6d] hover:bg-[#2b5296] border-2 border-white/30 flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-6 h-6 text-white" strokeWidth={3} />
              </button>
              <div className="bg-[#1e3a6d] border-2 border-white/30 rounded-xl px-5 py-1.5 -skew-x-12">
                <h2 className="skew-x-12 text-lg sm:text-xl font-black uppercase text-white">
                  WEAPONS ARSENAL
                </h2>
              </div>
            </div>
          </div>

          <div className="bg-[#112446]/90 border-2 border-white/25 rounded-2xl p-5 sm:p-7 max-w-4xl mx-auto w-full backdrop-blur-md shadow-2xl my-auto">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-5">
              {(Object.keys(WEAPON_CONFIGS) as WeaponType[]).map((wKey) => {
                const w = WEAPON_CONFIGS[wKey];
                const isSelected = selectedWeaponPreview === wKey;
                return (
                  <button
                    key={wKey}
                    onClick={() => setSelectedWeaponPreview(wKey)}
                    className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#facc15] bg-amber-400/15'
                        : 'border-white/20 bg-black/30 hover:border-white/40'
                    }`}
                  >
                    <div
                      className="w-full h-3 rounded-md mb-2"
                      style={{ backgroundColor: w.colorHex }}
                    />
                    <div className="font-black text-xs text-white uppercase">{w.name}</div>
                    <div className="text-[10px] text-sky-200 uppercase font-bold">{wKey}</div>
                  </button>
                );
              })}
            </div>

            {(() => {
              const currentWep = WEAPON_CONFIGS[selectedWeaponPreview];
              return (
                <div className="bg-black/35 border border-white/15 rounded-xl p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <div className="flex items-center gap-3 mb-2">
                      <div
                        className="w-4 h-4 rounded-full"
                        style={{ backgroundColor: currentWep.colorHex }}
                      />
                      <h3 className="text-2xl font-black text-white uppercase">
                        {currentWep.name}
                      </h3>
                    </div>
                    <p className="text-slate-200 text-sm mb-4">{currentWep.description}</p>
                    <div className="text-xs font-mono text-sky-200">
                      Color Accent:{' '}
                      <span className="font-bold text-white uppercase">{currentWep.colorHex}</span>
                    </div>

                    {selectedWeaponPreview === 'rifle' && (
                      <div className="mt-4 rounded-xl border border-purple-400/40 bg-purple-950/50 p-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-[11px] font-black uppercase text-cyan-300">
                            Skin Event: Prism (Pulse-4)
                          </div>
                          <div className="text-[11px] text-purple-100/90">
                            {eventState.unlockedPrismSkin
                              ? 'Skin ungu-sian eksklusif dari Event Color Clash.'
                              : 'Buka dengan menang 5x atau Tahap 2 Event Color Clash.'}
                          </div>
                        </div>
                        {eventState.unlockedPrismSkin ? (
                          <button
                            onClick={() => setEventState(togglePrismSkinEquip())}
                            className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase border shrink-0 cursor-pointer transition-colors ${
                              eventState.equippedPrismSkin
                                ? 'bg-emerald-500 border-white text-white'
                                : 'bg-[#fde047] border-amber-900 text-slate-900'
                            }`}
                          >
                            {eventState.equippedPrismSkin ? 'Dipakai ✓' : 'Pakai Skin'}
                          </button>
                        ) : (
                          <button
                            onClick={() => setScreen('event')}
                            className="px-3 py-1.5 rounded-lg text-xs font-black uppercase bg-blue-600 hover:bg-blue-500 border border-sky-200/50 text-white shrink-0 cursor-pointer"
                          >
                            Ke Event
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="space-y-3 font-mono text-xs">
                    <div>
                      <div className="flex justify-between text-sky-200 mb-1">
                        <span>DAMAGE</span>
                        <span className="text-white font-bold">
                          {currentWep.damage * currentWep.pelletCount}
                        </span>
                      </div>
                      <div className="h-2 bg-white/15 rounded-full overflow-hidden">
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
                      <div className="flex justify-between text-sky-200 mb-1">
                        <span>FIRE RATE</span>
                        <span className="text-white font-bold">{currentWep.fireRate} rps</span>
                      </div>
                      <div className="h-2 bg-white/15 rounded-full overflow-hidden">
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
                      <div className="flex justify-between text-sky-200 mb-1">
                        <span>MAGAZINE</span>
                        <span className="text-white font-bold">{currentWep.magSize} rounds</span>
                      </div>
                      <div className="h-2 bg-white/15 rounded-full overflow-hidden">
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
        </div>
      )}

      {/* ========================================================= */}
      {/* SCREEN 4: SETTINGS                                        */}
      {/* ========================================================= */}
      {screen === 'settings' && (
        <div className="relative z-10 w-full h-full flex flex-col p-4 sm:p-6 md:p-8 overflow-y-auto">
          <div className="flex items-center justify-between mb-4 max-w-2xl mx-auto w-full">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setScreen('lobby')}
                className="w-10 h-10 rounded-xl bg-[#1e3a6d] hover:bg-[#2b5296] border-2 border-white/30 flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-6 h-6 text-white" strokeWidth={3} />
              </button>
              <div className="bg-[#1e3a6d] border-2 border-white/30 rounded-xl px-5 py-1.5 -skew-x-12">
                <h2 className="skew-x-12 text-lg sm:text-xl font-black uppercase text-white">
                  SETTINGS
                </h2>
              </div>
            </div>
          </div>

          <div className="bg-[#112446]/92 border-2 border-white/25 rounded-2xl p-5 sm:p-7 max-w-2xl mx-auto w-full backdrop-blur-md shadow-2xl space-y-5 my-auto">
            <button
              onClick={() => setShowControlEditor(true)}
              className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-[#fde047] to-[#facc15] hover:from-[#fef08a] hover:to-[#fde047] border-2 border-[#fef9c3] text-slate-900 font-black text-sm tracking-wide uppercase flex items-center justify-center gap-2.5 shadow-[0_4px_0_#b45309] active:translate-y-0.5 transition-all cursor-pointer"
            >
              <Sliders className="w-5 h-5" />
              <span>ATUR KONTROL SENDIRI (CUSTOM HUD &amp; KEYBOARD)</span>
            </button>

            <label className="flex items-center justify-between gap-4 cursor-pointer bg-amber-400/15 border-2 border-amber-300/45 p-4 rounded-xl">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-900 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-black uppercase text-[#fde047]">
                    ANDROID SMART AUTO-AIM
                  </div>
                  <div className="text-xs text-slate-200">
                    Kunci &amp; bantu arahkan tembakan ke musuh yang terlihat di layar sentuh Android.
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.mobileAutoAim ?? true}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, mobileAutoAim: e.target.checked })
                }
                className="w-5 h-5 accent-[#facc15] shrink-0"
              />
            </label>

            <div>
              <div className="flex justify-between text-xs font-black text-sky-100 mb-1.5">
                <span>TOUCH SENSITIVITY (ANDROID)</span>
                <span className="text-[#fde047]">{settings.touchSensitivity.toFixed(1)}</span>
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
            </div>

            <div>
              <div className="flex justify-between text-xs font-black text-sky-100 mb-1.5">
                <span>MOUSE SENSITIVITY (PC)</span>
                <span className="text-[#fde047]">{settings.mouseSensitivity.toFixed(1)}</span>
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
            </div>

            <div>
              <div className="flex justify-between text-xs font-black text-sky-100 mb-1.5">
                <span>FIELD OF VIEW (FOV)</span>
                <span className="text-[#fde047]">{settings.fov}°</span>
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
                className="w-full accent-[#facc15]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-black text-sky-100 mb-1.5">
                <span>VOLUME AUDIO</span>
                <span className="text-[#fde047]">{Math.round(settings.masterVolume * 100)}%</span>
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
            </div>

            <div>
              <div className="flex justify-between text-xs font-black text-sky-100 mb-1.5">
                <span>CAMERA STRAFE TILT</span>
                <span className="text-[#fde047]">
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
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <label className="flex items-center gap-3 cursor-pointer bg-black/35 p-3 rounded-xl border border-white/15">
                <input
                  type="checkbox"
                  checked={settings.invertY}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, invertY: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#facc15]"
                />
                <span className="text-xs font-bold text-slate-200">INVERT Y-AXIS</span>
              </label>

              <label className="flex items-center gap-3 cursor-pointer bg-black/35 p-3 rounded-xl border border-white/15">
                <input
                  type="checkbox"
                  checked={settings.showDamageNumbers}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, showDamageNumbers: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#facc15]"
                />
                <span className="text-xs font-bold text-slate-200">DAMAGE NUMBERS</span>
              </label>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* SCREEN 5: CONTROLS & MODE GUIDE                           */}
      {/* ========================================================= */}
      {screen === 'controls' && (
        <div className="relative z-10 w-full h-full flex flex-col p-4 sm:p-6 md:p-8 overflow-y-auto">
          <div className="flex items-center gap-3 mb-4 max-w-3xl mx-auto w-full">
            <button
              onClick={() => setScreen('lobby')}
              className="w-10 h-10 rounded-xl bg-[#1e3a6d] hover:bg-[#2b5296] border-2 border-white/30 flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-6 h-6 text-white" strokeWidth={3} />
            </button>
            <div className="bg-[#1e3a6d] border-2 border-white/30 rounded-xl px-5 py-1.5 -skew-x-12">
              <h2 className="skew-x-12 text-lg sm:text-xl font-black uppercase text-white">
                CONTROLS &amp; MODES
              </h2>
            </div>
          </div>

          <div className="bg-[#112446]/92 border-2 border-white/25 rounded-2xl p-5 sm:p-7 max-w-3xl mx-auto w-full backdrop-blur-md shadow-2xl grid grid-cols-1 md:grid-cols-2 gap-5 my-auto">
            {(() => {
              const kb = mergeCustomControls(settings.customControls).keyBindings;
              return (
                <div className="bg-black/35 border border-white/15 rounded-xl p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="text-sm font-black uppercase text-[#fde047]">
                      PC &amp; ANDROID CONTROLS
                    </div>
                    <button
                      onClick={() => setShowControlEditor(true)}
                      className="px-2.5 py-1 rounded-lg bg-[#facc15] hover:bg-[#fde047] text-slate-900 font-black text-[11px] flex items-center gap-1 cursor-pointer"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      <span>Atur Sendiri</span>
                    </button>
                  </div>
                  <div>
                    <span className="font-black text-sky-300">
                      {formatKeyCode(kb.forward)}
                      {formatKeyCode(kb.left)}
                      {formatKeyCode(kb.backward)}
                      {formatKeyCode(kb.right)} / Joystick
                    </span>{' '}
                    — Gerak
                  </div>
                  <div><span className="font-black text-sky-300">Mouse / Layar Kanan</span> — Arahkan Bidikan</div>
                  <div><span className="font-black text-sky-300">Klik Kiri / Fire</span> — Tembak (Auto-Aim aktif di Android)</div>
                  <div><span className="font-black text-sky-300">Klik Kanan / ADS</span> — Bidik Dekat</div>
                  <div><span className="font-black text-sky-300">{formatKeyCode(kb.jump)} / Jump</span> — Lompat</div>
                  <div><span className="font-black text-sky-300">{formatKeyCode(kb.sprint)}</span> — Lari (Sprint)</div>
                  <div><span className="font-black text-sky-300">{formatKeyCode(kb.crouch)} / Crouch</span> — Jongkok</div>
                  <div><span className="font-black text-sky-300">{formatKeyCode(kb.reload)} / Reload</span> — Isi Peluru</div>
                  <div>
                    <span className="font-black text-sky-300">
                      {formatKeyCode(kb.weapon1)}–{formatKeyCode(kb.weapon5)} / Swap
                    </span>{' '}
                    — Ganti Senjata
                  </div>
                </div>
              );
            })()}

            <div className="bg-black/35 border border-white/15 rounded-xl p-4 space-y-2.5 text-xs">
              <div className="text-sm font-black uppercase text-[#fde047] mb-1">
                4 GAME MODES
              </div>
              <div>
                <span className="font-black text-white">DEATHMATCH:</span> Free-for-all individu, kill terbanyak menang.
              </div>
              <div>
                <span className="font-black text-red-400">TDM:</span> Tim Merah vs Tim Biru menuju 25 eliminasi.
              </div>
              <div>
                <span className="font-black text-blue-300">CAPTURE THE FLAG:</span> Rebut bendera lawan dan bawa pulang ke markas!
              </div>
              <div>
                <span className="font-black text-amber-300">SECTOR DOMINATION:</span> Invaders kuasai Sector A/B 30 detik, Defenders bertahan!
              </div>
            </div>
          </div>
        </div>
      )}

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
