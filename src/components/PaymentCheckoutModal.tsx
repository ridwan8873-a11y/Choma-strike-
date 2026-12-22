import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../audio/SoundEngine';
import { addCoinsToAccount, EventState, saveEventState } from '../game/eventSystem';
import { ShopItemDef, TopUpPackage } from '../game/shopSystem';
import {
  CreateOrderResponse,
  PaymentMethod,
  PaymentOrder,
  PaymentStatus,
} from '../server/types';
import {
  createPaymentOrder,
  fetchOrderStatus,
  fetchPaymentConfig,
  getOrCreatePlayerId,
  PaymentPublicConfig,
  simulateSandboxPayment,
  simulateDanaSandboxPayment,
} from '../services/paymentClient';
import { CoinsStackSvg } from './ColorClashBannerCanvas';

interface PaymentCheckoutModalProps {
  product: {
    id: string;
    name: string;
    type: 'coins' | 'skin' | 'weapon' | 'bundle';
    priceIdr: number;
    priceUsd: number;
    coinsAmount?: number;
    bonusCoins?: number;
    description: string;
    imageThumbnail?: string;
  };
  eventState: EventState;
  onSuccess: (updatedState: EventState, order: PaymentOrder) => void;
  onClose: () => void;
}

export const PaymentCheckoutModal: React.FC<PaymentCheckoutModalProps> = ({
  product,
  eventState,
  onSuccess,
  onClose,
}) => {
  const [config, setConfig] = useState<PaymentPublicConfig | null>(null);
  const [method, setMethod] = useState<PaymentMethod>('dana');
  const [step, setStep] = useState<
    'select' | 'creating' | 'awaiting' | 'verifying' | 'completed' | 'failed'
  >('select');
  const [currentOrder, setCurrentOrder] = useState<CreateOrderResponse | null>(null);
  const [verifiedOrder, setVerifiedOrder] = useState<PaymentOrder | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedNumber, setCopiedNumber] = useState(false);
  const [simulatorLoading, setSimulatorLoading] = useState(false);
  const [pollCount, setPollCount] = useState(0);

  const playerId = getOrCreatePlayerId();

  // Load backend public payment config
  useEffect(() => {
    fetchPaymentConfig().then((cfg) => {
      setConfig(cfg);
    });
  }, []);

  // Poll order status when in 'awaiting' state
  useEffect(() => {
    if (step !== 'awaiting' || !currentOrder?.orderId) return;

    const timer = setInterval(async () => {
      try {
        const order = await fetchOrderStatus(currentOrder.orderId!);
        if (!order) return;

        setPollCount((prev) => prev + 1);

        if (order.status === 'completed') {
          clearInterval(timer);
          setVerifiedOrder(order);
          setStep('completed');
          soundEngine.playShopBuy();

          // Apply verified rewards to local EventState
          let nextState = { ...eventState };
          if (order.rewardPayload.coins) {
            nextState = addCoinsToAccount(order.rewardPayload.coins);
          }
          if (order.rewardPayload.itemId) {
            const id = order.rewardPayload.itemId;
            if (!nextState.ownedShopItems.includes(id)) {
              nextState.ownedShopItems = [...nextState.ownedShopItems, id];
            }
            if (id === 'wep_prism_pulse4') nextState.unlockedPrismSkin = true;
            if (id === 'wep_awp_sovereign') nextState.unlockedLegendaryAwp = true;
            if (id === 'wep_rifle_inferno') nextState.unlockedLegendaryRifle = true;
            if (id === 'wep_pistol_venom') nextState.unlockedLegendaryPistol = true;
            if (id === 'wep_shotgun_frost') nextState.unlockedLegendaryShotgun = true;
            if (id === 'wep_rocket_singularity') nextState.unlockedLegendaryRocket = true;
            if (id === 'skin_king') nextState.unlockedColorKing = true;
            saveEventState(nextState);
          }

          onSuccess(nextState, order);
        } else if (order.status === 'failed' || order.status === 'cancelled') {
          clearInterval(timer);
          setErrorMessage(`Payment was ${order.status}.`);
          setStep('failed');
          soundEngine.playShopError();
        }
      } catch {
        // Polling retry
      }
    }, 2000);

    return () => clearInterval(timer);
  }, [step, currentOrder, eventState, onSuccess]);

  const handleStartOrder = async () => {
    soundEngine.playUiClick();
    setStep('creating');
    setErrorMessage(null);

    try {
      const order = await createPaymentOrder(product.id, method);
      setCurrentOrder(order);
      setStep('awaiting');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to create payment order';
      setErrorMessage(msg);
      setStep('select');
      soundEngine.playShopError();
    }
  };

  const handleSimulate = async (action: 'pay' | 'fail' | 'cancel') => {
    if (!currentOrder?.orderId) return;
    soundEngine.playUiClick();
    setSimulatorLoading(true);

    try {
      let result: { ok: boolean; error?: string };
      if (method === 'dana') {
        result = await simulateDanaSandboxPayment(currentOrder.orderId, action);
      } else {
        result = await simulateSandboxPayment(currentOrder.orderId, action);
      }
      setSimulatorLoading(false);

      if (action === 'pay') {
        setStep('verifying');
      } else {
        setErrorMessage(result.error || `Payment ${action}ed in simulator.`);
        setStep('failed');
      }
    } catch (err: unknown) {
      setSimulatorLoading(false);
      const msg = err instanceof Error ? err.message : 'Simulation failed';
      setErrorMessage(msg);
    }
  };

  const handleCopyDana = () => {
    soundEngine.playUiClick();
    const num = config?.danaConfig?.accountNumber || '083822338448';
    if (navigator.clipboard) {
      navigator.clipboard.writeText(num).catch(() => {});
    }
    setCopiedNumber(true);
    setTimeout(() => setCopiedNumber(false), 2000);
  };

  const isIndo = method === 'dana' || method === 'qris';
  const displayPrice = isIndo
    ? `Rp ${product.priceIdr.toLocaleString('id-ID')}`
    : `$${product.priceUsd.toFixed(2)}`;

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 safe-screen-pad animate-fadeIn select-none">
      <div className="bg-[#0b1b3d] border-2 border-[#1d4ed8] rounded-3xl max-w-lg w-full max-h-[96dvh] overflow-y-auto shadow-[0_0_45px_rgba(29,78,216,0.5)] flex flex-col justify-between text-white">
        {/* HEADER */}
        <div className="bg-gradient-to-r from-[#1e40af] via-[#1d4ed8] to-[#0284c7] p-3.5 sm:p-4 rounded-t-[22px] flex items-center justify-between shadow-md">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-white/15 border border-white/30 flex items-center justify-center shrink-0 shadow-inner">
              <ShieldCheck className="w-6 h-6 text-[#fde047]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-sky-200">
                  SECURE CHECKOUT
                </span>
                <span
                  className={`text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider ${
                    config?.isLive
                      ? 'bg-emerald-500 text-white'
                      : 'bg-amber-400 text-slate-950 ring-1 ring-amber-300'
                  }`}
                >
                  {config?.isLive ? 'LIVE PRODUCTION' : 'SANDBOX TEST MODE'}
                </span>
              </div>
              <h3 className="text-base sm:text-lg font-black tracking-tight leading-tight">
                CHROMA STRIKE 3D STORE
              </h3>
            </div>
          </div>

          <button
            onClick={() => {
              soundEngine.playUiClick();
              onClose();
            }}
            className="w-9 h-9 rounded-xl bg-black/30 hover:bg-black/50 text-white flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* CONTENT */}
        <div className="p-4 sm:p-5 space-y-4 text-xs">
          {/* PRODUCT SUMMARY CARD */}
          <div className="bg-gradient-to-r from-[#132852] to-[#0d1e3d] border border-sky-400/30 rounded-2xl p-3 sm:p-4 flex items-center justify-between gap-3 shadow-lg">
            <div className="flex items-center gap-3">
              {product.type === 'coins' ? (
                <CoinsStackSvg className="w-11 h-11 shrink-0" />
              ) : (
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center font-black text-slate-950 text-sm shadow">
                  ★
                </div>
              )}
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-sky-400">
                  {product.type === 'coins' ? 'TOP-UP COINS' : 'IN-GAME ITEM'}
                </span>
                <div className="text-sm sm:text-base font-black text-white leading-tight">
                  {product.name}
                </div>
                {product.coinsAmount && (
                  <div className="text-xs font-black text-[#fde047]">
                    +{product.coinsAmount.toLocaleString()} Koin
                    {product.bonusCoins ? ` (Bonus +${product.bonusCoins})` : ''}
                  </div>
                )}
              </div>
            </div>

            <div className="text-right shrink-0">
              <span className="text-[10px] font-bold text-slate-400 uppercase block">Total</span>
              <span className="text-base sm:text-xl font-black text-emerald-400 tabular-nums">
                {displayPrice}
              </span>
            </div>
          </div>

          {/* STEP 1: METHOD SELECTION */}
          {step === 'select' && (
            <div className="space-y-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                Pilih Metode Pembayaran
              </div>

              {/* INDONESIAN METHODS */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-black text-sky-300 flex items-center gap-1.5">
                  <span>🇮🇩 INDONESIA (IDR)</span>
                  <span className="text-[9px] bg-sky-950 text-sky-300 border border-sky-600/40 px-1.5 py-0.2 rounded font-bold">
                    Instan
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {/* DANA */}
                  <button
                    onClick={() => {
                      soundEngine.playUiClick();
                      setMethod('dana');
                    }}
                    className={`p-3 rounded-2xl border-2 flex items-center gap-2.5 text-left transition-all cursor-pointer ${
                      method === 'dana'
                        ? 'bg-[#118eea]/25 border-[#118eea] shadow-[0_0_14px_rgba(17,142,234,0.35)]'
                        : 'bg-[#0f224a] border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-xl bg-[#118eea] flex items-center justify-center shrink-0 text-white font-black text-xs shadow">
                      D
                    </div>
                    <div>
                      <div className="font-black text-xs text-white">DANA</div>
                      <div className="text-[10px] text-slate-400">Dompet Digital</div>
                    </div>
                  </button>

                  {/* QRIS */}
                  <button
                    onClick={() => {
                      soundEngine.playUiClick();
                      setMethod('qris');
                    }}
                    className={`p-3 rounded-2xl border-2 flex items-center gap-2.5 text-left transition-all cursor-pointer ${
                      method === 'qris'
                        ? 'bg-[#0ea5e9]/25 border-[#0ea5e9] shadow-[0_0_14px_rgba(14,165,233,0.35)]'
                        : 'bg-[#0f224a] border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-red-500 to-rose-700 flex items-center justify-center shrink-0 text-white shadow">
                      <QrCode className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-black text-xs text-white">QRIS</div>
                      <div className="text-[10px] text-slate-400">BCA, Mandiri, BRI, dll</div>
                    </div>
                  </button>
                </div>
              </div>

              {/* INTERNATIONAL METHODS */}
              <div className="space-y-1.5 pt-1">
                <div className="text-[10px] font-black text-amber-300 flex items-center gap-1.5">
                  <span>🌐 INTERNATIONAL (USD)</span>
                  <span className="text-[9px] bg-amber-950 text-amber-300 border border-amber-600/40 px-1.5 py-0.2 rounded font-bold">
                    Global
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {/* VISA / MASTERCARD */}
                  <button
                    onClick={() => {
                      soundEngine.playUiClick();
                      setMethod('card');
                    }}
                    className={`p-3 rounded-2xl border-2 flex items-center gap-2.5 text-left transition-all cursor-pointer ${
                      method === 'card'
                        ? 'bg-[#6366f1]/25 border-[#6366f1] shadow-[0_0_14px_rgba(99,102,241,0.35)]'
                        : 'bg-[#0f224a] border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shrink-0 text-white shadow">
                      <CreditCard className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-black text-xs text-white">Card</div>
                      <div className="text-[10px] text-slate-400">Visa / Mastercard</div>
                    </div>
                  </button>

                  {/* PAYPAL */}
                  <button
                    onClick={() => {
                      soundEngine.playUiClick();
                      setMethod('paypal');
                    }}
                    className={`p-3 rounded-2xl border-2 flex items-center gap-2.5 text-left transition-all cursor-pointer ${
                      method === 'paypal'
                        ? 'bg-[#0284c7]/25 border-[#0284c7] shadow-[0_0_14px_rgba(2,132,199,0.35)]'
                        : 'bg-[#0f224a] border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-xl bg-[#003087] flex items-center justify-center shrink-0 text-white font-black text-xs shadow">
                      PP
                    </div>
                    <div>
                      <div className="font-black text-xs text-white">PayPal</div>
                      <div className="text-[10px] text-slate-400">Worldwide</div>
                    </div>
                  </button>
                </div>
              </div>

              {/* SECURITY ASSURANCE */}
              <div className="bg-[#08152e] rounded-xl p-2.5 border border-white/10 flex items-center gap-2 text-[10px] text-slate-400">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  Order diverifikasi langsung di server backend melalui webhook terenkripsi.
                  Tidak ada kunci rahasia yang disimpan di aplikasi HP.
                </span>
              </div>

              {errorMessage && (
                <div className="p-2.5 rounded-xl bg-red-500/20 border border-red-500/40 text-red-200 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* BUY BUTTON */}
              <button
                onClick={handleStartOrder}
                className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-[#22c55e] via-[#16a34a] to-[#15803d] hover:from-[#4ade80] hover:to-[#16a34a] border-2 border-[#86efac] font-black text-slate-950 text-sm sm:text-base uppercase tracking-wider shadow-[0_4px_16px_rgba(34,197,94,0.4)] active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-2"
              >
                <span>PROCEED TO PAYMENT · {displayPrice}</span>
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          )}

          {/* STEP 2: CREATING ORDER */}
          {step === 'creating' && (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-center">
              <RefreshCw className="w-8 h-8 text-sky-400 animate-spin" />
              <div className="font-black text-sm text-white">MEMBUAT ORDER PEMBAYARAN RESMI...</div>
              <div className="text-xs text-slate-400">
                Menghubungkan ke gateway pembayaran dan membuat ID pesanan unik.
              </div>
            </div>
          )}

          {/* STEP 3: AWAITING PAYMENT (Interactive with Sandbox Simulator) */}
          {step === 'awaiting' && currentOrder && (
            <div className="space-y-3.5">
              {/* ORDER DETAILS BANNER */}
              <div className="bg-[#08152e] border border-sky-400/40 rounded-2xl p-3 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400 font-bold">ORDER ID:</span>
                  <span className="font-mono font-black text-[#38bdf8] bg-sky-950/60 px-2 py-0.5 rounded border border-sky-800">
                    {currentOrder.orderId}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400 font-bold">JUMLAH TAGIHAN:</span>
                  <span className="font-black text-base text-[#fde047] tabular-nums">
                    {currentOrder.currency === 'IDR'
                      ? `Rp ${currentOrder.amount?.toLocaleString('id-ID')}`
                      : `$${currentOrder.amount?.toFixed(2)}`}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400 font-bold">STATUS VERIFIKASI:</span>
                  <span className="flex items-center gap-1.5 text-amber-300 font-black">
                    <Clock className="w-3.5 h-3.5 animate-pulse" />
                    <span>MENUNGGU PEMBAYARAN...</span>
                  </span>
                </div>
              </div>

              {/* DANA SPECIFIC UI */}
              {method === 'dana' && (
                <div className="bg-gradient-to-r from-[#0d346c] to-[#0b244d] border-2 border-[#118eea]/60 rounded-2xl p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider text-sky-200">
                      NOMOR REKENING DANA RESMI
                    </span>
                    <span className="text-[10px] bg-[#118eea] text-white px-2 py-0.5 rounded-full font-black">
                      TERVERIFIKASI
                    </span>
                  </div>

                  <div className="bg-[#051126] border border-[#118eea]/40 rounded-xl p-2.5 flex items-center justify-between">
                    <div>
                      <div className="text-xs text-slate-400">Nomor Akun DANA:</div>
                      <div className="text-base sm:text-lg font-mono font-black text-white tracking-wider">
                        083822338448
                      </div>
                    </div>
                    <button
                      onClick={handleCopyDana}
                      className="px-3 py-1.5 bg-[#118eea] hover:bg-[#0ea5e9] text-white rounded-lg font-black text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {copiedNumber ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedNumber ? 'TERSALIN' : 'SALIN'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* QRIS SPECIFIC UI */}
              {method === 'qris' && (
                <div className="bg-[#071329] border-2 border-red-500/40 rounded-2xl p-3.5 flex flex-col items-center gap-2 text-center">
                  <div className="text-xs font-black text-white">SCAN QRIS UNTUK MEMBAYAR</div>
                  <div className="w-36 h-36 bg-white rounded-xl p-2 flex items-center justify-center shadow-lg">
                    {/* High-contrast QR representation */}
                    <div className="w-full h-full bg-slate-950 flex flex-col items-center justify-center text-white p-2 text-center rounded-lg">
                      <QrCode className="w-16 h-16 text-[#38bdf8]" />
                      <span className="text-[9px] font-mono font-bold mt-1 text-slate-300 truncate max-w-full">
                        {currentOrder.orderId}
                      </span>
                    </div>
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Bisa di-scan menggunakan BCA, Mandiri Livin, BRImo, BNI, GoPay, OVO, ShopeePay
                  </div>
                </div>
              )}

              {/* SANDBOX SIMULATOR CONTROLS (Active in sandbox) */}
              {currentOrder.environment === 'sandbox' && (
                <div className="bg-[#050f24] border-2 border-amber-400/50 rounded-2xl p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider text-amber-300 flex items-center gap-1">
                      <Zap className="w-3.5 h-3.5" />
                      <span>DEVELOPER SANDBOX CONTROLS</span>
                    </span>
                    <span className="text-[9px] text-slate-400">Test Gateway</span>
                  </div>
                  <div className="text-[10px] text-slate-300">
                    Mode Sandbox aktif. Anda dapat mensimulasikan respons resmi gateway pembayaran:
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      onClick={() => handleSimulate('pay')}
                      disabled={simulatorLoading}
                      className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-400 hover:to-green-500 text-white font-black text-xs uppercase tracking-wider shadow cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>SIMULATE SUCCESS</span>
                    </button>

                    <button
                      onClick={() => handleSimulate('fail')}
                      disabled={simulatorLoading}
                      className="py-2.5 px-3 rounded-xl bg-red-600/80 hover:bg-red-600 text-white font-black text-xs uppercase tracking-wider shadow cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <X className="w-4 h-4" />
                      <span>SIMULATE FAIL</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-1 text-[11px] text-slate-400">
                <span className="flex items-center gap-1">
                  <RefreshCw className="w-3 h-3 animate-spin text-sky-400" />
                  <span>Mengecek status pembayaran...</span>
                </span>
                <button
                  onClick={() => {
                    soundEngine.playUiClick();
                    setStep('select');
                  }}
                  className="text-red-400 hover:text-red-300 font-bold underline cursor-pointer"
                >
                  Batal
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: VERIFYING BACKEND SETTLEMENT */}
          {step === 'verifying' && (
            <div className="py-10 flex flex-col items-center justify-center gap-3 text-center">
              <RefreshCw className="w-8 h-8 text-emerald-400 animate-spin" />
              <div className="font-black text-base text-white">MEMVERIFIKASI TANDA TANGAN WEBHOOK...</div>
              <div className="text-xs text-slate-400">
                Backend sedang memvalidasi hash kriptografi dan mencatat pengiriman item...
              </div>
            </div>
          )}

          {/* STEP 5: COMPLETED */}
          {step === 'completed' && verifiedOrder && (
            <div className="py-4 space-y-3.5 text-center animate-fadeIn">
              <div className="w-14 h-14 rounded-full bg-emerald-500/20 border-2 border-emerald-400 text-emerald-400 flex items-center justify-center mx-auto shadow-[0_0_25px_rgba(16,185,129,0.5)]">
                <Check className="w-8 h-8" strokeWidth={3} />
              </div>

              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400">
                  PEMBAYARAN DIVERIFIKASI
                </span>
                <h4 className="text-lg sm:text-xl font-black text-white">TRANSAKSI BERHASIL!</h4>
                <p className="text-xs text-slate-300 mt-1">
                  Item / Koin telah resmi dikirimkan dan tersimpan di akun Anda.
                </p>
              </div>

              {/* RECEIPT BOX */}
              <div className="bg-[#071329] border border-emerald-500/40 rounded-2xl p-3 text-left space-y-1.5 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-400">Order ID:</span>
                  <span className="font-mono font-bold text-white">{verifiedOrder.orderId}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Item:</span>
                  <span className="font-bold text-[#fde047]">{verifiedOrder.productName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Total Dibayar:</span>
                  <span className="font-bold text-emerald-400">
                    {verifiedOrder.currency === 'IDR'
                      ? `Rp ${verifiedOrder.amount.toLocaleString('id-ID')}`
                      : `$${verifiedOrder.amount.toFixed(2)}`}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Metode:</span>
                  <span className="font-bold uppercase text-white">{verifiedOrder.paymentMethod}</span>
                </div>
              </div>

              <button
                onClick={() => {
                  soundEngine.playUiClick();
                  onClose();
                }}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-400 hover:to-green-500 font-black text-white text-sm uppercase tracking-wider shadow cursor-pointer"
              >
                KEMBALI KE GAME
              </button>
            </div>
          )}

          {/* STEP 6: FAILED */}
          {step === 'failed' && (
            <div className="py-6 space-y-3.5 text-center">
              <div className="w-12 h-12 rounded-full bg-red-500/20 border-2 border-red-400 text-red-400 flex items-center justify-center mx-auto shadow">
                <X className="w-6 h-6" strokeWidth={3} />
              </div>
              <h4 className="text-base sm:text-lg font-black text-white">PEMBAYARAN BELUM BERHASIL</h4>
              <p className="text-xs text-red-200">{errorMessage || 'Transaksi dibatalkan atau ditolak.'}</p>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    soundEngine.playUiClick();
                    setStep('select');
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 font-black text-white text-xs uppercase cursor-pointer"
                >
                  COBA LAGI
                </button>
                <button
                  onClick={() => {
                    soundEngine.playUiClick();
                    onClose();
                  }}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 font-black text-slate-300 text-xs uppercase cursor-pointer"
                >
                  TUTUP
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
