import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  Clock,
  Crosshair,
  Crown,
  Skull,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import { soundEngine } from '../audio/SoundEngine';
import {
  claimMilestoneReward,
  claimMissionReward,
  EVENT_MILESTONES,
  EVENT_MISSIONS,
  EventMissionDef,
  EventState,
  formatEventCountdown,
  getCompletedEventMissionCount,
  getMissionProgress,
  isMissionCompleted,
  toggleColorKingEquip,
  togglePrismSkinEquip,
} from '../game/eventSystem';
import {
  CoinsStackSvg,
  ColorClashBannerCanvas,
  ColorKingPortraitSvg,
  GoldCrownSvg,
  PrismWeaponSvg,
} from './ColorClashBannerCanvas';

interface EventModalProps {
  eventState: EventState;
  onUpdateEventState: (next: EventState) => void;
  onClose: () => void;
  onGoToPlay: () => void;
}

export const EventModal: React.FC<EventModalProps> = ({
  eventState,
  onUpdateEventState,
  onClose,
  onGoToPlay,
}) => {
  const [activeTab, setActiveTab] = useState<'event' | 'daily'>('event');
  const [now, setNow] = useState<number>(() => Date.now());
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 2600);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  const countdown = formatEventCountdown(eventState.eventStartTime, now);
  const completedEventCount = getCompletedEventMissionCount(eventState);
  const visibleMissions = EVENT_MISSIONS.filter((m) => m.tab === activeTab);

  const handleClaimMission = (mission: EventMissionDef) => {
    const next = claimMissionReward(mission.id);
    onUpdateEventState(next);
    soundEngine.playFlagCapture();
    if (mission.rewardType === 'coins') {
      setToastMsg(`Berhasil klaim +${mission.rewardAmount} Koin!`);
    } else if (mission.rewardType === 'weapon_skin') {
      setToastMsg('Skin Senjata Prism SMG dibuka & dipakai!');
    } else {
      setToastMsg('Skin Eksklusif Color King dibuka & dipakai!');
    }
  };

  const handleClaimMilestone = (step: 1 | 2 | 3 | 4) => {
    const ms = EVENT_MILESTONES.find((m) => m.step === step);
    if (!ms) return;
    const isAlreadyClaimed = eventState.claimedMilestones.includes(step);
    const isUnlocked = completedEventCount >= ms.requiredPoints;

    if (isAlreadyClaimed && step === 2 && eventState.unlockedPrismSkin) {
      const next = togglePrismSkinEquip();
      onUpdateEventState(next);
      setToastMsg(
        next.equippedPrismSkin
          ? 'Skin Prism (Pulse-4) dipakai!'
          : 'Skin Prism (Pulse-4) dilepas.'
      );
      return;
    }

    if (isAlreadyClaimed && step === 3 && eventState.unlockedColorKing) {
      const next = toggleColorKingEquip();
      onUpdateEventState(next);
      setToastMsg(next.equippedColorKing ? 'Color King dipakai!' : 'Color King dilepas.');
      return;
    }

    if (!isUnlocked || isAlreadyClaimed) return;
    const next = claimMilestoneReward(step);
    onUpdateEventState(next);
    soundEngine.playFlagCapture();
    if (ms.rewardType === 'coins') {
      setToastMsg(`Hadiah Tahap ${step}: +${ms.rewardAmount} Koin!`);
    } else if (ms.rewardType === 'weapon_skin') {
      setToastMsg('Hadiah Tahap 2: Skin Prism (Pulse-4) dibuka & dipakai!');
    } else {
      setToastMsg('Hadiah Tahap 3: Skin Color King dibuka & dipakai!');
    }
  };

  const renderMissionIcon = (type: EventMissionDef['icon']) => {
    switch (type) {
      case 'target':
        return <Crosshair className="w-4 h-4 sm:w-5 sm:h-5 text-[#1e3a8a]" />;
      case 'skull':
        return <Skull className="w-4 h-4 sm:w-5 sm:h-5 text-[#1e3a8a]" />;
      case 'trophy':
        return <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-[#1e3a8a]" />;
      case 'calendar':
        return <Calendar className="w-4 h-4 sm:w-5 sm:h-5 text-[#1e3a8a]" />;
    }
  };

  const renderRewardGraphic = (
    rewardType: 'coins' | 'weapon_skin' | 'crown_skin',
    label: string,
    compact: boolean = false
  ) => {
    if (rewardType === 'coins') {
      return (
        <div className="relative flex flex-col items-center justify-center leading-none">
          <CoinsStackSvg className={compact ? 'w-7 h-7 sm:w-8 sm:h-8' : 'w-6 h-6 sm:w-7 sm:h-7'} />
          <span className="text-[10px] font-black text-amber-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] -mt-1 tabular-nums">
            {label}
          </span>
        </div>
      );
    }
    if (rewardType === 'weapon_skin') {
      return (
        <div className="relative flex flex-col items-center justify-center leading-none">
          <PrismWeaponSvg className={compact ? 'w-9 h-6 sm:w-10 sm:h-7' : 'w-8 h-5 sm:w-9 sm:h-6'} />
          <span className="text-[8px] font-black text-cyan-200 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] -mt-0.5 whitespace-nowrap">
            Pulse-4
          </span>
        </div>
      );
    }
    return <GoldCrownSvg className={compact ? 'w-8 h-7 sm:w-9 sm:h-8' : 'w-7 h-6 sm:w-8 sm:h-7'} />;
  };

  return (
    <div className="relative z-20 w-full h-full flex flex-col p-1.5 sm:p-2.5 lg:p-4 overflow-y-auto select-none font-sans text-white">
      {/* Claim Feedback Banner */}
      {toastMsg && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-900 font-black text-xs sm:text-sm px-4 py-2 rounded-xl border-2 border-white shadow-2xl whitespace-nowrap">
          {toastMsg}
        </div>
      )}

      {/* Top Back Button Bar */}
      <div className="flex items-center justify-between max-w-6xl w-full mx-auto mb-1.5 sm:mb-2 shrink-0">
        <button
          onClick={onClose}
          className="min-w-[40px] min-h-[40px] sm:w-11 sm:h-11 rounded-xl bg-[#1e3a6d]/95 hover:bg-[#2b5296] border-2 border-white/30 flex items-center justify-center shadow-[0_4px_0_rgba(15,23,42,0.55)] active:translate-y-0.5 transition-all cursor-pointer"
          title="Kembali ke Lobby"
        >
          <ArrowLeft className="w-5 h-5 sm:w-6 sm:h-6 text-white" strokeWidth={3} />
        </button>

        {/* Wallet / Coins Indicator */}
        <div className="flex items-center gap-2 bg-[#162854]/90 border-2 border-white/25 rounded-xl px-3 py-1.5 shadow-lg">
          <CoinsStackSvg className="w-5 h-5" />
          <span className="text-xs sm:text-sm font-black text-[#fde047] tabular-nums">
            {eventState.coins}
          </span>
        </div>
      </div>

      {/* Main Event Modal Frame */}
      <div className="max-w-6xl w-full mx-auto sm:flex-1 sm:min-h-0 flex flex-col sm:flex-row rounded-2xl border-[3px] border-[#3b66b5] bg-[#142552]/95 shadow-[0_18px_45px_rgba(0,0,0,0.6)] overflow-hidden backdrop-blur-md">
        {/* LEFT TAB SIDEBAR */}
        <div className="bg-[#18295c] sm:w-32 md:w-40 lg:w-44 p-2 sm:p-2.5 flex sm:flex-col justify-between gap-2 shrink-0 border-b sm:border-b-0 sm:border-r border-white/15">
          <div className="grid grid-cols-2 sm:grid-cols-1 gap-2 flex-1 sm:flex-none">
            <button
              onClick={() => setActiveTab('event')}
              className={`min-h-[44px] px-3 py-2 rounded-xl font-black text-xs sm:text-sm flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'event'
                  ? 'bg-gradient-to-b from-[#fde047] to-[#facc15] text-slate-900 shadow-[0_4px_0_#b45309]'
                  : 'bg-[#233875]/70 hover:bg-[#2c4691] text-sky-100 border border-white/10'
              }`}
            >
              <Star
                className={`w-4 h-4 shrink-0 ${
                  activeTab === 'event' ? 'fill-slate-900 text-slate-900' : 'text-sky-200'
                }`}
              />
              <span>Color Clash</span>
            </button>

            <button
              onClick={() => setActiveTab('daily')}
              className={`min-h-[44px] px-3 py-2 rounded-xl font-black text-xs sm:text-sm flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'daily'
                  ? 'bg-gradient-to-b from-[#fde047] to-[#facc15] text-slate-900 shadow-[0_4px_0_#b45309]'
                  : 'bg-[#233875]/70 hover:bg-[#2c4691] text-sky-100 border border-white/10'
              }`}
            >
              <Calendar
                className={`w-4 h-4 shrink-0 ${
                  activeTab === 'daily' ? 'text-slate-900' : 'text-sky-200'
                }`}
              />
              <span>Daily Mission</span>
            </button>
          </div>

          {/* Login Streak & Progress Summary inside Sidebar (Desktop / Landscape) */}
          <div className="hidden sm:flex flex-col gap-1 bg-black/25 border border-white/10 rounded-xl p-2.5 text-[11px]">
            <div className="font-bold text-sky-200">Progres Event</div>
            <div className="font-black text-[#fde047] tabular-nums">
              {completedEventCount} / 4 Misi Selesai
            </div>
            <div className="text-[10px] text-sky-100/80 mt-0.5">
              Login Streak: <span className="font-bold text-white">{eventState.loginStreak}/3 Hari</span>
            </div>
          </div>
        </div>

        {/* RIGHT MAIN EVENT CONTENT */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {/* 1. Red Diagonal Header Banner */}
          <div className="bg-gradient-to-r from-[#ef4444] via-[#f43f5e] to-[#dc2626] px-3 py-2 sm:px-4 sm:py-2.5 flex items-center justify-between gap-2 relative overflow-hidden shrink-0 border-b-2 border-red-300/35">
            {/* Subtle diagonal comic sheen */}
            <div className="absolute -right-8 -top-6 w-48 h-28 bg-white/10 -skew-x-12 pointer-events-none" />
            <div className="absolute left-1/3 -bottom-8 w-40 h-24 bg-black/10 skew-x-12 pointer-events-none" />

            <div className="relative flex items-center gap-2.5 min-w-0">
              <Crown className="w-7 h-7 sm:w-9 sm:h-9 text-white fill-white drop-shadow shrink-0" />
              <div className="min-w-0">
                <h1 className="text-base sm:text-xl lg:text-2xl font-black tracking-tight text-white leading-none drop-shadow truncate">
                  {activeTab === 'event' ? 'Color Clash' : 'Daily Mission'}
                </h1>
                <p className="text-[10px] sm:text-xs font-semibold text-red-50/95 truncate mt-0.5">
                  {activeTab === 'event'
                    ? 'Bertarung dalam pertarungan warna-warni!'
                    : 'Selesaikan misi harian setiap hari untuk hadiah koin!'}
                </p>
              </div>
            </div>

            {/* 7-Day Countdown & Close X Button */}
            <div className="relative flex items-center gap-2 shrink-0">
              <div className="bg-black/28 border border-white/20 rounded-xl px-2.5 py-1 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-white shrink-0" />
                <div className="leading-tight">
                  <div className="text-[9px] font-bold text-red-100">Sisa Waktu:</div>
                  <div className="text-xs sm:text-sm font-black text-[#fde047] tabular-nums whitespace-nowrap">
                    {countdown.shortText}
                  </div>
                </div>
              </div>

              <button
                onClick={onClose}
                className="w-9 h-9 rounded-xl bg-[#26355d] hover:bg-slate-800 border-2 border-white/30 flex items-center justify-center shadow cursor-pointer transition-colors"
                title="Tutup Event"
              >
                <X className="w-5 h-5 text-white" strokeWidth={3} />
              </button>
            </div>
          </div>

          {/* Scrollable Body for Center Split + Bottom Hadiah Event on short phones */}
          <div className="flex-1 min-h-0 flex flex-col overflow-y-auto">
            {/* 2. Center Split: Low-Poly Battle Illustration (Left) + Mission Cards (Right) */}
            <div className="sm:flex-1 sm:min-h-[215px] grid grid-cols-1 sm:grid-cols-12 gap-2 p-2 sm:p-2.5 bg-[#1a2f6b]">
              {/* Left Battle Illustration */}
              <div className="sm:col-span-5 relative rounded-xl overflow-hidden border-2 border-sky-300/35 min-h-[145px] sm:min-h-[180px] shadow-inner">
              <ColorClashBannerCanvas />

              {/* Cartoon Headline inside Banner */}
              <div className="absolute top-2 left-2 right-2 sm:top-3 sm:left-3 sm:right-3 text-center pointer-events-none">
                <p
                  className="text-xs sm:text-sm lg:text-base font-black text-white leading-snug"
                  style={{
                    textShadow:
                      '-1.5px -1.5px 0 #0f172a, 1.5px -1.5px 0 #0f172a, -1.5px 1.5px 0 #0f172a, 1.5px 1.5px 0 #0f172a, 0 3px 6px rgba(0,0,0,0.6)',
                  }}
                >
                  Mainkan pertandingan, kumpulkan poin, dan dapatkan{' '}
                  <span className="text-[#fde047]">hadiah keren!</span>
                </p>
              </div>
            </div>

            {/* Right: Misi Event / Daily Mission List */}
            <div className="sm:col-span-7 flex flex-col min-h-0 bg-[#142556] border border-white/15 rounded-xl overflow-hidden">
              <div className="px-3 py-1.5 bg-[#1b3478] border-b border-white/15 flex items-center justify-between shrink-0">
                <h2 className="text-xs sm:text-sm font-black tracking-wide text-white">
                  {activeTab === 'event' ? 'Misi Event' : 'Misi Harian'}
                </h2>
                <span className="text-[10px] font-bold text-sky-200 tabular-nums">
                  {visibleMissions.filter((m) => isMissionCompleted(eventState, m)).length}/
                  {visibleMissions.length} Selesai
                </span>
              </div>

              <div className="flex-1 overflow-y-auto p-1.5 sm:p-2 space-y-1.5">
                {visibleMissions.map((mission) => {
                  const progress = getMissionProgress(eventState, mission);
                  const completed = isMissionCompleted(eventState, mission);
                  const claimed = eventState.claimedMissions.includes(mission.id);
                  const pct = Math.min(100, Math.round((progress / mission.target) * 100));

                  return (
                    <div
                      key={mission.id}
                      className="bg-[#e8f0ff] text-slate-900 rounded-xl px-2 py-1.5 flex items-center gap-2 shadow-sm border border-white"
                    >
                      {/* Left Mission Icon */}
                      <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[#d5e3ff] border border-blue-200 flex items-center justify-center shrink-0">
                        {renderMissionIcon(mission.icon)}
                      </div>

                      {/* Title + Progress Bar */}
                      <div className="flex-1 min-w-0">
                        <div className="text-[11px] sm:text-xs font-black text-slate-900 leading-tight truncate">
                          {mission.title}
                        </div>
                        {mission.rewardType === 'weapon_skin' && (
                          <div className="text-[9px] font-extrabold text-purple-700 leading-tight">
                            Hadiah: Skin Prism (Senjata Pulse-4)
                          </div>
                        )}
                        <div className="flex items-center gap-1.5 mt-1">
                          <div className="flex-1 h-2 bg-slate-300 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                completed ? 'bg-emerald-500' : 'bg-[#facc15]'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-[10px] font-black text-slate-700 tabular-nums shrink-0">
                            {progress} / {mission.target}
                          </span>
                        </div>
                      </div>

                      {/* Reward Thumbnail Tile */}
                      <div className="w-11 h-9 sm:w-12 sm:h-10 rounded-lg bg-[#233875] border border-blue-400/50 flex items-center justify-center shrink-0">
                        {renderRewardGraphic(mission.rewardType, mission.rewardLabel)}
                      </div>

                      {/* Action Button (Pergi / Klaim / Pakai / Diklaim / Dalam Proses) */}
                      {claimed && mission.rewardType === 'weapon_skin' ? (
                        <button
                          onClick={() => {
                            const next = togglePrismSkinEquip();
                            onUpdateEventState(next);
                            setToastMsg(
                              next.equippedPrismSkin
                                ? 'Skin Prism (Pulse-4) dipakai!'
                                : 'Skin Prism (Pulse-4) dilepas.'
                            );
                          }}
                          className={`min-w-[66px] sm:min-w-[74px] min-h-[34px] px-2 rounded-lg border font-black text-[10px] sm:text-xs flex items-center justify-center gap-1 shrink-0 cursor-pointer transition-all ${
                            eventState.equippedPrismSkin
                              ? 'bg-emerald-600 border-emerald-300 text-white shadow-[0_2px_0_#14532d]'
                              : 'bg-purple-600 hover:bg-purple-500 border-purple-200 text-white shadow-[0_2px_0_#4c1d95]'
                          }`}
                        >
                          {eventState.equippedPrismSkin ? 'Dipakai ✓' : 'Pakai'}
                        </button>
                      ) : claimed ? (
                        <button
                          disabled
                          className="min-w-[66px] sm:min-w-[74px] min-h-[34px] px-2 rounded-lg bg-emerald-600/20 border border-emerald-600/40 text-emerald-800 font-black text-[10px] sm:text-xs flex items-center justify-center gap-1 shrink-0"
                        >
                          <Check className="w-3.5 h-3.5" strokeWidth={3} />
                          <span>Diklaim</span>
                        </button>
                      ) : completed ? (
                        <button
                          onClick={() => handleClaimMission(mission)}
                          className="min-w-[66px] sm:min-w-[74px] min-h-[34px] px-2.5 rounded-lg bg-gradient-to-b from-[#4ade80] to-[#16a34a] hover:from-[#86efac] hover:to-[#22c55e] border border-emerald-200 text-white font-black text-[11px] sm:text-xs shadow-[0_3px_0_#14532d] active:translate-y-0.5 transition-all cursor-pointer shrink-0"
                        >
                          Klaim
                        </button>
                      ) : mission.actionable ? (
                        <button
                          onClick={onGoToPlay}
                          className="min-w-[66px] sm:min-w-[74px] min-h-[34px] px-2.5 rounded-lg bg-gradient-to-b from-[#3b82f6] to-[#2563eb] hover:from-[#60a5fa] hover:to-[#3b82f6] border border-sky-200/70 text-white font-black text-[11px] sm:text-xs shadow-[0_3px_0_#1e3a8a] active:translate-y-0.5 transition-all cursor-pointer shrink-0"
                        >
                          Pergi
                        </button>
                      ) : (
                        <button
                          disabled
                          className="min-w-[66px] sm:min-w-[74px] min-h-[34px] px-2 rounded-lg bg-slate-300 border border-slate-400/50 text-slate-600 font-black text-[9px] sm:text-[10px] leading-tight text-center shrink-0"
                        >
                          Dalam Proses
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 3. Bottom Purple Strip: Hadiah Event Milestone Track + Exclusive Skin Showcase */}
          <div className="bg-gradient-to-r from-[#5b21b6] via-[#6d28d9] to-[#4c1d95] border-t-2 border-purple-300/35 px-2.5 py-2 sm:px-3.5 sm:py-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 shrink-0">
            {/* Milestone Nodes 1..4 */}
            <div className="flex-1 flex flex-col justify-center">
              <div className="inline-flex items-center self-start bg-[#4c1d95] border border-purple-300/40 rounded-lg px-2.5 py-0.5 mb-1.5">
                <span className="text-[10px] sm:text-xs font-black text-white">Hadiah Event</span>
              </div>

              <div className="relative flex items-center justify-between px-2 sm:px-4">
                {/* Connecting horizontal bar */}
                <div className="absolute left-6 right-6 bottom-2.5 h-1.5 bg-[#2e1065] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#fde047] to-[#facc15] transition-all duration-300"
                    style={{ width: `${Math.min(100, (completedEventCount / 4) * 100)}%` }}
                  />
                </div>

                {EVENT_MILESTONES.map((ms) => {
                  const unlocked = completedEventCount >= ms.requiredPoints;
                  const claimed = eventState.claimedMilestones.includes(ms.step);
                  const canClaim = unlocked && !claimed;

                  return (
                    <button
                      key={ms.step}
                      onClick={() => handleClaimMilestone(ms.step)}
                      className={`relative z-10 flex flex-col items-center gap-1 cursor-pointer group ${
                        canClaim ? 'scale-105' : ''
                      }`}
                      title={
                        claimed && ms.step === 2 && eventState.unlockedPrismSkin
                          ? 'Ketuk untuk Pakai/Lepas Skin Prism (Pulse-4)'
                          : claimed && ms.step === 3 && eventState.unlockedColorKing
                            ? 'Ketuk untuk Pakai/Lepas Color King'
                            : claimed
                              ? 'Sudah diklaim'
                              : canClaim
                                ? 'Ketuk untuk Klaim!'
                                : ms.step === 2
                                  ? `Skin Pulse-4 (Prism) · Selesaikan ${ms.requiredPoints} Misi Event`
                                  : `Selesaikan ${ms.requiredPoints} Misi Event`
                      }
                    >
                      <div
                        className={`w-12 h-11 sm:w-14 sm:h-12 rounded-xl flex items-center justify-center transition-all border-2 ${
                          canClaim
                            ? 'bg-amber-400/30 border-[#fde047] shadow-[0_0_16px_rgba(250,204,21,0.8)] animate-pulse'
                            : ms.step === 3
                              ? 'bg-amber-500/20 border-[#fde047] shadow-[0_0_12px_rgba(250,204,21,0.45)]'
                              : claimed
                                ? 'bg-emerald-500/25 border-emerald-300'
                                : 'bg-white/10 border-purple-300/30 group-hover:border-white/60'
                        }`}
                      >
                        {ms.step === 3 ? (
                          <ColorKingPortraitSvg className="w-9 h-10" />
                        ) : (
                          renderRewardGraphic(ms.rewardType, ms.label, true)
                        )}
                      </div>

                      <div
                        className={`w-5 h-5 rounded-full border text-[10px] font-black flex items-center justify-center tabular-nums ${
                          claimed
                            ? 'bg-emerald-500 border-white text-white'
                            : canClaim
                              ? 'bg-[#facc15] border-white text-slate-900'
                              : 'bg-[#1e1b4b] border-purple-300/50 text-white'
                        }`}
                      >
                        {claimed ? <Check className="w-3 h-3" strokeWidth={3.5} /> : ms.step}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Exclusive Skin Showcase Banner */}
            <div className="sm:w-64 lg:w-72 rounded-xl bg-gradient-to-r from-[#3b0764] via-[#7e22ce]/70 to-[#facc15]/85 border-2 border-amber-300/60 px-3 py-1.5 flex items-center justify-between gap-2 relative overflow-hidden shrink-0 shadow-lg">
              <div className="min-w-0 z-10">
                <div className="text-[11px] sm:text-xs font-black italic text-[#fde047] drop-shadow">
                  Skin Eksklusif!
                </div>
                <div className="text-sm sm:text-base font-black tracking-tight text-white drop-shadow leading-tight">
                  COLOR KING
                </div>

                {eventState.unlockedColorKing ? (
                  <button
                    onClick={() => {
                      const next = toggleColorKingEquip();
                      onUpdateEventState(next);
                    }}
                    className={`mt-1 px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase cursor-pointer border transition-colors ${
                      eventState.equippedColorKing
                        ? 'bg-emerald-500 border-white text-white'
                        : 'bg-[#fde047] border-amber-900 text-slate-900'
                    }`}
                  >
                    {eventState.equippedColorKing ? 'Dipakai ✓' : 'Pakai Skin'}
                  </button>
                ) : (
                  <div className="text-[9px] font-bold text-amber-100/95 mt-0.5">
                    Buka di Tahap 3 Hadiah
                  </div>
                )}
              </div>

              <ColorKingPortraitSvg className="w-12 h-14 sm:w-14 sm:h-16 shrink-0 drop-shadow-[0_4px_8px_rgba(0,0,0,0.45)]" />
            </div>
          </div>
          </div>
        </div>
      </div>
    </div>
  );
};
