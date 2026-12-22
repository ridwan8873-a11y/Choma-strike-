import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  Crosshair,
  Flame,
  Lock,
  Palette,
  RotateCw,
  Shield,
  ShoppingCart,
  Sparkles,
  Target,
  X,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../audio/SoundEngine';
import {
  equipPrimaryWeapon,
  EventState,
  setWeaponSkinSelection,
} from '../game/eventSystem';
import { t } from '../game/localization';
import { ShopCategory } from '../game/shopSystem';
import {
  ARMORY_CATEGORIES,
  ArmoryCategory,
  countOwnedWeapons,
  countOwnedWeaponSkins,
  getActiveWeaponSkin,
  getOwnedSkinsForWeapon,
  getRealWeaponStats,
  isWeaponOwned,
  WEAPON_ARMORY_ORDER,
  WEAPON_SKIN_CATALOG,
  WEAPON_TYPE_LABEL,
  WeaponSkinDef,
} from '../game/weaponArmoryData';
import { WEAPON_CONFIGS } from '../game/weapons';
import {
  CHARACTER_COLORS,
  CharacterColor,
  LanguageCode,
  WeaponType,
} from '../types/game';
import { WeaponArmoryCanvas } from './WeaponArmoryCanvas';

interface WeaponArmoryViewProps {
  eventState: EventState;
  onUpdateEventState: (next: EventState) => void;
  selectedColor: CharacterColor;
  onSelectColor: (color: CharacterColor) => void;
  lobbyShowcaseActive: boolean;
  onToggleLobbyShowcase: () => void;
  onBack: () => void;
  onOpenShop: (category: ShopCategory) => void;
  language: LanguageCode;
}

const COLOR_OPTIONS: CharacterColor[] = [
  'red',
  'blue',
  'cyan',
  'orange',
  'green',
  'yellow',
  'purple',
];

function getWeaponIcon(weapon: WeaponType) {
  switch (weapon) {
    case 'rifle':
      return Crosshair;
    case 'pistol':
      return Zap;
    case 'shotgun':
      return Shield;
    case 'sniper':
      return Target;
    case 'rocket':
      return Flame;
  }
}

export const WeaponArmoryView: React.FC<WeaponArmoryViewProps> = ({
  eventState,
  onUpdateEventState,
  selectedColor,
  onSelectColor,
  lobbyShowcaseActive,
  onToggleLobbyShowcase,
  onBack,
  onOpenShop,
  language,
}) => {
  const [activeCategory, setActiveCategory] = useState<ArmoryCategory>('all');
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponType>(
    eventState.equippedWeapon || 'rifle'
  );
  const [showSkinsModal, setShowSkinsModal] = useState(false);

  const ownedWeaponsCount = useMemo(() => countOwnedWeapons(eventState), [eventState]);
  const ownedSkinsCount = useMemo(() => countOwnedWeaponSkins(eventState), [eventState]);

  const visibleWeapons = useMemo(
    () =>
      activeCategory === 'all'
        ? WEAPON_ARMORY_ORDER
        : WEAPON_ARMORY_ORDER.filter((w) => w === activeCategory),
    [activeCategory]
  );

  const weaponCfg = WEAPON_CONFIGS[selectedWeapon];
  const activeSkin = useMemo(
    () => getActiveWeaponSkin(eventState, selectedWeapon),
    [eventState, selectedWeapon]
  );
  const ownedSkinsForSelected = useMemo(
    () => getOwnedSkinsForWeapon(eventState, selectedWeapon),
    [eventState, selectedWeapon]
  );
  const totalSkinsForSelected = WEAPON_SKIN_CATALOG[selectedWeapon].length;
  const hasLockedSkinsInShop = totalSkinsForSelected > ownedSkinsForSelected.length;

  const isSelectedOwned = isWeaponOwned(eventState, selectedWeapon);
  const isSelectedEquipped = eventState.equippedWeapon === selectedWeapon;
  const realStats = useMemo(() => getRealWeaponStats(selectedWeapon), [selectedWeapon]);

  const playWeaponPreviewCue = (weapon: WeaponType, skin: WeaponSkinDef) => {
    soundEngine.resume();
    if (skin.style === 'legendary') {
      if (weapon === 'rocket') soundEngine.playRocketShowcaseLock();
      else if (weapon === 'shotgun') soundEngine.playShotgunShowcasePump();
      else if (weapon === 'pistol') soundEngine.playPistolShowcaseDraw();
      else if (weapon === 'rifle') soundEngine.playRifleShowcaseIgnite();
      else if (weapon === 'sniper') soundEngine.playAwpShowcaseLift();
      return;
    }
    soundEngine.playUiClick();
  };

  const handleSelectCategory = (cat: ArmoryCategory) => {
    soundEngine.playUiClick();
    setActiveCategory(cat);
    if (cat !== 'all') {
      setSelectedWeapon(cat);
    }
  };

  const handleSelectWeaponCard = (weapon: WeaponType) => {
    soundEngine.playUiClick();
    setSelectedWeapon(weapon);
  };

  const handleEquipPrimary = () => {
    if (!isSelectedOwned) return;
    const next = equipPrimaryWeapon(selectedWeapon);
    onUpdateEventState(next);
    playWeaponPreviewCue(selectedWeapon, getActiveWeaponSkin(next, selectedWeapon));
  };

  const handleSelectOwnedSkin = (skin: WeaponSkinDef) => {
    const next = setWeaponSkinSelection(selectedWeapon, skin.id);
    onUpdateEventState(next);
    playWeaponPreviewCue(selectedWeapon, skin);
  };

  const rarityBadgeClass = (rarity: WeaponSkinDef['rarity']) => {
    if (rarity === 'legendary') {
      return 'bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 border-amber-200';
    }
    if (rarity === 'epic') {
      return 'bg-gradient-to-r from-purple-500 to-fuchsia-500 text-white border-fuchsia-300';
    }
    return 'bg-[#1e3a6d] text-sky-200 border-sky-400/40';
  };

  return (
    <div className="relative z-10 w-full h-full flex flex-col safe-screen-pad overflow-hidden select-none">
      {/* 1. HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 shrink-0 w-full max-w-6xl mx-auto">
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => {
              soundEngine.playUiClick();
              onBack();
            }}
            className="w-10 h-10 rounded-xl bg-gradient-to-b from-[#254988] to-[#162d5c] hover:brightness-110 border-2 border-white/30 flex items-center justify-center shadow-[0_3px_0_#0b1633] active:translate-y-0.5 transition-all cursor-pointer"
            title={t(language, 'back')}
          >
            <ChevronLeft className="w-6 h-6 text-white" strokeWidth={3} />
          </button>

          <div className="bg-gradient-to-b from-[#1e3a6d] to-[#12264d] border-2 border-[#38bdf8]/50 rounded-xl px-4 sm:px-5 py-1.5 -skew-x-12 shadow-lg">
            <h2 className="skew-x-12 text-base sm:text-xl font-black uppercase tracking-wide text-white flex items-center gap-2">
              <span className="text-[#fde047]">✦</span>
              <span>{t(language, 'weaponArmory')}</span>
            </h2>
          </div>
        </div>

        {/* Owned Counts & Quick Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="bg-[#0b1633]/90 border-2 border-white/20 rounded-xl px-3 py-1.5 flex items-center gap-2 text-[11px] sm:text-xs font-black">
            <span className="text-sky-300 uppercase">{t(language, 'ownedWeapons')}:</span>
            <span className="text-[#fde047]">
              {ownedWeaponsCount.owned}/{ownedWeaponsCount.total}
            </span>
          </div>

          <div className="bg-[#0b1633]/90 border-2 border-white/20 rounded-xl px-3 py-1.5 flex items-center gap-2 text-[11px] sm:text-xs font-black">
            <span className="text-sky-300 uppercase">{t(language, 'ownedSkins')}:</span>
            <span className="text-[#38bdf8]">
              {ownedSkinsCount.owned}/{ownedSkinsCount.total}
            </span>
          </div>

          <button
            onClick={() => {
              soundEngine.playUiClick();
              onToggleLobbyShowcase();
            }}
            className={`px-3 py-1.5 rounded-xl border-2 text-[11px] font-black uppercase flex items-center gap-1.5 cursor-pointer transition-all ${
              lobbyShowcaseActive
                ? 'bg-gradient-to-b from-[#fde047] to-[#facc15] border-[#fef9c3] text-slate-950 shadow-[0_3px_0_#b45309]'
                : 'bg-[#162d5c] border-white/25 text-sky-100 hover:bg-[#1f4082]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t(language, 'lobbyShowcase')}:</span>
            <span>{lobbyShowcaseActive ? 'ON' : 'OFF'}</span>
          </button>

          <button
            onClick={() => {
              soundEngine.playUiClick();
              onOpenShop('weapons');
            }}
            className="px-3.5 py-1.5 rounded-xl bg-gradient-to-b from-[#1d8cff] to-[#0a60dc] hover:brightness-110 border-2 border-[#7cc4ff] text-white text-[11px] sm:text-xs font-black uppercase flex items-center gap-1.5 shadow-[0_3px_0_#073d91] active:translate-y-0.5 transition-all cursor-pointer"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            <span>SHOP</span>
          </button>
        </div>
      </div>

      {/* MAIN ARMORY BODY */}
      <div className="flex-1 min-h-0 max-w-6xl w-full mx-auto flex flex-col gap-2.5 overflow-hidden">
        {/* TOP ROW: Categories Sidebar + 3D Preview + Weapon Stats */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-2.5 overflow-y-auto lg:overflow-hidden pr-0.5">
          {/* 2. WEAPON CATEGORIES SIDEBAR */}
          <div className="lg:col-span-2 bg-[#112446]/92 border-2 border-white/25 rounded-2xl p-2 flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-y-auto shrink-0 backdrop-blur-md shadow-xl">
            {ARMORY_CATEGORIES.map((cat) => {
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => handleSelectCategory(cat.id)}
                  className={`px-3 py-2 sm:py-2.5 rounded-xl font-black text-xs uppercase tracking-wider text-left transition-all cursor-pointer shrink-0 flex items-center justify-between gap-2 ${
                    active
                      ? 'bg-gradient-to-b from-[#fde047] to-[#facc15] border-2 border-[#fef9c3] text-slate-950 shadow-[0_3px_0_#b45309]'
                      : 'bg-[#162d5c] hover:bg-[#1f3e7d] border-2 border-white/15 text-sky-100'
                  }`}
                >
                  <span>{cat.id === 'all' ? t(language, 'allCategory') : cat.label}</span>
                  {cat.id !== 'all' && eventState.equippedWeapon === cat.id && (
                    <span
                      className={`w-2 h-2 rounded-full ${
                        active ? 'bg-slate-950' : 'bg-[#38bdf8]'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* 3. CENTER 3D WEAPON PREVIEW */}
          <div className="lg:col-span-6 relative min-h-[240px] sm:min-h-[270px] bg-gradient-to-b from-[#162d5c]/95 via-[#0f2247]/95 to-[#0b1633]/98 border-2 border-[#38bdf8]/45 rounded-2xl overflow-hidden flex flex-col justify-between shadow-2xl backdrop-blur-md">
            {/* Ambient radial glow */}
            <div
              className="absolute inset-0 pointer-events-none opacity-45"
              style={{
                background:
                  activeSkin.rarity === 'legendary'
                    ? 'radial-gradient(circle at 50% 45%, rgba(250,204,21,0.35), transparent 65%)'
                    : activeSkin.rarity === 'epic'
                      ? 'radial-gradient(circle at 50% 45%, rgba(168,85,247,0.32), transparent 65%)'
                      : 'radial-gradient(circle at 50% 45%, rgba(56,189,248,0.28), transparent 65%)',
              }}
            />

            {/* Top Info Strip */}
            <div className="relative z-10 p-3 flex items-start justify-between gap-2 pointer-events-none">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded-lg bg-[#0b1633]/85 border border-[#38bdf8]/40 text-[10px] font-black uppercase text-[#38bdf8]">
                    {WEAPON_TYPE_LABEL[selectedWeapon]}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-lg border text-[10px] font-black uppercase ${
                      isSelectedOwned
                        ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300'
                        : 'bg-red-500/20 border-red-400/60 text-red-300'
                    }`}
                  >
                    {isSelectedOwned ? t(language, 'owned') : t(language, 'locked')}
                  </span>
                </div>
                <h3 className="text-xl sm:text-2xl font-black uppercase text-white tracking-tight mt-1 drop-shadow">
                  {weaponCfg.name}
                </h3>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span
                    className={`px-2 py-0.5 rounded-md border text-[10px] font-black uppercase ${rarityBadgeClass(
                      activeSkin.rarity
                    )}`}
                  >
                    {activeSkin.name}
                  </span>
                </div>
              </div>

              <div className="bg-[#0b1633]/80 border border-white/15 rounded-xl px-2.5 py-1 flex items-center gap-1.5 text-[10px] font-bold text-sky-200">
                <RotateCw className="w-3 h-3 text-[#38bdf8]" />
                <span>{t(language, 'dragToRotate')}</span>
              </div>
            </div>

            {/* Interactive 3D Viewport */}
            <div className="relative z-10 flex-1 min-h-[160px]">
              <WeaponArmoryCanvas weaponType={selectedWeapon} skin={activeSkin} />
            </div>

            {/* Bottom Preview Action Buttons: EQUIP + WEAPON SKINS */}
            <div className="relative z-10 p-3 bg-[#0b1633]/80 border-t border-white/15 flex flex-wrap items-center justify-between gap-2">
              <button
                onClick={handleEquipPrimary}
                disabled={!isSelectedOwned}
                className={`flex-1 min-w-[130px] py-2.5 px-4 rounded-xl font-black text-xs sm:text-sm uppercase flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  isSelectedEquipped
                    ? 'bg-emerald-500/25 border-2 border-emerald-400 text-emerald-300'
                    : isSelectedOwned
                      ? 'bg-gradient-to-b from-[#fde047] to-[#facc15] hover:from-[#fef08a] hover:to-[#fde047] border-2 border-[#fef9c3] text-slate-950 shadow-[0_4px_0_#b45309] active:translate-y-0.5'
                      : 'bg-slate-800 border-2 border-white/15 text-slate-400 cursor-not-allowed'
                }`}
              >
                {isSelectedEquipped ? (
                  <>
                    <Check className="w-4 h-4" strokeWidth={3} />
                    <span>{t(language, 'equipped')}</span>
                  </>
                ) : isSelectedOwned ? (
                  <span>{t(language, 'equip')}</span>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>{t(language, 'locked')}</span>
                  </>
                )}
              </button>

              <button
                onClick={() => {
                  soundEngine.playUiClick();
                  setShowSkinsModal(true);
                }}
                className="flex-1 min-w-[140px] py-2.5 px-4 rounded-xl bg-gradient-to-b from-[#1d8cff] to-[#0a60dc] hover:brightness-110 border-2 border-[#7cc4ff] text-white font-black text-xs sm:text-sm uppercase flex items-center justify-center gap-2 shadow-[0_4px_0_#073d91] active:translate-y-0.5 transition-all cursor-pointer"
              >
                <Palette className="w-4 h-4" />
                <span>
                  {t(language, 'weaponSkins')} ({ownedSkinsForSelected.length})
                </span>
              </button>
            </div>
          </div>

          {/* 4. WEAPON STATISTICS PANEL (Right) */}
          <div className="lg:col-span-4 bg-[#112446]/92 border-2 border-white/25 rounded-2xl p-3.5 sm:p-4 flex flex-col justify-between gap-3 backdrop-blur-md shadow-xl overflow-y-auto">
            <div>
              <div className="flex items-center justify-between border-b border-white/15 pb-2 mb-3">
                <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-[#fde047]">
                  SPECIFICATIONS
                </span>
                <span className="text-[11px] font-mono font-bold text-[#38bdf8] uppercase">
                  {weaponCfg.isAutomatic ? 'AUTO' : 'SEMI / BOLT'}
                </span>
              </div>

              <div className="space-y-2.5 font-mono text-xs">
                {realStats.map((row) => (
                  <div key={row.key}>
                    <div className="flex justify-between items-center text-[11px] font-bold mb-1">
                      <span className="text-sky-200 uppercase">{t(language, row.key)}</span>
                      <span className="text-white font-black">{row.display}</span>
                    </div>
                    <div className="h-2.5 bg-[#0b1633] border border-white/10 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${row.percent}%`,
                          background: `linear-gradient(90deg, #1d8cff 0%, ${weaponCfg.colorHex} 65%, #fde047 100%)`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <p className="text-[11px] sm:text-xs text-slate-200/90 mt-3 leading-relaxed bg-[#0b1633]/65 border border-white/10 rounded-xl p-2.5">
                {weaponCfg.description}
              </p>

              {!isSelectedOwned && (
                <div className="mt-2.5 px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-400/50 text-[11px] font-bold text-amber-200 flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>{t(language, 'unlockViaShop')}</span>
                </div>
              )}
            </div>

            {/* Compact Default Suit Color Selector */}
            <div className="bg-[#0b1633]/80 border border-white/15 rounded-xl p-2.5 flex items-center justify-between gap-2">
              <div className="text-[10px] font-black uppercase text-sky-200 leading-tight">
                SUIT COLOR
                <div
                  className="text-xs"
                  style={{ color: CHARACTER_COLORS[selectedColor].hex }}
                >
                  {CHARACTER_COLORS[selectedColor].name}
                </div>
              </div>
              <div className="flex items-center gap-1">
                {COLOR_OPTIONS.map((c) => {
                  const def = CHARACTER_COLORS[c];
                  const active = selectedColor === c;
                  return (
                    <button
                      key={c}
                      onClick={() => {
                        soundEngine.playUiClick();
                        onSelectColor(c);
                      }}
                      className={`w-6 h-6 rounded-lg transition-all cursor-pointer flex items-center justify-center ${
                        active
                          ? 'ring-2 ring-white scale-110 shadow'
                          : 'opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: def.hex }}
                      title={def.name}
                    >
                      {active && (
                        <Check className="w-3 h-3 text-white drop-shadow" strokeWidth={3} />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* 5. WEAPON SELECTION STRIP (Bottom Cards) */}
        <div className="shrink-0 bg-[#112446]/92 border-2 border-white/25 rounded-2xl p-2.5 backdrop-blur-md shadow-xl">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {visibleWeapons.map((wKey) => {
              const cfg = WEAPON_CONFIGS[wKey];
              const wSkin = getActiveWeaponSkin(eventState, wKey);
              const owned = isWeaponOwned(eventState, wKey);
              const isSelected = selectedWeapon === wKey;
              const isEquipped = eventState.equippedWeapon === wKey;
              const Icon = getWeaponIcon(wKey);

              return (
                <button
                  key={wKey}
                  onClick={() => handleSelectWeaponCard(wKey)}
                  className={`relative p-2.5 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col gap-1.5 ${
                    isSelected
                      ? 'bg-[#1b3a73] border-[#38bdf8] ring-2 ring-[#fde047]/80 shadow-[0_0_16px_rgba(56,189,248,0.35)] -translate-y-0.5'
                      : 'bg-[#0b1633]/85 border-white/15 hover:border-white/40 hover:bg-[#162d5c]/80'
                  }`}
                >
                  {/* Skin Accent Strip */}
                  <div
                    className="w-full h-2 rounded-full"
                    style={{ background: wSkin.accentGradient }}
                  />

                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-[#162d5c] border border-white/15 flex items-center justify-center shrink-0">
                        <Icon
                          className="w-4 h-4"
                          style={{ color: cfg.colorHex }}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="font-black text-xs text-white uppercase truncate">
                          {cfg.name}
                        </div>
                        <div className="text-[9px] font-bold text-sky-300 uppercase truncate">
                          {wKey}
                        </div>
                      </div>
                    </div>

                    {isEquipped ? (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/25 border border-emerald-400/70 text-[9px] font-black text-emerald-300 uppercase shrink-0">
                        {t(language, 'equipped')}
                      </span>
                    ) : (
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[9px] font-black uppercase shrink-0 ${
                          owned
                            ? 'bg-sky-500/15 border-sky-400/40 text-sky-200'
                            : 'bg-red-500/20 border-red-400/50 text-red-300'
                        }`}
                      >
                        {owned ? t(language, 'owned') : t(language, 'locked')}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 6. WEAPON SKINS MODAL (STRICTLY OWNED SKINS ONLY + GO TO SHOP) */}
      {showSkinsModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center safe-screen-pad">
          <div className="bg-[#112446] border-2 border-[#38bdf8]/60 rounded-2xl max-w-lg w-full max-h-[88dvh] flex flex-col overflow-hidden shadow-2xl">
            {/* Modal Header */}
            <div className="px-4 py-3 bg-[#0b1633] border-b border-white/15 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-black uppercase text-white flex items-center gap-2">
                  <Palette className="w-5 h-5 text-[#fde047]" />
                  <span>
                    {weaponCfg.name} · {t(language, 'ownedSkinsTitle')}
                  </span>
                </h3>
                <p className="text-[11px] text-sky-200/80 mt-0.5">
                  {t(language, 'ownedSkinsHint')}
                </p>
              </div>
              <button
                onClick={() => {
                  soundEngine.playUiClick();
                  setShowSkinsModal(false);
                }}
                className="w-9 h-9 rounded-xl bg-red-500/25 hover:bg-red-500/40 border border-red-400/50 text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Strictly Owned Skins List */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-2.5">
              {ownedSkinsForSelected.map((skin) => {
                const isEquipped = activeSkin.id === skin.id;
                return (
                  <div
                    key={skin.id}
                    className={`rounded-xl border-2 p-3 flex items-center justify-between gap-3 transition-all ${
                      isEquipped
                        ? 'bg-[#1b3a73] border-[#fde047] shadow-[0_0_16px_rgba(250,204,21,0.25)]'
                        : 'bg-[#0b1633]/85 border-white/15 hover:border-[#38bdf8]/60'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div
                        className="w-24 h-2 rounded-full mb-1.5"
                        style={{ background: skin.accentGradient }}
                      />
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-black text-sm text-white uppercase">
                          {skin.name}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded border text-[9px] font-black uppercase ${rarityBadgeClass(
                            skin.rarity
                          )}`}
                        >
                          {skin.rarity}
                        </span>
                      </div>
                      <p className="text-[11px] text-sky-100/80 mt-0.5 leading-snug">
                        {skin.description}
                      </p>
                    </div>

                    <button
                      onClick={() => handleSelectOwnedSkin(skin)}
                      className={`px-3.5 py-2 rounded-xl font-black text-xs uppercase shrink-0 cursor-pointer transition-all ${
                        isEquipped
                          ? 'bg-emerald-500 border-2 border-emerald-200 text-white'
                          : 'bg-gradient-to-b from-[#fde047] to-[#facc15] border-2 border-[#fef9c3] text-slate-950 shadow-[0_3px_0_#b45309] active:translate-y-0.5'
                      }`}
                    >
                      {isEquipped ? t(language, 'equipped') : t(language, 'equip')}
                    </button>
                  </div>
                );
              })}

              {ownedSkinsForSelected.length <= 1 && (
                <div className="text-center text-xs text-sky-200/80 py-2">
                  {t(language, 'noExtraSkinsOwned')}
                </div>
              )}
            </div>

            {/* Footer: GO TO SHOP */}
            <div className="px-4 py-3 bg-[#0b1633] border-t border-white/15 flex items-center justify-between gap-3">
              <div className="text-xs text-sky-200 font-bold">
                {hasLockedSkinsInShop
                  ? `${t(language, 'moreSkinsInShop')} (${
                      totalSkinsForSelected - ownedSkinsForSelected.length
                    })`
                  : 'All skins owned!'}
              </div>
              <button
                onClick={() => {
                  soundEngine.playUiClick();
                  setShowSkinsModal(false);
                  onOpenShop('weapons');
                }}
                className="px-4 py-2 rounded-xl bg-gradient-to-b from-[#1d8cff] to-[#0a60dc] hover:brightness-110 border-2 border-[#7cc4ff] text-white font-black text-xs uppercase flex items-center gap-1.5 shadow-[0_3px_0_#073d91] cursor-pointer shrink-0"
              >
                <ShoppingCart className="w-4 h-4" />
                <span>{t(language, 'goToShop')}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
