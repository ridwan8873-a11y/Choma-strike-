import React, { useEffect, useState } from 'react';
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
  ChevronsRight,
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
  Plus,
  ShoppingCart,
  Sliders,
  Sparkles,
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
  saveEventState,
  toggleLegendaryAwpEquip,
  toggleLegendaryPistolEquip,
  toggleLegendaryRifleEquip,
  toggleLegendaryRocketEquip,
  toggleLegendaryShotgunEquip,
  togglePrismSkinEquip,
} from '../game/eventSystem';
import { getUnseenShopCount, ShopCategory } from '../game/shopSystem';
import { Lobby3DBackground } from './Lobby3DBackground';
import { MapPreviewCanvas } from './MapPreviewCanvas';
import { EventModal } from './EventModal';
import { ShopModal } from './ShopModal';
import { CoinsStackSvg } from './ColorClashBannerCanvas';
import { ControlCustomizerModal } from './ControlCustomizerModal';
import { formatKeyCode, mergeCustomControls } from '../game/controlsConfig';
import { soundEngine } from '../audio/SoundEngine';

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
  {
    id: 'sniper_duel',
    shortTitle: 'Sniper Rooftops',
    title: 'SNIPER ROOFTOPS',
    subtitle: 'High-Altitude Sharpshooter Duel · Snipers Only!',
    description: 'Duel sniper jarak jauh antar gedung 10 tingkat! Semua pemain hanya dibekali Sniper Rifle Apex Vector.',
    playersLabel: '8 Snipers',
    timeLabel: '4:00',
    accentBg: 'from-emerald-400 to-green-600',
    cardTint: 'from-emerald-900/60 via-[#133527]/85 to-[#16284c]/90',
    icon: Crosshair,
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
  const [screen, setScreen] = useState<
    'lobby' | 'shop' | 'select_room' | 'event' | 'weapons' | 'settings' | 'controls'
  >('lobby');
  const [shopCategory, setShopCategory] = useState<ShopCategory>('skins');
  const [localEventState, setLocalEventState] = useState<EventState>(() => loadEventState());
  const eventState = externalEventState ?? localEventState;
  const setEventState = (next: EventState) => {
    setLocalEventState(next);
    onUpdateEventState?.(next);
  };
  const claimableEventCount = getClaimableEventCount(eventState);
  const unseenShopCount = getUnseenShopCount(eventState);

  const [selectedMap, setSelectedMap] = useState<string>(MAPS[initialMap] ? initialMap : 'coastal');
  const [selectedMode, setSelectedMode] = useState<GameMode>(
    SELECTABLE_MODES.some((m) => m.id === initialMode) ? initialMode : 'ffa'
  );
  const [selectedColor, setSelectedColor] = useState<CharacterColor>(initialColor);
  const [selectedDomTeam, setSelectedDomTeam] = useState<DominationTeam>('invaders');
  const [selectedFlagTeam, setSelectedFlagTeam] = useState<FlagTeam>('red');
  const [selectedWeaponPreview, setSelectedWeaponPreview] = useState<WeaponType>('rocket');

  const resolveLobbyWeapon = (
    ev: EventState
  ): 'awp' | 'rifle' | 'pistol' | 'shotgun' | 'rocket' | 'prism' | 'default' => {
    const id = ev.equippedShopWeaponId;
    if (id === 'wep_pulse4_default') return 'default';
    if (id === 'wep_prism_pulse4' && ev.equippedPrismSkin) return 'prism';
    if (id === 'wep_rifle_inferno' && ev.equippedLegendaryRifle) return 'rifle';
    if (id === 'wep_awp_sovereign' && ev.equippedLegendaryAwp) return 'awp';
    if (id === 'wep_pistol_venom' && ev.equippedLegendaryPistol) return 'pistol';
    if (id === 'wep_shotgun_frost' && ev.equippedLegendaryShotgun) return 'shotgun';
    if (id === 'wep_rocket_singularity' && ev.equippedLegendaryRocket) return 'rocket';
    if (ev.equippedLegendaryRifle) return 'rifle';
    if (ev.equippedLegendaryAwp) return 'awp';
    if (ev.equippedLegendaryPistol) return 'pistol';
    if (ev.equippedLegendaryShotgun) return 'shotgun';
    if (ev.equippedLegendaryRocket) return 'rocket';
    if (ev.equippedPrismSkin) return 'prism';
    return 'default';
  };

  const [lobbyShowcaseWeapon, setLobbyShowcaseWeapon] = useState<
    'awp' | 'rifle' | 'pistol' | 'shotgun' | 'rocket' | 'prism' | 'default'
  >(() => resolveLobbyWeapon(eventState));
  const [lobbyShowcaseActive, setLobbyShowcaseActive] = useState<boolean>(
    () => resolveLobbyWeapon(eventState) !== 'default'
  );
  const [showControlEditor, setShowControlEditor] = useState<boolean>(false);

  // Sync newly equipped Shop / Weapons / Event weapon skin + effects directly into Lobby!
  useEffect(() => {
    const resolved = resolveLobbyWeapon(eventState);
    setLobbyShowcaseWeapon(resolved);
    setLobbyShowcaseActive(resolved !== 'default');
  }, [
    eventState.equippedShopWeaponId,
    eventState.equippedPrismSkin,
    eventState.equippedLegendaryAwp,
    eventState.equippedLegendaryRifle,
    eventState.equippedLegendaryPistol,
    eventState.equippedLegendaryShotgun,
    eventState.equippedLegendaryRocket,
  ]);

  const selectLobbyQuickWeapon = (
    wep: 'awp' | 'rifle' | 'pistol' | 'shotgun' | 'rocket' | 'prism',
    shopId: string
  ) => {
    soundEngine.resume();
    if (wep === 'rocket') soundEngine.playRocketShowcaseLock();
    else if (wep === 'shotgun') soundEngine.playShotgunShowcasePump();
    else if (wep === 'pistol') soundEngine.playPistolShowcaseDraw();
    else if (wep === 'rifle') soundEngine.playRifleShowcaseIgnite();
    else if (wep === 'awp') soundEngine.playAwpShowcaseLift();
    else soundEngine.playUiClick();

    setLobbyShowcaseWeapon(wep);
    setLobbyShowcaseActive(true);
    const next: EventState = { ...eventState, equippedShopWeaponId: shopId };
    saveEventState(next);
    setEventState(next);
  };

  const openShop = (category: ShopCategory = 'skins') => {
    soundEngine.playUiClick();
    setShopCategory(category);
    setScreen('shop');
  };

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
        skinId={eventState.equippedCharacterSkin || 'default'}
        blurred={screen !== 'lobby' && screen !== 'shop'}
        interactive={screen === 'lobby'}
        showcaseActive={lobbyShowcaseActive}
        hasCrown={eventState.equippedColorKing}
        hasPrismSkin={eventState.equippedPrismSkin}
        hasLegendaryAwp={eventState.equippedLegendaryAwp}
        hasLegendaryRifle={eventState.equippedLegendaryRifle}
        hasLegendaryPistol={eventState.equippedLegendaryPistol}
        hasLegendaryShotgun={eventState.equippedLegendaryShotgun}
        hasLegendaryRocket={eventState.equippedLegendaryRocket}
        showcaseWeapon={lobbyShowcaseWeapon}
      />

      {/* Subtle atmospheric contrast vignette matching bright daytime arena */}
      <div className="absolute inset-0 bg-gradient-to-b from-sky-400/5 via-transparent to-indigo-950/15 pointer-events-none" />

      {/* ========================================================= */}
      {/* SCREEN 1: LOBBY (CHROMA STRIKE 3D Bold Mobile/PC Layout)  */}
      {/* ========================================================= */}
      {screen === 'lobby' && (
        <div className="relative z-10 w-full h-full flex flex-col justify-between gap-1 [@media(min-height:405px)]:gap-2 [@media(min-height:520px)]:gap-3 safe-screen-pad overflow-hidden pointer-events-none">
          {/* Top Bar: Top-Left Logo + Top-Right Coins/Settings & Players Online */}
          <div className="flex items-start justify-between gap-2 shrink-0">
            {/* Top-Left Logo: CHROMA STRIKE 3D */}
            <div className="pointer-events-auto inline-flex items-center gap-2 sm:gap-2.5 bg-gradient-to-b from-[#234785]/95 to-[#162d5c]/95 border-2 border-[#5b8ae0]/70 rounded-2xl px-4 py-1.5 [@media(min-height:520px)]:px-5 [@media(min-height:520px)]:py-2.5 shadow-[0_5px_0_rgba(15,23,42,0.55)] -skew-x-6 backdrop-blur-sm">
              <div className="skew-x-6 flex items-center gap-2 sm:gap-2.5">
                <Crown className="w-6 h-6 sm:w-7 sm:h-7 [@media(min-height:520px)]:w-9 [@media(min-height:520px)]:h-9 text-[#facc15] fill-[#facc15] drop-shadow shrink-0" />
                <div className="leading-none">
                  <div className="text-base sm:text-xl [@media(min-height:520px)]:text-2xl font-black tracking-tight uppercase text-white drop-shadow">
                    CHROMA
                  </div>
                  <div className="text-xs sm:text-base [@media(min-height:520px)]:text-xl font-black tracking-wider uppercase text-[#fde047] -mt-0.5">
                    STRIKE 3D
                  </div>
                </div>
              </div>
            </div>

            {/* Top-Right Cluster: Coins + Settings above Players Online */}
            <div className="pointer-events-auto flex flex-col items-end gap-1 [@media(min-height:405px)]:gap-1.5 [@media(min-height:520px)]:gap-2">
              <div className="flex items-center gap-2">
                <div className="h-10 [@media(min-height:405px)]:h-11 [@media(min-height:520px)]:h-12 pl-3 pr-1.5 rounded-xl bg-[#162d5c]/95 border-2 border-[#5b8ae0]/60 flex items-center gap-2 shadow-[0_4px_0_rgba(15,23,42,0.55)]">
                  <CoinsStackSvg className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
                  <span className="text-sm sm:text-base [@media(min-height:520px)]:text-lg font-black text-white tabular-nums min-w-[26px] text-right">
                    {eventState.coins}
                  </span>
                  <button
                    onClick={() => openShop('currency')}
                    className="w-7 h-7 [@media(min-height:520px)]:w-8 [@media(min-height:520px)]:h-8 rounded-lg bg-gradient-to-b from-[#38bdf8] to-[#0284c7] hover:from-[#7dd3fc] hover:to-[#0ea5e9] border border-white/40 flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
                    title="Dapatkan Koin"
                  >
                    <Plus className="w-4 h-4 text-white" strokeWidth={3.5} />
                  </button>
                </div>

                <button
                  onClick={() => {
                    soundEngine.playUiClick();
                    setScreen('settings');
                  }}
                  className="w-10 h-10 [@media(min-height:405px)]:w-11 [@media(min-height:405px)]:h-11 [@media(min-height:520px)]:w-12 [@media(min-height:520px)]:h-12 rounded-xl bg-[#1e3a6d]/95 hover:bg-[#2a5194] border-2 border-[#5b8ae0]/60 flex items-center justify-center shadow-[0_4px_0_rgba(15,23,42,0.55)] active:translate-y-0.5 transition-all cursor-pointer"
                  title="Settings"
                >
                  <SettingsIcon className="w-5 h-5 [@media(min-height:520px)]:w-6 [@media(min-height:520px)]:h-6 text-white" />
                </button>
              </div>

              <div className="bg-[#162d5c]/92 border-2 border-[#5b8ae0]/50 rounded-xl px-3.5 py-0.5 [@media(min-height:520px)]:px-4 [@media(min-height:520px)]:py-1.5 shadow-[0_4px_0_rgba(15,23,42,0.45)] flex items-center gap-2 backdrop-blur-sm">
                <Users className="w-4 h-4 sm:w-5 sm:h-5 text-white shrink-0" />
                <div className="leading-tight text-center">
                  <div className="text-[9px] [@media(min-height:520px)]:text-[11px] font-bold text-sky-100">Players Online</div>
                  <div className="text-xs sm:text-sm [@media(min-height:520px)]:text-base font-black text-white tabular-nums leading-none">
                    0
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Middle Section: Extra-Bold Left Menu Stack + Right Quick Weapon Skin Bar */}
          <div className="flex-1 min-h-0 flex items-center justify-between gap-2">
            <div className="pointer-events-auto flex flex-col justify-center gap-1.5 [@media(min-height:405px)]:gap-2 [@media(min-height:520px)]:gap-2.5 w-52 sm:w-56 md:w-64 [@media(min-height:520px)]:w-72 max-h-full">
              {/* 1. PLAY (Most Prominent Large Yellow Button) */}
              <button
                onClick={() => {
                  soundEngine.playUiClick();
                  setScreen('select_room');
                }}
                className="w-full min-h-[48px] [@media(min-height:405px)]:min-h-[56px] [@media(min-height:520px)]:min-h-[66px] py-1.5 [@media(min-height:520px)]:py-3 px-4 rounded-2xl bg-gradient-to-b from-[#fde047] to-[#facc15] hover:from-[#fef08a] hover:to-[#fde047] border-[3px] border-[#fef9c3] text-slate-900 font-black text-xl [@media(min-height:405px)]:text-2xl [@media(min-height:520px)]:text-3xl tracking-wide flex items-center justify-center gap-2.5 shadow-[0_4px_0_#b45309,0_8px_18px_rgba(0,0,0,0.35)] active:translate-y-0.5 active:shadow-[0_2px_0_#b45309] transition-all cursor-pointer"
              >
                <Play className="w-6 h-6 [@media(min-height:520px)]:w-8 [@media(min-height:520px)]:h-8 fill-slate-900 text-slate-900 shrink-0" />
                <span>PLAY</span>
              </button>

              {/* 2. SHOP (Large Blue Button + Shopping Cart + Red New-Item Badge) */}
              <button
                onClick={() => openShop('skins')}
                className="relative w-full min-h-[42px] [@media(min-height:405px)]:min-h-[48px] [@media(min-height:520px)]:min-h-[56px] py-1 [@media(min-height:520px)]:py-2.5 px-4 rounded-xl bg-gradient-to-b from-[#1d8cff] to-[#0a60dc] hover:from-[#389eff] hover:to-[#1572f0] border-2 border-[#7cc4ff] text-white font-black text-base [@media(min-height:405px)]:text-lg [@media(min-height:520px)]:text-xl tracking-wide uppercase flex items-center gap-2.5 shadow-[0_4px_0_#073a8d] active:translate-y-0.5 transition-all cursor-pointer"
              >
                <ShoppingCart className="w-5 h-5 [@media(min-height:520px)]:w-6 [@media(min-height:520px)]:h-6 text-white shrink-0" strokeWidth={2.5} />
                <span>SHOP</span>
                {unseenShopCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[22px] h-5 px-1.5 rounded-full bg-red-600 border-2 border-white text-white text-[10px] font-black flex items-center justify-center shadow-md tabular-nums">
                    {unseenShopCount}
                  </span>
                )}
              </button>

              {/* 3. WEAPONS */}
              <button
                onClick={() => {
                  soundEngine.playUiClick();
                  setScreen('weapons');
                }}
                className="w-full min-h-[36px] [@media(min-height:405px)]:min-h-[42px] [@media(min-height:520px)]:min-h-[48px] py-1 [@media(min-height:520px)]:py-2 px-4 rounded-xl bg-gradient-to-b from-[#2b4c8a] to-[#1d3768] hover:from-[#365ca3] hover:to-[#244480] border-2 border-[#5c86cf]/65 text-white font-black text-xs sm:text-sm [@media(min-height:520px)]:text-base tracking-wider uppercase flex items-center gap-2.5 shadow-[0_3px_0_rgba(15,23,42,0.55)] active:translate-y-0.5 transition-all cursor-pointer"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-4 h-4 sm:w-5 sm:h-5 text-white fill-current shrink-0"
                  aria-hidden="true"
                >
                  <path d="M3 7h15l2 2v3h-5l-1 2h-3l-.8-2H7.6L6 18H3l1.4-6H3V7z" />
                </svg>
                <span>WEAPONS</span>
              </button>

              {/* 4. SETTINGS */}
              <button
                onClick={() => {
                  soundEngine.playUiClick();
                  setScreen('settings');
                }}
                className="w-full min-h-[36px] [@media(min-height:405px)]:min-h-[42px] [@media(min-height:520px)]:min-h-[48px] py-1 [@media(min-height:520px)]:py-2 px-4 rounded-xl bg-gradient-to-b from-[#2b4c8a] to-[#1d3768] hover:from-[#365ca3] hover:to-[#244480] border-2 border-[#5c86cf]/65 text-white font-black text-xs sm:text-sm [@media(min-height:520px)]:text-base tracking-wider uppercase flex items-center gap-2.5 shadow-[0_3px_0_rgba(15,23,42,0.55)] active:translate-y-0.5 transition-all cursor-pointer"
              >
                <SettingsIcon className="w-4 h-4 sm:w-5 sm:h-5 text-white shrink-0" />
                <span>SETTINGS</span>
              </button>

              {/* 5. ABOUT */}
              <button
                onClick={() => {
                  soundEngine.playUiClick();
                  setScreen('controls');
                }}
                className="w-full min-h-[36px] [@media(min-height:405px)]:min-h-[42px] [@media(min-height:520px)]:min-h-[48px] py-1 [@media(min-height:520px)]:py-2 px-4 rounded-xl bg-gradient-to-b from-[#2b4c8a] to-[#1d3768] hover:from-[#365ca3] hover:to-[#244480] border-2 border-[#5c86cf]/65 text-white font-black text-xs sm:text-sm [@media(min-height:520px)]:text-base tracking-wider uppercase flex items-center gap-2.5 shadow-[0_3px_0_rgba(15,23,42,0.55)] active:translate-y-0.5 transition-all cursor-pointer"
              >
                <Info className="w-4 h-4 sm:w-5 sm:h-5 text-white shrink-0" />
                <span>ABOUT</span>
              </button>
            </div>

            {/* Right-Side Weapon Skin Quick Switcher (Bounded by max-h-full so it never collides with Players Online or START MATCH) */}
            {(eventState.equippedLegendaryRifle ||
              eventState.equippedLegendaryAwp ||
              eventState.equippedLegendaryPistol ||
              eventState.equippedLegendaryShotgun ||
              eventState.equippedLegendaryRocket ||
              eventState.equippedPrismSkin) && (
              <div className="pointer-events-auto max-h-full overflow-y-auto grid grid-cols-2 [@media(min-height:520px)]:flex [@media(min-height:520px)]:flex-col items-end gap-1 [@media(min-height:520px)]:gap-1.5 bg-[#0b152b]/80 border border-white/25 rounded-2xl p-1.5 [@media(min-height:520px)]:p-2.5 backdrop-blur-md shadow-xl">
                <div className="col-span-2 flex items-center justify-end gap-1 px-1 text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-[#fde047]">
                  <Sparkles className="w-3 h-3" />
                  <span>WEAPON SKIN</span>
                </div>
                {eventState.equippedLegendaryRifle && (
                  <button
                    onClick={() => selectLobbyQuickWeapon('rifle', 'wep_rifle_inferno')}
                    className={`px-2 py-0.5 [@media(min-height:520px)]:px-3 [@media(min-height:520px)]:py-1.5 rounded-lg text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                      lobbyShowcaseActive && lobbyShowcaseWeapon === 'rifle'
                        ? 'bg-gradient-to-r from-red-600 via-orange-500 to-amber-400 text-white shadow'
                        : 'text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    Inferno
                  </button>
                )}
                {eventState.equippedLegendaryAwp && (
                  <button
                    onClick={() => selectLobbyQuickWeapon('awp', 'wep_awp_sovereign')}
                    className={`px-2 py-0.5 [@media(min-height:520px)]:px-3 [@media(min-height:520px)]:py-1.5 rounded-lg text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                      lobbyShowcaseActive && lobbyShowcaseWeapon === 'awp'
                        ? 'bg-gradient-to-r from-amber-400 via-cyan-400 to-fuchsia-400 text-slate-950 shadow'
                        : 'text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    Celestial
                  </button>
                )}
                {eventState.equippedLegendaryPistol && (
                  <button
                    onClick={() => selectLobbyQuickWeapon('pistol', 'wep_pistol_venom')}
                    className={`px-2 py-0.5 [@media(min-height:520px)]:px-3 [@media(min-height:520px)]:py-1.5 rounded-lg text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                      lobbyShowcaseActive && lobbyShowcaseWeapon === 'pistol'
                        ? 'bg-gradient-to-r from-emerald-500 via-lime-400 to-purple-500 text-slate-950 shadow'
                        : 'text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    Venom
                  </button>
                )}
                {eventState.equippedLegendaryShotgun && (
                  <button
                    onClick={() => selectLobbyQuickWeapon('shotgun', 'wep_shotgun_frost')}
                    className={`px-2 py-0.5 [@media(min-height:520px)]:px-3 [@media(min-height:520px)]:py-1.5 rounded-lg text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                      lobbyShowcaseActive && lobbyShowcaseWeapon === 'shotgun'
                        ? 'bg-gradient-to-r from-sky-500 via-cyan-300 to-indigo-400 text-slate-950 shadow'
                        : 'text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    Frost
                  </button>
                )}
                {eventState.equippedLegendaryRocket && (
                  <button
                    onClick={() => selectLobbyQuickWeapon('rocket', 'wep_rocket_singularity')}
                    className={`px-2 py-0.5 [@media(min-height:520px)]:px-3 [@media(min-height:520px)]:py-1.5 rounded-lg text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                      lobbyShowcaseActive && lobbyShowcaseWeapon === 'rocket'
                        ? 'bg-gradient-to-r from-violet-600 via-fuchsia-500 to-rose-500 text-white shadow'
                        : 'text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    Singularity
                  </button>
                )}
                {eventState.equippedPrismSkin && (
                  <button
                    onClick={() => selectLobbyQuickWeapon('prism', 'wep_prism_pulse4')}
                    className={`px-2 py-0.5 [@media(min-height:520px)]:px-3 [@media(min-height:520px)]:py-1.5 rounded-lg text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                      lobbyShowcaseActive && lobbyShowcaseWeapon === 'prism'
                        ? 'bg-gradient-to-r from-cyan-400 via-purple-500 to-pink-500 text-white shadow'
                        : 'text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    Prism
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Bottom Bar: Large Mode/Map Pill + Large Yellow START MATCH >> (Dedicated non-overlapping row) */}
          <div className="shrink-0 w-full flex items-center justify-between gap-2.5 sm:gap-4">
            {/* Left spacer on md+ so Mode/Map sits centered away from left menu */}
            <div className="hidden md:block md:w-44 lg:w-64 shrink-0" />

            <div className="flex-1 min-w-0 flex justify-start md:justify-center">
              {/* Bottom-Center Mode | Map Bar */}
              <button
                onClick={() => {
                  soundEngine.playUiClick();
                  setScreen('select_room');
                }}
                className="pointer-events-auto min-h-[46px] [@media(min-height:405px)]:min-h-[50px] [@media(min-height:520px)]:min-h-[56px] max-w-full overflow-hidden bg-[#162d5c]/92 hover:bg-[#1e3d7a] border-2 border-[#5b8ae0]/55 rounded-xl px-3.5 py-1.5 [@media(min-height:520px)]:px-6 [@media(min-height:520px)]:py-2.5 backdrop-blur-md shadow-[0_4px_0_rgba(15,23,42,0.55)] flex items-center gap-2.5 sm:gap-4 transition-all cursor-pointer active:translate-y-0.5"
                title="Ubah Mode & Map"
              >
                <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                  <Crosshair className="w-4 h-4 sm:w-5 sm:h-5 text-white shrink-0" />
                  <div className="text-left leading-tight min-w-0">
                    <div className="text-[9px] sm:text-[10px] font-black text-[#facc15]">Mode:</div>
                    <div className="text-xs sm:text-sm [@media(min-height:520px)]:text-base font-black text-white truncate max-w-[96px] sm:max-w-[140px] md:max-w-none">
                      {activeModeInfo.shortTitle}
                    </div>
                  </div>
                </div>

                <div className="h-6 w-px bg-white/25 shrink-0" />

                <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                  <div className="w-11 h-7 sm:w-14 sm:h-8 rounded-md overflow-hidden border border-white/30 shrink-0 hidden lg:block">
                    <MapPreviewCanvas map={currentMap} />
                  </div>
                  <div className="text-left leading-tight min-w-0">
                    <div className="text-[9px] sm:text-[10px] font-black text-[#facc15]">Map:</div>
                    <div className="text-xs sm:text-sm [@media(min-height:520px)]:text-base font-black text-white truncate max-w-[100px] sm:max-w-[140px] md:max-w-none">
                      {currentMap.name}
                    </div>
                  </div>
                </div>
              </button>
            </div>

            {/* Bottom-Right Large Yellow START MATCH >> Button */}
            <button
              onClick={() => {
                soundEngine.playUiClick();
                handleLaunchMatch();
              }}
              className="pointer-events-auto min-h-[48px] [@media(min-height:405px)]:min-h-[52px] [@media(min-height:520px)]:min-h-[60px] py-2 [@media(min-height:520px)]:py-3 px-5 sm:px-8 [@media(min-height:520px)]:px-10 rounded-2xl bg-gradient-to-b from-[#fde047] to-[#facc15] hover:from-[#fef08a] hover:to-[#fde047] border-[3px] border-[#fef9c3] text-slate-900 font-black text-base sm:text-lg [@media(min-height:520px)]:text-2xl tracking-wide uppercase flex items-center justify-center gap-2 shadow-[0_4px_0_#b45309,0_8px_18px_rgba(0,0,0,0.35)] active:translate-y-0.5 active:shadow-[0_2px_0_#b45309] transition-all cursor-pointer shrink-0"
            >
              <span className="italic whitespace-nowrap">START MATCH</span>
              <ChevronsRight className="w-5 h-5 sm:w-6 sm:h-6 [@media(min-height:520px)]:w-7 [@media(min-height:520px)]:h-7 text-slate-900 shrink-0" strokeWidth={3} />
            </button>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* SCREEN 1B: SHOP SYSTEM (Reference 2 Full UI)              */}
      {/* ========================================================= */}
      {screen === 'shop' && (
        <ShopModal
          eventState={eventState}
          playerColor={selectedColor}
          initialCategory={shopCategory}
          onUpdateEventState={setEventState}
          onClose={() => setScreen('lobby')}
          onOpenSettings={() => setScreen('settings')}
          onOpenEvent={() => setScreen('event')}
          onGoToPlay={() => setScreen('select_room')}
        />
      )}

      {/* ========================================================= */}
      {/* SCREEN 2: SELECT ROOM (Exact Reference Image 2 Layout)    */}
      {/* ========================================================= */}
      {screen === 'select_room' && (
        <div className="relative z-10 w-full h-full flex flex-col justify-between safe-screen-pad overflow-hidden gap-1.5 sm:gap-2.5">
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
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-3.5 flex-1 min-h-0 items-stretch overflow-y-auto sm:overflow-hidden">
            {/* LEFT PANEL: SELECT MODE */}
            <div className="sm:col-span-5 flex flex-col min-h-0">
              {/* Skewed Tab Header */}
              <div className="inline-flex items-center gap-1.5 self-start bg-[#1e3a6d] border-2 border-white/30 border-b-0 rounded-t-xl px-3.5 py-0.5 sm:py-1 ml-2.5 -skew-x-12 shadow shrink-0">
                <div className="skew-x-12 flex items-center gap-1.5">
                  <Crosshair className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
                  <span className="text-[11px] sm:text-xs lg:text-sm font-black uppercase tracking-wider text-white">
                    SELECT MODE
                  </span>
                </div>
              </div>

              {/* Left Panel Container */}
              <div className="flex-1 min-h-0 overflow-y-auto bg-[#112446]/82 border-2 border-white/25 rounded-2xl p-2 sm:p-2.5 backdrop-blur-md shadow-2xl flex flex-col gap-1.5">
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
                        } else if (mode.id === 'sniper_duel' && MAPS.highrise) {
                          setSelectedMap('highrise');
                        }
                      }}
                      className={`relative w-full shrink-0 sm:flex-1 sm:min-h-[44px] rounded-xl px-2 py-1.5 sm:px-2.5 flex items-center gap-2 sm:gap-2.5 text-left transition-all cursor-pointer bg-gradient-to-r ${mode.cardTint} ${
                        isSelected
                          ? 'border-[3px] border-[#facc15] ring-2 ring-[#fde047]/50 shadow-[0_0_16px_rgba(250,204,21,0.35)]'
                          : 'border-2 border-white/20 hover:border-white/55 opacity-90 hover:opacity-100'
                      }`}
                    >
                      {/* Left Colored Graphic Icon Box */}
                      <div
                        className={`w-9 h-9 sm:w-10 sm:h-10 lg:w-12 lg:h-12 rounded-lg bg-gradient-to-br ${mode.accentBg} border border-white/30 flex items-center justify-center shrink-0 shadow-md`}
                      >
                        <Icon className="w-5 h-5 sm:w-6 sm:h-6 text-white drop-shadow" />
                      </div>

                      {/* Middle Title & Description */}
                      <div className="min-w-0 flex-1 pr-1">
                        <div className="font-black text-xs sm:text-sm uppercase tracking-tight text-white leading-tight truncate">
                          {mode.title}
                        </div>
                        <div className="text-[10px] sm:text-[11px] font-semibold text-sky-100/85 leading-snug line-clamp-1 sm:line-clamp-2 mt-0.5">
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
            <div className="sm:col-span-7 flex flex-col min-h-0">
              {/* Skewed Tab Header */}
              <div className="inline-flex items-center gap-1.5 self-start bg-[#1e3a6d] border-2 border-white/30 border-b-0 rounded-t-xl px-3.5 py-0.5 sm:py-1 ml-2.5 -skew-x-12 shadow shrink-0">
                <div className="skew-x-12 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
                  <span className="text-[11px] sm:text-xs lg:text-sm font-black uppercase tracking-wider text-white">
                    SELECT MAP
                  </span>
                </div>
              </div>

              {/* Right Panel Container */}
              <div className="flex-1 min-h-0 bg-[#112446]/82 border-2 border-white/25 rounded-2xl p-2 sm:p-2.5 backdrop-blur-md shadow-2xl flex flex-col justify-between gap-2">
                {/* Scrollable Picture Map Cards */}
                <div className="flex-1 min-h-[110px] overflow-y-auto space-y-2 pr-0.5">
                  {Object.values(MAPS).map((map) => {
                    const isSelected = selectedMap === map.id;
                    return (
                      <button
                        key={map.id}
                        onClick={() => setSelectedMap(map.id)}
                        className={`relative w-full h-[70px] sm:h-[94px] [@media(max-height:520px)]:h-[64px] lg:h-[132px] rounded-xl overflow-hidden text-left transition-all cursor-pointer block ${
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
          <div className="shrink-0 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 sm:gap-3 [@media(max-height:520px)]:gap-2">
            {/* Active Info Bar */}
            <div className="flex-1 bg-[#112446]/90 border-2 border-white/25 rounded-xl px-3 py-1.5 sm:py-2 [@media(max-height:520px)]:py-1 backdrop-blur-md flex flex-wrap items-center justify-between sm:justify-start gap-x-3 gap-y-1 shadow-xl text-[11px] sm:text-xs [@media(max-height:520px)]:text-[10px]">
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
              className="sm:w-52 lg:w-64 py-2 sm:py-2.5 [@media(max-height:520px)]:py-1.5 lg:py-3.5 px-5 rounded-xl bg-gradient-to-b from-[#fde047] to-[#facc15] hover:from-[#fef08a] hover:to-[#fde047] border-[3px] border-[#fef9c3] text-slate-900 font-black text-base sm:text-lg [@media(max-height:520px)]:text-sm lg:text-xl tracking-wide uppercase flex items-center justify-center gap-2 shadow-[0_5px_0_#b45309,0_10px_20px_rgba(0,0,0,0.45)] [@media(max-height:520px)]:shadow-[0_3px_0_#b45309,0_6px_12px_rgba(0,0,0,0.45)] active:translate-y-0.5 active:shadow-[0_2px_0_#b45309] transition-all cursor-pointer shrink-0 whitespace-nowrap"
            >
              <span>START MATCH</span>
              <Play className="w-5 h-5 [@media(max-height:520px)]:w-4 [@media(max-height:520px)]:h-4 fill-slate-900 text-slate-900" />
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
        <div className="relative z-10 w-full h-full flex flex-col safe-screen-pad overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3 shrink-0 max-w-4xl mx-auto w-full">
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

            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  soundEngine.playUiClick();
                  setLobbyShowcaseActive((v) => !v);
                }}
                className={`px-3.5 py-2 rounded-xl border-2 text-xs font-black uppercase flex items-center gap-2 cursor-pointer transition-all ${
                  lobbyShowcaseActive
                    ? 'bg-gradient-to-r from-amber-400 to-orange-500 border-white text-slate-950 shadow-[0_0_14px_rgba(251,191,36,0.45)]'
                    : 'bg-[#1e3a6d] border-white/25 text-sky-100 hover:bg-[#284d8d]'
                }`}
              >
                <Sparkles className="w-4 h-4" />
                <span>Lobby 3D Showcase: {lobbyShowcaseActive ? 'ON' : 'OFF'}</span>
              </button>
              <button
                onClick={() => openShop('weapons')}
                className="px-3.5 py-2 rounded-xl bg-gradient-to-b from-[#1d8cff] to-[#0a60dc] border-2 border-[#7cc4ff] text-white text-xs font-black uppercase flex items-center gap-1.5 cursor-pointer"
              >
                <ShoppingCart className="w-4 h-4" />
                <span>Shop</span>
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto pb-2">
            <div className="bg-[#112446]/90 border-2 border-white/25 rounded-2xl p-4 sm:p-7 max-w-4xl mx-auto w-full backdrop-blur-md shadow-2xl">
            {/* Base Character Color Selector for Default Skin */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-black/30 border border-white/15 rounded-xl p-3 mb-4">
              <div className="text-xs font-black uppercase tracking-wider text-sky-200">
                WARNA KARAKTER DEFAULT:{' '}
                <span style={{ color: CHARACTER_COLORS[selectedColor].hex }}>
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
                      className={`w-7 h-7 rounded-lg transition-all cursor-pointer flex items-center justify-center ${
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
                      style={{
                        background:
                          wKey === 'sniper' && eventState.equippedLegendaryAwp
                            ? 'linear-gradient(90deg, #0b1020 0%, #fbbf24 40%, #06b6d4 75%, #d946ef 100%)'
                            : wKey === 'rifle' && eventState.equippedLegendaryRifle
                              ? 'linear-gradient(90deg, #111018 0%, #dc2626 38%, #f97316 72%, #facc15 100%)'
                              : wKey === 'pistol' && eventState.equippedLegendaryPistol
                                ? 'linear-gradient(90deg, #0c1614 0%, #10b981 38%, #84cc16 72%, #a855f7 100%)'
                                : wKey === 'shotgun' && eventState.equippedLegendaryShotgun
                                  ? 'linear-gradient(90deg, #082f49 0%, #0284c7 38%, #67e8f9 72%, #818cf8 100%)'
                                  : wKey === 'rocket' && eventState.equippedLegendaryRocket
                                    ? 'linear-gradient(90deg, #0a071a 0%, #7c3aed 38%, #f43f5e 72%, #f5d0fe 100%)'
                                    : w.colorHex,
                      }}
                    />
                    <div className="flex items-center justify-between gap-1">
                      <div className="font-black text-xs text-white uppercase">{w.name}</div>
                      {wKey === 'sniper' && eventState.equippedLegendaryAwp && (
                        <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-300/70 text-amber-300">
                          LEGEND
                        </span>
                      )}
                      {wKey === 'rifle' && eventState.equippedLegendaryRifle && (
                        <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-orange-500/25 border border-orange-400/80 text-orange-300">
                          LEGEND
                        </span>
                      )}
                      {wKey === 'pistol' && eventState.equippedLegendaryPistol && (
                        <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-emerald-500/25 border border-lime-400/80 text-lime-300">
                          LEGEND
                        </span>
                      )}
                      {wKey === 'shotgun' && eventState.equippedLegendaryShotgun && (
                        <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-sky-500/25 border border-cyan-300/80 text-cyan-200">
                          LEGEND
                        </span>
                      )}
                      {wKey === 'rocket' && eventState.equippedLegendaryRocket && (
                        <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-violet-500/30 border border-rose-400/80 text-fuchsia-200">
                          LEGEND
                        </span>
                      )}
                    </div>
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
                      <div className="mt-4 space-y-2.5">
                        <div className="rounded-xl border-2 border-orange-500/80 bg-gradient-to-br from-[#160b0f] via-[#2b0f12] to-[#1a1014] p-3.5 shadow-[0_0_24px_rgba(249,115,22,0.28)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="px-2 py-0.5 rounded bg-gradient-to-r from-red-600 to-orange-500 text-white text-[9px] font-black uppercase tracking-wider">
                                ✦ Legendary
                              </span>
                              <span className="text-xs font-black uppercase bg-gradient-to-r from-red-400 via-orange-300 to-yellow-300 bg-clip-text text-transparent">
                                PULSE-4 · Inferno Wyrm
                              </span>
                            </div>
                            <div className="text-[11px] text-orange-100/90 leading-snug">
                              Rifle vulkanik naga obsidian dengan rahang laras terbelah saat menembak, inti magma berputar, sirip punggung melayang, semburan api dragon-breath &amp; pilar lava kill.
                            </div>
                          </div>
                          <button
                            onClick={() => {
                              const next = toggleLegendaryRifleEquip();
                              setEventState(next);
                              if (next.equippedLegendaryRifle) setLobbyShowcaseWeapon('rifle');
                            }}
                            className={`px-3.5 py-2 rounded-lg text-xs font-black uppercase border shrink-0 cursor-pointer transition-all ${
                              eventState.equippedLegendaryRifle
                                ? 'bg-gradient-to-r from-red-600 via-orange-500 to-amber-400 border-white text-white shadow-[0_0_16px_rgba(249,115,22,0.5)]'
                                : 'bg-slate-800 border-orange-400/50 text-orange-200 hover:bg-slate-700'
                            }`}
                          >
                            {eventState.equippedLegendaryRifle ? 'Dipakai ✓' : 'Pakai Skin'}
                          </button>
                        </div>

                        <div className="rounded-xl border border-purple-400/40 bg-purple-950/50 p-3 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-[11px] font-black uppercase text-cyan-300">
                              Skin Event: Prism (Pulse-4)
                            </div>
                            <div className="text-[11px] text-purple-100/90">
                              {eventState.equippedLegendaryRifle
                                ? 'Nonaktifkan Inferno Wyrm di atas untuk memakai Prism.'
                                : eventState.unlockedPrismSkin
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
                      </div>
                    )}
                    {selectedWeaponPreview === 'sniper' && (
                      <div className="mt-4 rounded-xl border-2 border-amber-400/75 bg-gradient-to-br from-[#0b1020] via-[#17153b] to-[#0f172a] p-3.5 shadow-[0_0_24px_rgba(251,191,36,0.22)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="px-2 py-0.5 rounded bg-amber-400 text-[#090d1e] text-[9px] font-black uppercase tracking-wider">
                              ✦ Legendary
                            </span>
                            <span className="text-xs font-black uppercase bg-gradient-to-r from-amber-300 via-cyan-200 to-fuchsia-300 bg-clip-text text-transparent">
                              AWP · Celestial Sovereign
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-200/90 leading-snug">
                            Senjata transformasi 3D dengan sayap melayang, laras railgun terbelah, cincin energi berputar, scope 8x royal, tracer ganda & pilar cahaya kill.
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            const next = toggleLegendaryAwpEquip();
                            setEventState(next);
                            if (next.equippedLegendaryAwp) setLobbyShowcaseWeapon('awp');
                          }}
                          className={`px-3.5 py-2 rounded-lg text-xs font-black uppercase border shrink-0 cursor-pointer transition-all ${
                            eventState.equippedLegendaryAwp
                              ? 'bg-gradient-to-r from-amber-400 to-yellow-300 border-white text-[#090d1e] shadow-[0_0_16px_rgba(251,191,36,0.45)]'
                              : 'bg-slate-800 border-amber-400/50 text-amber-200 hover:bg-slate-700'
                          }`}
                        >
                          {eventState.equippedLegendaryAwp ? 'Dipakai ✓' : 'Pakai Skin'}
                        </button>
                      </div>
                    )}
                    {selectedWeaponPreview === 'pistol' && (
                      <div className="mt-4 rounded-xl border-2 border-emerald-400/80 bg-gradient-to-br from-[#071512] via-[#0d2a20] to-[#1a0f29] p-3.5 shadow-[0_0_24px_rgba(16,185,129,0.28)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="px-2 py-0.5 rounded bg-gradient-to-r from-emerald-500 to-lime-400 text-[#052e16] text-[9px] font-black uppercase tracking-wider">
                              ✦ Legendary
                            </span>
                            <span className="text-xs font-black uppercase bg-gradient-to-r from-emerald-300 via-lime-300 to-purple-300 bg-clip-text text-transparent">
                              STINGER · Neon Venom
                            </span>
                          </div>
                          <div className="text-[11px] text-emerald-100/90 leading-snug">
                            Pistol bio-cyber assassin karbon-giok dengan slide blowback, taring viper mengembang, tabung racun bergelembung, peredam laser &amp; efek ledakan racun emerald-ungu.
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            const next = toggleLegendaryPistolEquip();
                            setEventState(next);
                            if (next.equippedLegendaryPistol) setLobbyShowcaseWeapon('pistol');
                          }}
                          className={`px-3.5 py-2 rounded-lg text-xs font-black uppercase border shrink-0 cursor-pointer transition-all ${
                            eventState.equippedLegendaryPistol
                              ? 'bg-gradient-to-r from-emerald-500 via-lime-400 to-purple-500 border-white text-slate-950 shadow-[0_0_16px_rgba(132,204,22,0.5)]'
                              : 'bg-slate-800 border-emerald-400/50 text-emerald-200 hover:bg-slate-700'
                          }`}
                        >
                          {eventState.equippedLegendaryPistol ? 'Dipakai ✓' : 'Pakai Skin'}
                        </button>
                      </div>
                    )}
                    {selectedWeaponPreview === 'shotgun' && (
                      <div className="mt-4 rounded-xl border-2 border-cyan-400/80 bg-gradient-to-br from-[#061826] via-[#0c2d48] to-[#15183b] p-3.5 shadow-[0_0_24px_rgba(56,189,248,0.28)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="px-2 py-0.5 rounded bg-gradient-to-r from-sky-500 to-cyan-300 text-[#082f49] text-[9px] font-black uppercase tracking-wider">
                              ✦ Legendary
                            </span>
                            <span className="text-xs font-black uppercase bg-gradient-to-r from-sky-300 via-cyan-200 to-indigo-300 bg-clip-text text-transparent">
                              SCATTER-9 · Frostborne Leviathan
                            </span>
                          </div>
                          <div className="text-[11px] text-cyan-100/90 leading-snug">
                            Shotgun kristal es platinum-biru abyssal dengan pompa cryo beranimasi, drum putar 8 peluru menyala, rahang es mengembang, ledakan badai salju &amp; pilar kristal kill.
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            const next = toggleLegendaryShotgunEquip();
                            setEventState(next);
                            if (next.equippedLegendaryShotgun) setLobbyShowcaseWeapon('shotgun');
                          }}
                          className={`px-3.5 py-2 rounded-lg text-xs font-black uppercase border shrink-0 cursor-pointer transition-all ${
                            eventState.equippedLegendaryShotgun
                              ? 'bg-gradient-to-r from-sky-500 via-cyan-300 to-indigo-400 border-white text-slate-950 shadow-[0_0_16px_rgba(56,189,248,0.5)]'
                              : 'bg-slate-800 border-cyan-400/50 text-cyan-200 hover:bg-slate-700'
                          }`}
                        >
                          {eventState.equippedLegendaryShotgun ? 'Dipakai ✓' : 'Pakai Skin'}
                        </button>
                      </div>
                    )}
                    {selectedWeaponPreview === 'rocket' && (
                      <div className="mt-4 rounded-xl border-2 border-violet-500/80 bg-gradient-to-br from-[#0a071a] via-[#26114d] to-[#2e0c25] p-3.5 shadow-[0_0_24px_rgba(139,92,246,0.34)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="px-2 py-0.5 rounded bg-gradient-to-r from-violet-600 to-rose-500 text-white text-[9px] font-black uppercase tracking-wider">
                              ✦ Legendary
                            </span>
                            <span className="text-xs font-black uppercase bg-gradient-to-r from-violet-300 via-fuchsia-200 to-rose-300 bg-clip-text text-transparent">
                              NOVA-X · Singularity Engine
                            </span>
                          </div>
                          <div className="text-[11px] text-violet-100/90 leading-snug">
                            Peluncur roket lubang hitam kosmik dengan inti giroskop 3 cincin gravitasi, 4 sirip orbital berputar, roket supernova berekor plasma &amp; ledakan lubang hitam.
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            const next = toggleLegendaryRocketEquip();
                            setEventState(next);
                            if (next.equippedLegendaryRocket) setLobbyShowcaseWeapon('rocket');
                          }}
                          className={`px-3.5 py-2 rounded-lg text-xs font-black uppercase border shrink-0 cursor-pointer transition-all ${
                            eventState.equippedLegendaryRocket
                              ? 'bg-gradient-to-r from-violet-600 via-fuchsia-500 to-rose-500 border-white text-white shadow-[0_0_16px_rgba(244,63,94,0.5)]'
                              : 'bg-slate-800 border-violet-400/50 text-violet-200 hover:bg-slate-700'
                          }`}
                        >
                          {eventState.equippedLegendaryRocket ? 'Dipakai ✓' : 'Pakai Skin'}
                        </button>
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
        </div>
      )}

      {/* ========================================================= */}
      {/* SCREEN 4: SETTINGS                                        */}
      {/* ========================================================= */}
      {screen === 'settings' && (
        <div className="relative z-10 w-full h-full flex flex-col safe-screen-pad overflow-hidden">
          <div className="flex items-center justify-between mb-3 shrink-0 max-w-2xl mx-auto w-full">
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

            <div className="flex items-center gap-2">
              {onToggleMute && (
                <button
                  onClick={onToggleMute}
                  className="px-3 h-10 rounded-xl bg-[#1e3a6d] hover:bg-[#2b5296] border-2 border-white/30 flex items-center gap-2 cursor-pointer text-xs font-black uppercase"
                  title={isMuted ? 'Unmute Sound' : 'Mute Sound'}
                >
                  {isMuted ? (
                    <VolumeX className="w-4 h-4 text-red-400" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-white" />
                  )}
                  <span>{isMuted ? 'MUTED' : 'AUDIO ON'}</span>
                </button>
              )}
              <button
                onClick={toggleFullscreen}
                className="w-10 h-10 rounded-xl bg-[#1e3a6d] hover:bg-[#2b5296] border-2 border-white/30 flex items-center justify-center cursor-pointer"
                title="Fullscreen"
              >
                <Maximize2 className="w-5 h-5 text-white" />
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto pb-2">
            <div className="bg-[#112446]/92 border-2 border-white/25 rounded-2xl p-4 sm:p-7 max-w-2xl mx-auto w-full backdrop-blur-md shadow-2xl space-y-4">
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
        </div>
      )}

      {/* ========================================================= */}
      {/* SCREEN 5: ABOUT, CONTROLS & EVENT GUIDE                   */}
      {/* ========================================================= */}
      {screen === 'controls' && (
        <div className="relative z-10 w-full h-full flex flex-col safe-screen-pad overflow-hidden">
          <div className="flex items-center justify-between gap-3 mb-3 shrink-0 max-w-3xl mx-auto w-full">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setScreen('lobby')}
                className="w-10 h-10 rounded-xl bg-[#1e3a6d] hover:bg-[#2b5296] border-2 border-white/30 flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-6 h-6 text-white" strokeWidth={3} />
              </button>
              <div className="bg-[#1e3a6d] border-2 border-white/30 rounded-xl px-5 py-1.5 -skew-x-12">
                <h2 className="skew-x-12 text-lg sm:text-xl font-black uppercase text-white">
                  ABOUT CHROMA STRIKE 3D
                </h2>
              </div>
            </div>

            <button
              onClick={() => setScreen('event')}
              className="relative px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#ef4444] to-[#e11d48] border-2 border-amber-300 text-white font-black text-xs uppercase flex items-center gap-2 cursor-pointer"
            >
              <Gift className="w-4 h-4 text-[#fde047]" />
              <span>COLOR CLASH</span>
              {claimableEventCount > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-[#fde047] text-slate-950 text-[10px] font-black">
                  {claimableEventCount}
                </span>
              )}
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto pb-2">
            <div className="bg-[#112446]/92 border-2 border-white/25 rounded-2xl p-4 sm:p-7 max-w-3xl mx-auto w-full backdrop-blur-md shadow-2xl space-y-4">
            <div className="bg-gradient-to-r from-[#1a3a7a] to-[#0f2452] border border-sky-400/35 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-sm font-black uppercase text-[#fde047]">
                  CHROMA STRIKE 3D · 3D LOW-POLY FPS
                </div>
                <p className="text-xs text-slate-200 mt-0.5 leading-relaxed">
                  Arena FPS cepat 60 FPS dengan grafis low-poly cerah, koleksi skin karakter &amp; senjata Legendary, kontrol Android/PC kustom, dan 5 mode pertempuran seru.
                </p>
              </div>
              <button
                onClick={() => openShop('skins')}
                className="px-4 py-2 rounded-xl bg-gradient-to-b from-[#1d8cff] to-[#0a60dc] border border-[#7cc4ff] text-white font-black text-xs uppercase shrink-0 cursor-pointer flex items-center gap-1.5"
              >
                <ShoppingCart className="w-4 h-4" />
                <span>BUKA SHOP</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                  5 GAME MODES
                </div>
                <div>
                  <span className="font-black text-white">DEATHMATCH:</span> Free-for-all individu, kill terbanyak menang.
                </div>
                <div>
                  <span className="font-black text-red-400">TDM:</span> Tim Merah vs Tim Biru menuju eliminasi terbanyak.
                </div>
                <div>
                  <span className="font-black text-blue-300">CAPTURE THE FLAG:</span> Rebut bendera lawan dan bawa pulang ke markas!
                </div>
                <div>
                  <span className="font-black text-amber-300">SECTOR DOMINATION:</span> Invaders kuasai Sector A/B 30 detik, Defenders bertahan!
                </div>
                <div>
                  <span className="font-black text-emerald-300">SNIPER ROOFTOPS:</span> Duel sniper jarak jauh antar gedung 10 tingkat!
                </div>
              </div>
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
