import React, { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../audio/SoundEngine';
import { DANA_PAYMENT_CONFIG, TopUpPackage } from '../game/shopSystem';
import { CoinsStackSvg } from './ColorClashBannerCanvas';

interface DanaPaymentModalProps {
  pkg: TopUpPackage;
  onConfirm: (pkg: TopUpPackage) => void;
  onClose: () => void;
}

export const DanaPaymentModal: React.FC<DanaPaymentModalProps> = ({
  pkg,
  onConfirm,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);
  const [senderPhone, setSenderPhone] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  const totalCoins = pkg.coins + (pkg.bonusCoins || 0);

  const handleCopyNumber = () => {
    soundEngine.playUiClick();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(DANA_PAYMENT_CONFIG.accountNumber).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  const handleClaimCoins = () => {
    soundEngine.playUiClick();
    setIsProcessing(true);
    window.setTimeout(() => {
      setIsProcessing(false);
      onConfirm(pkg);
    }, 450);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 safe-screen-pad animate-fadeIn select-none">
      <div className="bg-[#0b1b3d] border-2 border-[#118eea] rounded-3xl max-w-md w-full max-h-[94dvh] overflow-y-auto shadow-[0_0_40px_rgba(17,142,234,0.45)] flex flex-col justify-between">
        {/* HEADER */}
        <div className="bg-gradient-to-r from-[#118eea] to-[#0a66ab] p-4 rounded-t-[22px] flex items-center justify-between text-white shadow-md">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center shrink-0">
              <Wallet className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider text-sky-100">
                PEMBAYARAN RESMI
              </div>
              <h3 className="text-lg font-black tracking-tight leading-tight flex items-center gap-1.5">
                <span>DANA TOP-UP</span>
                <span className="text-xs bg-white text-[#118eea] px-2 py-0.5 rounded-full font-black">
                  INSTANT
                </span>
              </h3>
            </div>
          </div>

          <button
            onClick={() => {
              soundEngine.playUiClick();
              onClose();
            }}
            className="w-9 h-9 rounded-xl bg-black/25 hover:bg-black/40 text-white flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* BODY */}
        <div className="p-4 sm:p-5 space-y-3.5 text-xs">
          {/* PACKAGE SUMMARY CARD */}
          <div className="bg-gradient-to-r from-[#162d5c] to-[#112446] border-2 border-[#38bdf8]/40 rounded-2xl p-3.5 flex items-center justify-between gap-3 shadow-lg">
            <div className="flex items-center gap-3">
              <CoinsStackSvg className="w-11 h-11 shrink-0" />
              <div>
                <span className="text-[10px] font-black uppercase text-[#38bdf8]">
                  {pkg.name}
                </span>
                <div className="text-base sm:text-lg font-black text-[#fde047] tabular-nums">
                  +{totalCoins.toLocaleString('id-ID')} KOIN
                </div>
                {pkg.bonusCoins && (
                  <span className="text-[10px] font-bold text-emerald-400">
                    Termasuk Bonus +{pkg.bonusCoins} Koin!
                  </span>
                )}
              </div>
            </div>

            <div className="text-right">
              <div className="text-[10px] font-black uppercase text-slate-300">Total Bayar</div>
              <div className="text-lg sm:text-xl font-black text-white tabular-nums">
                {pkg.priceFormatted}
              </div>
            </div>
          </div>

          {/* DANA DESTINATION ACCOUNT BOX */}
          <div className="bg-[#071329] border-2 border-[#118eea]/60 rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between text-slate-300">
              <span className="font-bold text-[11px] uppercase tracking-wider text-sky-200">
                Nomor Akun DANA Tujuan
              </span>
              <span className="px-2 py-0.5 rounded bg-[#118eea]/20 text-[#38bdf8] font-black text-[10px]">
                {DANA_PAYMENT_CONFIG.providerName}
              </span>
            </div>

            <div className="bg-black/40 border border-white/15 rounded-xl p-3 flex items-center justify-between gap-3">
              <div>
                <div className="text-xl sm:text-2xl font-black text-white font-mono tracking-wider">
                  {DANA_PAYMENT_CONFIG.accountNumber}
                </div>
                <div className="text-[11px] text-sky-300 font-bold mt-0.5">
                  a.n. {DANA_PAYMENT_CONFIG.accountName}
                </div>
              </div>

              <button
                onClick={handleCopyNumber}
                className={`px-3 py-2 rounded-xl font-black text-xs uppercase flex items-center gap-1.5 transition-all cursor-pointer ${
                  copied
                    ? 'bg-emerald-500 text-white shadow-[0_0_12px_rgba(16,185,129,0.5)]'
                    : 'bg-[#118eea] hover:bg-[#169cf8] text-white shadow-[0_3px_0_#0a66ab] active:translate-y-0.5'
                }`}
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4" strokeWidth={3} />
                    <span>TERSALIN!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>SALIN</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* 4-STEP TRANSFER INSTRUCTIONS */}
          <div className="bg-[#112446]/80 border border-white/15 rounded-2xl p-3.5 space-y-2">
            <div className="text-[11px] font-black uppercase text-[#fde047] flex items-center gap-1.5">
              <Smartphone className="w-3.5 h-3.5" />
              <span>CARA PEMBAYARAN VIA DANA</span>
            </div>

            <ol className="list-decimal list-inside space-y-1 text-[11px] text-slate-200 leading-snug">
              <li>
                Buka aplikasi <span className="font-black text-[#38bdf8]">DANA</span> di HP kamu.
              </li>
              <li>
                Pilih menu <span className="font-bold text-white">Kirim / Kirim Uang</span> ke nomor{' '}
                <span className="font-mono font-bold text-yellow-300">
                  {DANA_PAYMENT_CONFIG.accountNumber}
                </span>.
              </li>
              <li>
                Kirim nominal tepat <span className="font-black text-white">{pkg.priceFormatted}</span>.
              </li>
              <li>
                Setelah transfer berhasil di aplikasi DANA, tekan tombol klaim koin di bawah!
              </li>
            </ol>
          </div>

          {/* OPTIONAL SENDER IDENTIFIER */}
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase text-sky-200">
              Nomor HP Pengirim / Catatan Transfer (Opsional):
            </label>
            <input
              type="text"
              placeholder="Contoh: 0812xxxxxx / Nama Akun"
              value={senderPhone}
              onChange={(e) => setSenderPhone(e.target.value)}
              className="w-full bg-[#071329] border border-white/20 rounded-xl px-3 py-2 text-xs font-mono text-white placeholder-slate-400 focus:outline-none focus:border-[#38bdf8]"
            />
          </div>
        </div>

        {/* FOOTER ACTIONS */}
        <div className="p-4 bg-[#071329] border-t border-white/15 rounded-b-[22px] flex items-center justify-between gap-3">
          <button
            onClick={() => {
              soundEngine.playUiClick();
              onClose();
            }}
            className="py-2.5 px-4 rounded-xl bg-[#162d5c] hover:bg-[#1f3e7d] border border-white/20 text-white font-black text-xs uppercase cursor-pointer"
          >
            BATAL
          </button>

          <button
            onClick={handleClaimCoins}
            disabled={isProcessing}
            className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-b from-[#fde047] to-[#facc15] hover:from-[#fef08a] hover:to-[#fde047] border-2 border-[#fef9c3] text-slate-950 font-black text-xs sm:text-sm uppercase flex items-center justify-center gap-2 shadow-[0_4px_0_#b45309] active:translate-y-0.5 transition-all cursor-pointer disabled:opacity-75"
          >
            {isProcessing ? (
              <span className="animate-pulse">MEMPROSES KOIN...</span>
            ) : (
              <>
                <Zap className="w-4 h-4 fill-slate-950" />
                <span>SAYA SUDAH TRANSFER (KLAIM KOIN)</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
