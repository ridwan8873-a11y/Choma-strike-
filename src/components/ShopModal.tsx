import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Coins,
  Crown,
  Crosshair,
  Gift,
  Lock,
  Play,
  Plus,
  RotateCw,
  Settings as SettingsIcon,
  Shirt,
  ShoppingCart,
  Star,
  Swords,
  Trophy,
  X,
  AlertTriangle,
  Wallet,
  History,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../audio/SoundEngine';
import { addCoinsToAccount, EventState } from '../game/eventSystem';
import {
  DANA_PAYMENT_CONFIG,
  equipShopItem,
  isShopItemEquipped,
  isShopItemOwned,
  markAllShopItemsSeen,
  purchaseShopItem,
  RARITY_STYLE,
  SHOP_ITEMS,
  ShopCategory,
  ShopItemDef,
  ShopRarity,
  TOPUP_PACKAGES,
  TopUpPackage,
} from '../game/shopSystem';
import { CharacterColor } from '../types/game';
import { bakeShopThumbnails } from '../utils/shopThumbnails';
import { CoinsStackSvg } from './ColorClashBannerCanvas';
import { PaymentCheckoutModal } from './PaymentCheckoutModal';
import { TransactionHistoryModal } from './TransactionHistoryModal';
import { SERVER_PRODUCTS } from '../server/catalog';
import { ShopPreviewCanvas } from './ShopPreviewCanvas';

interface ShopModalProps {
  eventState: EventState;
  playerColor: CharacterColor;
  initialCategory?: ShopCategory;
  onUpdateEventState: (next: EventState) => void;
  onClose: () => void;
  onOpenSettings: () => void;
  onOpenEvent: () => void;
  onGoToPlay: () => void;
}

const CATEGORIES: {
  id: ShopCategory;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'skins', label: 'SKINS', icon: Shirt },
  { id: 'weapons', label: 'WEAPONS', icon: Swords },
  { id: 'bundles', label: 'BUNDLES', icon: Star },
  { id: 'featured', label: 'FEATURED', icon: Gift },
  { id: 'currency', label: 'CURRENCY', icon: Coins },
];

const RARITY_FILTERS: { id: 'all' | ShopRarity; label: string }[] = [
  { id: 'all', label: 'ALL' },
  { id: 'common', label: 'COMMON' },
  { id: 'rare', label: 'RARE' },
  { id: 'epic', label: 'EPIC' },
  { id: 'legendary', label: 'LEGENDARY' },
];

export const ShopModal: React.FC<ShopModalProps> = ({
  eventState,
  playerColor,
  initialCategory = 'skins',
  onUpdateEventState,
  onClose,
  onOpenSettings,
  onOpenEvent,
  onGoToPlay,
}) => {
  const [category, setCategory] = useState<ShopCategory>(initialCategory);
  const [rarityFilter, setRarityFilter] = useState<'all' | ShopRarity>('all');
  const [selectedItemId, setSelectedItemId] = useState<string>('skin_default');
  const [checkoutProduct, setCheckoutProduct] = useState<{
    id: string;
    name: string;
    type: 'coins' | 'skin' | 'weapon' | 'bundle';
    priceIdr: number;
    priceUsd: number;
    coinsAmount?: number;
    bonusCoins?: number;
    description: string;
  } | null>(null);
  const [showHistoryModal, setShowHistoryModal] = useState<boolean>(false);
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<{
    type: 'error' | 'success';
    message: string;
  } | null>(null);
  const [buttonPulse, setButtonPulse] = useState<boolean>(false);

  // Mark unseen items as seen once Shop opens
  useEffect(() => {
    const updated = markAllShopItemsSeen();
    if (updated.seenShopItems.length !== eventState.seenShopItems.length) {
      onUpdateEventState(updated);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Bake crisp 3D PNG thumbnails asynchronously once mounted
  useEffect(() => {
    const id = window.setTimeout(() => {
      const baked = bakeShopThumbnails(playerColor);
      setThumbnails(baked);
    }, 20);
    return () => window.clearTimeout(id);
  }, [playerColor]);

  // Clear toast automatically
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const filteredItems = useMemo(() => {
    if (category === 'currency') return [];
    return SHOP_ITEMS.filter((item) => {
      const matchesCat =
        category === 'featured' ? Boolean(item.featured) : item.category === category;
      if (!matchesCat) return false;
      if (rarityFilter === 'all') return true;
      return item.rarity === rarityFilter;
    });
  }, [category, rarityFilter]);

  const selectedItem: ShopItemDef = useMemo(() => {
    const found = SHOP_ITEMS.find((i) => i.id === selectedItemId);
    if (found) return found;
    return filteredItems[0] || SHOP_ITEMS[0];
  }, [selectedItemId, filteredItems]);

  const handleSelectCategory = (cat: ShopCategory) => {
    soundEngine.playUiClick();
    setCategory(cat);
    if (cat !== 'currency') {
      const firstInCat = SHOP_ITEMS.find((i) =>
        cat === 'featured' ? Boolean(i.featured) : i.category === cat
      );
      if (firstInCat) setSelectedItemId(firstInCat.id);
    }
  };

  const handleSelectRarity = (r: 'all' | ShopRarity) => {
    soundEngine.playUiClick();
    setRarityFilter(r);
  };

  const handleSelectItem = (item: ShopItemDef) => {
    soundEngine.playUiClick();
    setSelectedItemId(item.id);
  };

  const handlePrimaryAction = () => {
    const owned = isShopItemOwned(eventState, selectedItem);
    const equipped = isShopItemEquipped(eventState, selectedItem);
    if (equipped) return;

    setButtonPulse(true);
    window.setTimeout(() => setButtonPulse(false), 240);

    if (owned) {
      const next = equipShopItem(selectedItem.id);
      onUpdateEventState(next);
      soundEngine.playShopEquip();
      setToast({
        type: 'success',
        message: `${selectedItem.name.toUpperCase()} EQUIPPED!`,
      });
      return;
    }

    const res = purchaseShopItem(selectedItem.id);
    if (!res.ok) {
      if (res.reason === 'not_enough_coins') {
        soundEngine.playShopError();
        setToast({
          type: 'error',
          message: 'NOT ENOUGH COINS',
        });
      }
      return;
    }

    onUpdateEventState(res.state);
    soundEngine.playShopBuy();
    setToast({
      type: 'success',
      message: `${selectedItem.name.toUpperCase()} UNLOCKED!`,
    });
  };

  const selectedOwned = isShopItemOwned(eventState, selectedItem);
  const selectedEquipped = isShopItemEquipped(eventState, selectedItem);
  const selectedRarity = RARITY_STYLE[selectedItem.rarity];

  return (
    <div className="relative z-20 w-full h-full flex flex-col justify-between safe-screen-pad overflow-hidden bg-slate-950/55 backdrop-blur-sm animate-shop-fade">
      {/* NOT ENOUGH COINS / PURCHASE TOAST */}
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 pointer-events-none">
          <div
            className={`px-5 py-2.5 rounded-2xl border-2 font-black text-xs sm:text-sm uppercase tracking-wider shadow-2xl flex items-center gap-2 animate-shop-toast ${
              toast.type === 'error'
                ? 'bg-gradient-to-r from-red-600 to-rose-600 border-amber-200 text-white shadow-[0_6px_24px_rgba(220,38,38,0.65)]'
                : 'bg-gradient-to-r from-emerald-500 to-green-600 border-white text-white shadow-[0_6px_24px_rgba(16,185,129,0.55)]'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertTriangle className="w-4 h-4 text-[#fde047] shrink-0" />
            ) : (
              <Check className="w-4 h-4 text-white shrink-0" strokeWidth={3} />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* TOP LOBBY HEADER STRIP (Matches Reference 2 Top Bar) */}
      <div className="flex items-center justify-between gap-2 shrink-0 mb-1.5 sm:mb-3 [@media(max-height:520px)]:mb-1 max-w-6xl w-full mx-auto">
        <div className="inline-flex items-center gap-2 bg-[#1e3a6d]/95 border-2 border-white/25 rounded-2xl px-3.5 py-1.5 shadow-[0_4px_0_rgba(15,23,42,0.55)] -skew-x-6">
          <div className="skew-x-6 flex items-center gap-2">
            <Crown className="w-5 h-5 sm:w-6 sm:h-6 text-[#facc15] fill-[#facc15] drop-shadow" />
            <div className="leading-none">
              <div className="text-xs sm:text-base font-black uppercase tracking-tight text-white">
                CHROMA
              </div>
              <div className="text-[11px] sm:text-sm font-black uppercase tracking-wider text-[#fde047] -mt-0.5">
                STRIKE 3D
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="h-9 sm:h-10 [@media(max-height:520px)]:h-8 pl-2.5 pr-1.5 rounded-xl bg-[#162d5c]/95 border-2 border-white/25 flex items-center gap-2 shadow-[0_4px_0_rgba(15,23,42,0.55)]">
            <CoinsStackSvg className="w-5 h-5 [@media(max-height:520px)]:w-4 [@media(max-height:520px)]:h-4 shrink-0" />
            <span className="text-xs sm:text-sm font-black text-white tabular-nums min-w-[24px] text-right">
              {eventState.coins}
            </span>
            <button
              onClick={() => handleSelectCategory('currency')}
              className="w-6 h-6 sm:w-7 sm:h-7 [@media(max-height:520px)]:w-5 [@media(max-height:520px)]:h-5 rounded-lg bg-gradient-to-b from-[#38bdf8] to-[#0284c7] hover:from-[#7dd3fc] hover:to-[#0ea5e9] border border-white/40 flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
              title="Cara Mendapatkan Koin"
            >
              <Plus className="w-4 h-4 text-white" strokeWidth={3.5} />
            </button>
          </div>

          <button
            onClick={() => {
              soundEngine.playUiClick();
              onOpenSettings();
            }}
            className="w-9 h-9 sm:w-10 sm:h-10 [@media(max-height:520px)]:w-8 [@media(max-height:520px)]:h-8 rounded-xl bg-[#1e3a6d]/95 hover:bg-[#2a5194] border-2 border-white/25 flex items-center justify-center shadow-[0_4px_0_rgba(15,23,42,0.55)] active:translate-y-0.5 transition-all cursor-pointer"
            title="Settings"
          >
            <SettingsIcon className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
          </button>
        </div>
      </div>

      {/* MAIN SHOP WINDOW CONTAINER (Matches Reference 2) */}
      <div className="relative flex-1 min-h-0 max-w-6xl w-full mx-auto bg-gradient-to-b from-[#1a3a7a]/95 via-[#173066]/95 to-[#122552]/95 border-[3px] border-[#5289e8] rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.65)] flex flex-col pt-7 sm:pt-9 [@media(max-height:520px)]:pt-5 px-2.5 pb-2.5 sm:px-4 sm:pb-4 [@media(max-height:520px)]:pb-2 animate-shop-panel">
        {/* TOP BLUE ANGLED "SHOP" HEADER + TOP-RIGHT RED "X" CLOSE BUTTON */}
        <div className="absolute -top-3.5 [@media(max-height:520px)]:-top-2.5 left-3 sm:left-4 z-10">
          <div className="bg-gradient-to-b from-[#2f8fff] to-[#0d62df] border-2 border-[#82c6ff] rounded-xl px-4 py-1 sm:px-6 sm:py-1.5 [@media(max-height:520px)]:px-3.5 [@media(max-height:520px)]:py-0.5 shadow-[0_5px_0_#073b91] -skew-x-12 flex items-center">
            <div className="skew-x-12 flex items-center gap-2">
              <ShoppingCart className="w-5 h-5 sm:w-6 sm:h-6 [@media(max-height:520px)]:w-4 [@media(max-height:520px)]:h-4 text-white fill-white/15" strokeWidth={2.5} />
              <span className="text-base sm:text-xl [@media(max-height:520px)]:text-sm font-black uppercase tracking-wide text-white drop-shadow">
                SHOP
              </span>
            </div>
          </div>
        </div>

        <button
          onClick={() => {
            soundEngine.playUiClick();
            onClose();
          }}
          className="absolute -top-3 -right-2.5 sm:-right-3 [@media(max-height:520px)]:-top-2 [@media(max-height:520px)]:-right-2 z-10 w-10 h-10 sm:w-11 sm:h-11 [@media(max-height:520px)]:w-8 [@media(max-height:520px)]:h-8 rounded-xl bg-gradient-to-b from-[#fb546b] to-[#dc2626] hover:from-[#ff7085] hover:to-[#ef4444] border-2 border-[#fecdd3] flex items-center justify-center shadow-[0_4px_0_#7f1d1d] active:translate-y-0.5 transition-all cursor-pointer"
          title="Close Shop"
        >
          <X className="w-6 h-6 [@media(max-height:520px)]:w-5 [@media(max-height:520px)]:h-5 text-white" strokeWidth={3.5} />
        </button>

        {/* 3-COLUMN SHOP BODY */}
        <div className="flex-1 min-h-0 flex flex-col sm:flex-row gap-2 sm:gap-3">
          {/* COLUMN 1: LEFT CATEGORIES RAIL */}
          <div className="sm:w-36 lg:w-44 [@media(max-height:520px)]:w-32 shrink-0 flex sm:flex-col gap-1.5 [@media(max-height:520px)]:gap-1 overflow-x-auto sm:overflow-y-auto pb-1 sm:pb-0">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => handleSelectCategory(cat.id)}
                  className={`min-h-[38px] sm:min-h-[44px] [@media(max-height:520px)]:min-h-[30px] [@media(max-height:520px)]:py-1 [@media(max-height:520px)]:px-2.5 px-3 py-1.5 rounded-xl border-2 font-black text-[11px] sm:text-xs lg:text-sm [@media(max-height:520px)]:text-[11px] uppercase tracking-wide flex items-center gap-2 shrink-0 sm:w-full transition-all duration-150 cursor-pointer active:scale-95 ${
                    active
                      ? 'bg-gradient-to-b from-[#fde047] to-[#f59e0b] border-[#fef9c3] text-slate-950 shadow-[0_3px_0_#b45309]'
                      : 'bg-gradient-to-b from-[#2c66c4] to-[#1e4a99] hover:from-[#3879df] hover:to-[#2457b3] border-[#6499f2]/65 text-white shadow-[0_3px_0_#0f2b63]'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 sm:w-5 sm:h-5 [@media(max-height:520px)]:w-3.5 [@media(max-height:520px)]:h-3.5 shrink-0 ${
                      active ? 'text-slate-950' : 'text-white'
                    }`}
                  />
                  <span className="truncate">{cat.label}</span>
                </button>
              );
            })}

            <button
              onClick={() => {
                soundEngine.playUiClick();
                onOpenEvent();
              }}
              className="hidden sm:flex mt-auto min-h-[38px] [@media(max-height:520px)]:min-h-[28px] [@media(max-height:520px)]:py-1 px-3 py-1.5 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 border-2 border-amber-300/75 text-white font-black text-[11px] [@media(max-height:520px)]:text-[10px] uppercase tracking-wider items-center justify-center gap-1.5 shadow-[0_3px_0_#7f1d1d] cursor-pointer active:scale-95 transition-transform shrink-0"
            >
              <Trophy className="w-3.5 h-3.5 text-[#fde047] shrink-0" />
              <span>EARN COINS</span>
            </button>
          </div>

          {/* COLUMN 2: CENTER RARITY FILTERS + ITEM GRID (OR CURRENCY VAULT) */}
          <div className="flex-1 min-w-0 min-h-0 flex flex-col gap-2">
            {category === 'currency' ? (
              <div className="flex-1 min-h-0 overflow-y-auto bg-[#0e2048]/80 border-2 border-white/15 rounded-xl p-3 sm:p-5 flex flex-col justify-between gap-4">
                <div className="space-y-4">
                  {/* COIN BALANCE BANNER */}
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-[#1a3a7a] to-[#0f2554] border-2 border-amber-300/60 rounded-xl p-3.5 sm:p-4">
                    <div className="flex items-center gap-3">
                      <CoinsStackSvg className="w-9 h-9 sm:w-11 sm:h-11 shrink-0" />
                      <div>
                        <div className="text-[10px] sm:text-xs font-black uppercase text-sky-200">
                          SALDO KOIN KAMU
                        </div>
                        <div className="text-2xl sm:text-3xl font-black text-[#fde047] tabular-nums leading-tight">
                          {eventState.coins} COINS
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          soundEngine.playUiClick();
                          setShowHistoryModal(true);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[#1e3a6d]/90 hover:bg-[#2a5194] border border-sky-300/40 text-xs font-black text-sky-200 flex items-center gap-1.5 transition-all shadow cursor-pointer active:scale-95"
                      >
                        <History className="w-3.5 h-3.5 text-[#fde047]" />
                        <span>RIWAYAT TRANSAKSI</span>
                      </button>
                      <span className="hidden sm:inline-block px-3 py-1.5 rounded-lg bg-[#118eea]/20 border border-[#118eea]/60 text-[10px] sm:text-xs font-black text-sky-200 uppercase">
                        {DANA_PAYMENT_CONFIG.providerName}
                      </span>
                    </div>
                  </div>

                  {/* TOP UP PACKAGES */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <div className="text-xs sm:text-sm font-black uppercase text-white flex items-center gap-2">
                        <Wallet className="w-4 h-4 text-[#38bdf8]" />
                        <span>PAKET TOP UP KOIN (DANA · QRIS · KARTU · PAYPAL)</span>
                      </div>
                      <span className="text-[10px] font-mono font-bold text-sky-300 hidden sm:inline">
                        DANA: {DANA_PAYMENT_CONFIG.accountNumber}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      {TOPUP_PACKAGES.map((pkg) => (
                        <div
                          key={pkg.id}
                          className={`rounded-2xl border-2 p-3 flex flex-col justify-between transition-all bg-gradient-to-b from-[#162d5c] to-[#0b1633] ${
                            pkg.popular
                              ? 'border-[#fde047] shadow-[0_0_18px_rgba(250,204,21,0.35)] ring-1 ring-[#fde047]/60'
                              : 'border-white/20 hover:border-[#38bdf8]'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-1 mb-1">
                              {pkg.badge && (
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider ${
                                    pkg.badgeColor || 'bg-sky-500 text-white'
                                  }`}
                                >
                                  {pkg.badge}
                                </span>
                              )}
                            </div>
                            <div className="text-xs sm:text-sm font-black text-white uppercase">
                              {pkg.name}
                            </div>
                            <div className="text-lg sm:text-xl font-black text-[#fde047] tabular-nums mt-0.5">
                              +{(pkg.coins + (pkg.bonusCoins || 0)).toLocaleString('id-ID')} KOIN
                            </div>
                            <div className="text-[10px] text-sky-200/80 leading-snug mt-1">
                              {pkg.description}
                            </div>
                          </div>

                          <div className="mt-3 pt-2 border-t border-white/10 flex flex-col gap-1.5">
                            <div className="text-base font-black text-white tabular-nums">
                              {pkg.priceFormatted}
                            </div>
                            <button
                              onClick={() => {
                                soundEngine.playUiClick();
                                setCheckoutProduct({
                                  id: pkg.id,
                                  name: pkg.name,
                                  type: 'coins',
                                  priceIdr: pkg.priceIdr,
                                  priceUsd: pkg.priceIdr / 15000,
                                  coinsAmount: pkg.coins,
                                  bonusCoins: pkg.bonusCoins,
                                  description: pkg.description,
                                });
                              }}
                              className="w-full py-2 px-2.5 rounded-xl bg-gradient-to-b from-[#118eea] to-[#0a66ab] hover:brightness-110 border border-sky-300 text-white font-black text-xs uppercase flex items-center justify-center gap-1 shadow-[0_3px_0_#064e83] active:translate-y-0.5 transition-all cursor-pointer"
                            >
                              <Wallet className="w-3.5 h-3.5" />
                              <span>BELI SEKARANG</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* FREE COINS MISSIONS */}
                  <div>
                    <div className="text-xs sm:text-sm font-black uppercase text-white mb-2">
                      ATAU KUMPULKAN KOIN GRATIS LEWAT GAMEPLAY
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                      <div className="bg-[#152d63]/90 border border-sky-400/35 rounded-xl p-3">
                        <div className="flex items-center gap-2 text-[#fde047] font-black text-xs uppercase mb-1">
                          <Play className="w-4 h-4 fill-[#fde047]" />
                          <span>Selesaikan Match</span>
                        </div>
                        <p className="text-[11px] text-slate-200 leading-snug">
                          Dapatkan <span className="font-black text-[#fde047]">+35 Koin</span> saat menang atau{' '}
                          <span className="font-black text-white">+15 Koin</span> setiap menyelesaikan pertandingan.
                        </p>
                      </div>

                      <div className="bg-[#152d63]/90 border border-purple-400/40 rounded-xl p-3">
                        <div className="flex items-center gap-2 text-purple-300 font-black text-xs uppercase mb-1">
                          <Crosshair className="w-4 h-4" />
                          <span>Misi Color Clash</span>
                        </div>
                        <p className="text-[11px] text-slate-200 leading-snug">
                          Klaim <span className="font-black text-[#fde047]">+50 s/d +120 Koin</span> per misi eliminasi &amp; headshot di panel Event.
                        </p>
                      </div>

                      <div className="bg-[#152d63]/90 border border-amber-400/45 rounded-xl p-3">
                        <div className="flex items-center gap-2 text-amber-300 font-black text-xs uppercase mb-1">
                          <Trophy className="w-4 h-4" />
                          <span>Milestone Kemenangan</span>
                        </div>
                        <p className="text-[11px] text-slate-200 leading-snug">
                          Raih bonus <span className="font-black text-[#fde047]">+100 &amp; +300 Koin</span> serta skin eksklusif di Milestone Event!
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                  <button
                    onClick={() => {
                      soundEngine.playUiClick();
                      onGoToPlay();
                    }}
                    className="min-h-[44px] py-2.5 px-4 rounded-xl bg-gradient-to-b from-[#fde047] to-[#facc15] hover:from-[#fef08a] hover:to-[#fde047] border-2 border-[#fef9c3] text-slate-950 font-black text-xs sm:text-sm uppercase flex items-center justify-center gap-2 shadow-[0_4px_0_#b45309] active:translate-y-0.5 transition-all cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-slate-950" />
                    <span>PLAY MATCH SEKARANG</span>
                  </button>
                  <button
                    onClick={() => {
                      soundEngine.playUiClick();
                      onOpenEvent();
                    }}
                    className="min-h-[44px] py-2.5 px-4 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 border-2 border-amber-300 text-white font-black text-xs sm:text-sm uppercase flex items-center justify-center gap-2 shadow-[0_4px_0_#7f1d1d] active:translate-y-0.5 transition-all cursor-pointer"
                  >
                    <Gift className="w-4 h-4 text-[#fde047]" />
                    <span>BUKA MISI &amp; HADIAH</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* RARITY FILTER TABS */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 shrink-0">
                  {RARITY_FILTERS.map((rf) => {
                    const active = rarityFilter === rf.id;
                    return (
                      <button
                        key={rf.id}
                        onClick={() => handleSelectRarity(rf.id)}
                        className={`min-h-[32px] sm:min-h-[36px] [@media(max-height:520px)]:min-h-[26px] [@media(max-height:520px)]:py-0.5 [@media(max-height:520px)]:px-2.5 px-3 sm:px-4 rounded-xl border-2 font-black text-[10px] sm:text-xs [@media(max-height:520px)]:text-[10px] uppercase tracking-wider shrink-0 transition-all cursor-pointer active:scale-95 ${
                          active
                            ? 'bg-gradient-to-b from-[#fde047] to-[#f59e0b] border-[#fef9c3] text-slate-950 shadow-[0_3px_0_#b45309]'
                            : 'bg-[#21458c] hover:bg-[#2a56ad] border-[#5285df]/60 text-white'
                        }`}
                      >
                        {rf.label}
                      </button>
                    );
                  })}
                </div>

                {/* ITEMS GRID */}
                <div className="flex-1 min-h-0 overflow-y-auto pr-0.5">
                  {filteredItems.length === 0 ? (
                    <div className="h-full min-h-[160px] bg-[#0e2048]/70 border-2 border-white/15 rounded-xl flex flex-col items-center justify-center p-4 text-center">
                      <div className="text-sm font-black uppercase text-sky-200">
                        Tidak ada item dengan filter ini
                      </div>
                      <button
                        onClick={() => handleSelectRarity('all')}
                        className="mt-2 px-4 py-1.5 rounded-lg bg-[#fde047] text-slate-950 font-black text-xs uppercase cursor-pointer"
                      >
                        Tampilkan Semua
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-2.5">
                      {filteredItems.map((item) => {
                        const owned = isShopItemOwned(eventState, item);
                        const equipped = isShopItemEquipped(eventState, item);
                        const selected = selectedItem.id === item.id;
                        const rStyle = RARITY_STYLE[item.rarity];
                        const thumbUrl = thumbnails[item.id];
                        const isHighTier =
                          item.rarity === 'epic' || item.rarity === 'legendary';

                        return (
                          <button
                            key={item.id}
                            onClick={() => handleSelectItem(item)}
                            className={`group relative aspect-[0.86] rounded-xl overflow-hidden bg-gradient-to-b ${rStyle.cardBg} transition-all duration-150 cursor-pointer flex flex-col justify-between p-1.5 hover:-translate-y-0.5 active:scale-95 ${
                              selected
                                ? `border-[3px] border-[#fde047] ring-2 ring-[#fde047]/65 ${
                                    isHighTier
                                      ? 'shadow-[0_0_24px_rgba(250,204,21,0.75)]'
                                      : 'shadow-[0_0_18px_rgba(250,204,21,0.55)]'
                                  }`
                                : `border-2 ${rStyle.border} ${rStyle.glow} opacity-95 hover:opacity-100`
                            }`}
                          >
                            {/* TOP BADGES: STATUS (LEFT) & RARITY (RIGHT) */}
                            <div className="relative z-10 flex items-start justify-between gap-1 w-full">
                              {equipped ? (
                                <span className="px-1.5 py-0.5 rounded-md bg-[#fde047] border border-amber-900 text-slate-950 font-black text-[9px] uppercase flex items-center gap-0.5 shadow">
                                  <Check className="w-2.5 h-2.5" strokeWidth={3.5} />
                                  <span>OWNED</span>
                                </span>
                              ) : owned ? (
                                <span className="px-1.5 py-0.5 rounded-md bg-emerald-500 border border-white/70 text-white font-black text-[9px] uppercase shadow">
                                  OWNED
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded-md bg-slate-950/75 border border-white/25 text-slate-200 font-black text-[9px] uppercase flex items-center gap-0.5">
                                  <Lock className="w-2.5 h-2.5 text-amber-300" />
                                  <span>LOCKED</span>
                                </span>
                              )}

                              <span
                                className={`px-1.5 py-0.5 rounded-md ${rStyle.badgeBg} ${rStyle.badgeText} font-black text-[8px] sm:text-[9px] uppercase tracking-wider shadow`}
                              >
                                {rStyle.label}
                              </span>
                            </div>

                            {/* CENTER 3D THUMBNAIL IMAGE */}
                            <div className="relative flex-1 w-full flex items-center justify-center my-0.5 overflow-hidden">
                              {selected && (
                                <div
                                  className={`absolute inset-2 rounded-full blur-md pointer-events-none ${
                                    item.rarity === 'legendary'
                                      ? 'bg-amber-300/45'
                                      : item.rarity === 'epic'
                                        ? 'bg-purple-400/45'
                                        : 'bg-sky-300/35'
                                  }`}
                                />
                              )}
                              {thumbUrl ? (
                                <img
                                  src={thumbUrl}
                                  alt={item.name}
                                  className="relative z-10 w-full h-full object-contain drop-shadow-[0_4px_6px_rgba(0,0,0,0.45)] group-hover:scale-105 transition-transform duration-150"
                                  draggable={false}
                                />
                              ) : (
                                <div className="w-12 h-14 rounded-lg bg-white/10" />
                              )}
                            </div>

                            {/* BOTTOM NAME RIBBON */}
                            <div className="relative z-10 w-full bg-[#10244d]/95 border border-white/25 rounded-lg px-1.5 py-1 text-center">
                              <div className="text-[10px] sm:text-[11px] font-black text-white truncate leading-tight">
                                {item.name}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* COLUMN 3: RIGHT 3D ITEM PREVIEW PANEL (Matches Reference 2) */}
          <div
            className={`sm:w-52 md:w-60 lg:w-72 [@media(max-height:520px)]:w-48 shrink-0 rounded-xl border-2 p-2.5 sm:p-3 [@media(max-height:520px)]:p-2 flex flex-col justify-between gap-1.5 [@media(max-height:520px)]:gap-1 relative overflow-hidden ${
              selectedItem.rarity === 'legendary'
                ? 'bg-gradient-to-b from-[#1d4ed8] via-[#2563eb] to-[#172554] border-amber-300 shadow-[0_0_26px_rgba(250,204,21,0.35)]'
                : selectedItem.rarity === 'epic'
                  ? 'bg-gradient-to-b from-[#1d4ed8] via-[#312e81] to-[#172554] border-purple-300 shadow-[0_0_22px_rgba(168,85,247,0.35)]'
                  : 'bg-gradient-to-b from-[#136cf4] via-[#0e51c6] to-[#082f7e] border-[#64a8ff]'
            }`}
          >
            {/* Sunburst radial glow behind 3D model */}
            <div
              className="absolute inset-0 pointer-events-none opacity-45"
              style={{
                background:
                  selectedItem.rarity === 'legendary'
                    ? 'radial-gradient(circle at 50% 44%, rgba(250,204,21,0.55) 0%, rgba(56,189,248,0.18) 45%, transparent 75%)'
                    : selectedItem.rarity === 'epic'
                      ? 'radial-gradient(circle at 50% 44%, rgba(192,132,252,0.5) 0%, rgba(56,189,248,0.15) 45%, transparent 75%)'
                      : 'radial-gradient(circle at 50% 44%, rgba(125,211,252,0.5) 0%, transparent 70%)',
              }}
            />

            {/* TOP GOLDEN TITLE BANNER + RARITY */}
            <div className="relative z-10 flex flex-col items-center gap-1 shrink-0">
              <div className="w-full bg-gradient-to-b from-[#fde047] to-[#eab308] border-2 border-[#fef9c3] rounded-xl px-2.5 py-1 [@media(max-height:520px)]:py-0.5 text-center shadow-[0_3px_0_#a16207]">
                <div className="text-xs sm:text-sm lg:text-base [@media(max-height:520px)]:text-xs font-black text-slate-950 truncate leading-tight">
                  {selectedItem.previewTitle}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className={`px-2 py-0.5 rounded-md ${selectedRarity.badgeBg} ${selectedRarity.badgeText} font-black text-[9px] sm:text-[10px] uppercase tracking-wider shadow`}
                >
                  {selectedRarity.label}
                </span>
                <span className="text-[10px] font-bold text-sky-100/85 flex items-center gap-1">
                  <RotateCw className="w-3 h-3 text-[#fde047]" />
                  <span>360°</span>
                </span>
              </div>
            </div>

            {/* LIVE INTERACTIVE 3D CHARACTER / WEAPON VIEWPORT */}
            <div className="relative z-10 flex-1 min-h-[90px] w-full">
              <ShopPreviewCanvas item={selectedItem} playerColor={playerColor} />
            </div>

            {/* BOTTOM DESCRIPTION, COIN PRICE & ACTION BUTTON */}
            <div className="relative z-10 flex flex-col gap-1 shrink-0">
              <div className="text-center text-[10px] sm:text-xs font-bold italic text-white/95 line-clamp-2 [@media(max-height:520px)]:line-clamp-1 px-1">
                {selectedItem.description}
              </div>

              <div className="w-full bg-[#0b1f4a]/90 border border-white/20 rounded-xl px-3 py-1 [@media(max-height:520px)]:py-0.5 flex items-center justify-center gap-2">
                <CoinsStackSvg className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                <span className="text-xs sm:text-base font-black text-white tabular-nums">
                  {selectedItem.price}
                </span>
              </div>

              <button
                onClick={handlePrimaryAction}
                disabled={selectedEquipped}
                className={`w-full min-h-[40px] py-2 [@media(max-height:520px)]:min-h-[34px] [@media(max-height:520px)]:py-1 px-4 rounded-xl border-2 font-black text-xs sm:text-base [@media(max-height:520px)]:text-xs uppercase tracking-wider transition-all duration-150 ${
                  buttonPulse ? 'scale-95' : 'scale-100'
                } ${
                  selectedEquipped
                    ? 'bg-[#1e3a6d] border-emerald-400/70 text-emerald-300 cursor-default shadow-[0_3px_0_#0f172a]'
                    : selectedOwned
                      ? 'bg-gradient-to-b from-[#fde047] to-[#eab308] hover:from-[#fef08a] hover:to-[#facc15] border-[#fef9c3] text-slate-950 shadow-[0_4px_0_#a16207] active:translate-y-0.5 cursor-pointer'
                      : 'bg-gradient-to-b from-[#4ade80] to-[#16a34a] hover:from-[#86efac] hover:to-[#22c55e] border-[#dcfce7] text-slate-950 shadow-[0_4px_0_#14532d] active:translate-y-0.5 cursor-pointer'
                }`}
              >
                {selectedEquipped
                  ? 'EQUIPPED ✓'
                  : selectedOwned
                    ? 'EQUIP'
                    : 'BUY (COINS)'}
              </button>

              {!selectedOwned && SERVER_PRODUCTS[selectedItem.id] && (
                <button
                  onClick={() => {
                    soundEngine.playUiClick();
                    const p = SERVER_PRODUCTS[selectedItem.id];
                    setCheckoutProduct({
                      id: p.id,
                      name: p.name,
                      type: p.type,
                      priceIdr: p.priceIdr,
                      priceUsd: p.priceUsd,
                      description: selectedItem.description,
                    });
                  }}
                  className="w-full py-1.5 px-3 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 border border-amber-200 text-slate-950 font-black text-[11px] sm:text-xs uppercase tracking-wider shadow active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-1"
                >
                  <Zap className="w-3.5 h-3.5 fill-slate-950 text-slate-950" />
                  <span>BELI RESMI (Rp {SERVER_PRODUCTS[selectedItem.id].priceIdr.toLocaleString('id-ID')})</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* PAYMENT CHECKOUT MODAL */}
      {checkoutProduct && (
        <PaymentCheckoutModal
          product={checkoutProduct}
          eventState={eventState}
          onSuccess={(updated) => {
            onUpdateEventState(updated);
            setToast({
              type: 'success',
              message: 'PEMBAYARAN RESMI DIVERIFIKASI!',
            });
            setCheckoutProduct(null);
          }}
          onClose={() => setCheckoutProduct(null)}
        />
      )}

      {/* TRANSACTION HISTORY MODAL */}
      {showHistoryModal && (
        <TransactionHistoryModal
          eventState={eventState}
          onUpdateEventState={onUpdateEventState}
          onClose={() => setShowHistoryModal(false)}
        />
      )}
    </div>
  );
};
