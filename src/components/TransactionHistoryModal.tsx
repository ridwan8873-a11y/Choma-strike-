import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  History,
  RotateCcw,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { soundEngine } from '../audio/SoundEngine';
import { addCoinsToAccount, EventState, saveEventState } from '../game/eventSystem';
import { PaymentOrder } from '../server/types';
import {
  fetchTransactionHistory,
  restorePurchases,
} from '../services/paymentClient';

interface TransactionHistoryModalProps {
  eventState: EventState;
  onUpdateEventState: (next: EventState) => void;
  onClose: () => void;
}

export const TransactionHistoryModal: React.FC<TransactionHistoryModalProps> = ({
  eventState,
  onUpdateEventState,
  onClose,
}) => {
  const [orders, setOrders] = useState<PaymentOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [restoring, setRestoring] = useState(false);
  const [restoreMessage, setRestoreMessage] = useState<string | null>(null);

  useEffect(() => {
    fetchTransactionHistory()
      .then((data) => {
        setOrders(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const handleRestore = async () => {
    soundEngine.playUiClick();
    setRestoring(true);
    setRestoreMessage(null);

    const res = await restorePurchases();
    setRestoring(false);

    if (res.ok) {
      soundEngine.playShopBuy();
      let nextState = { ...eventState };

      // Re-apply unlocked items
      for (const itemId of res.unlockedItems) {
        if (!nextState.ownedShopItems.includes(itemId)) {
          nextState.ownedShopItems = [...nextState.ownedShopItems, itemId];
        }
        if (itemId === 'wep_prism_pulse4') nextState.unlockedPrismSkin = true;
        if (itemId === 'wep_awp_sovereign') nextState.unlockedLegendaryAwp = true;
        if (itemId === 'wep_rifle_inferno') nextState.unlockedLegendaryRifle = true;
        if (itemId === 'wep_pistol_venom') nextState.unlockedLegendaryPistol = true;
        if (itemId === 'wep_shotgun_frost') nextState.unlockedLegendaryShotgun = true;
        if (itemId === 'wep_rocket_singularity') nextState.unlockedLegendaryRocket = true;
        if (itemId === 'skin_king') nextState.unlockedColorKing = true;
      }

      saveEventState(nextState);
      onUpdateEventState(nextState);
      setRestoreMessage(
        `Berhasil memulihkan ${res.unlockedItems.length} item permanen dari server!`
      );
    } else {
      setRestoreMessage(res.error || 'Gagal memulihkan pembelian.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 safe-screen-pad animate-fadeIn select-none">
      <div className="bg-[#0b1b3d] border-2 border-[#1d4ed8] rounded-3xl max-w-xl w-full max-h-[90dvh] flex flex-col justify-between text-white shadow-[0_0_40px_rgba(29,78,216,0.5)]">
        {/* HEADER */}
        <div className="bg-gradient-to-r from-[#1e40af] to-[#0284c7] p-4 rounded-t-[22px] flex items-center justify-between shadow">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center shrink-0">
              <History className="w-6 h-6 text-[#fde047]" />
            </div>
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider text-sky-200">
                AUDIT & TRANSAKSI
              </div>
              <h3 className="text-base sm:text-lg font-black tracking-tight">
                RIWAYAT PEMBELIAN RESMI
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
        <div className="p-4 sm:p-5 flex-1 overflow-y-auto space-y-3.5 text-xs">
          {/* RESTORE PURCHASES ACTION BANNER */}
          <div className="bg-[#08152e] border border-sky-500/30 rounded-2xl p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-6 h-6 text-emerald-400 shrink-0" />
              <div>
                <div className="font-black text-white text-xs">PULIHKAN PEMBELIAN (RESTORE)</div>
                <div className="text-[10px] text-slate-300">
                  Sinkronisasi ulang item permanen dari server jika cache perangkat terhapus.
                </div>
              </div>
            </div>

            <button
              onClick={handleRestore}
              disabled={restoring}
              className="py-2 px-3.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-black text-xs uppercase tracking-wider shadow cursor-pointer flex items-center gap-1.5 shrink-0"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${restoring ? 'animate-spin' : ''}`} />
              <span>{restoring ? 'MEMULIHKAN...' : 'RESTORE'}</span>
            </button>
          </div>

          {restoreMessage && (
            <div className="p-2.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 text-xs">
              {restoreMessage}
            </div>
          )}

          {/* TRANSACTIONS LIST */}
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Daftar Pesanan ({orders.length})
            </div>

            {loading ? (
              <div className="py-12 text-center text-slate-400">Memuat riwayat transaksi...</div>
            ) : orders.length === 0 ? (
              <div className="py-10 text-center text-slate-400 bg-[#08152e] rounded-2xl border border-white/10">
                <p className="font-bold text-white text-sm">Belum Ada Transaksi</p>
                <p className="text-[11px] mt-1">
                  Transaksi yang Anda lakukan di Toko akan tercatat secara permanen di sini.
                </p>
              </div>
            ) : (
              orders.map((order) => {
                const dateStr = new Date(order.createdAt).toLocaleString('id-ID', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                });
                const isSuccess = order.status === 'completed';
                const isPending = order.status === 'pending';

                return (
                  <div
                    key={order.orderId}
                    className="bg-[#0f224a] border border-white/10 rounded-2xl p-3 flex items-center justify-between gap-3 shadow hover:border-sky-400/40 transition-colors"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-black text-white text-xs sm:text-sm">
                          {order.productName}
                        </span>
                        <span
                          className={`text-[9px] font-black px-2 py-0.5 rounded-full uppercase ${
                            isSuccess
                              ? 'bg-emerald-500/20 border border-emerald-400/60 text-emerald-300'
                              : isPending
                                ? 'bg-amber-500/20 border border-amber-400/60 text-amber-300'
                                : 'bg-red-500/20 border border-red-400/60 text-red-300'
                          }`}
                        >
                          {order.status}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 flex items-center gap-2">
                        <span>{dateStr}</span>
                        <span>•</span>
                        <span className="font-mono">{order.orderId}</span>
                        <span>•</span>
                        <span className="uppercase">{order.paymentMethod}</span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-black text-sm text-[#fde047] tabular-nums">
                        {order.currency === 'IDR'
                          ? `Rp ${order.amount.toLocaleString('id-ID')}`
                          : `$${order.amount.toFixed(2)}`}
                      </div>
                      {order.deliveredAt ? (
                        <span className="text-[9px] text-emerald-400 font-bold flex items-center justify-end gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>TERKIRIM</span>
                        </span>
                      ) : (
                        <span className="text-[9px] text-slate-400">
                          {order.status === 'pending' ? 'MENUNGGU' : 'BELUM SELESAI'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* FOOTER */}
        <div className="p-3 bg-[#061026] rounded-b-[22px] border-t border-white/10 text-center text-[10px] text-slate-400">
          Semua transaksi dilindungi audit log backend dengan verifikasi tanda tangan kriptografi.
        </div>
      </div>
    </div>
  );
};
