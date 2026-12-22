import React, { useEffect, useState } from 'react';
import {
  Backpack,
  Bomb,
  Heart,
  Shield,
  Users,
  AlertTriangle,
  Hand,
  Plane,
  ArrowDown,
  Search,
} from 'lucide-react';
import { BattleRoyaleState } from '../types/game';
import { LOOT_RARITIES } from '../game/battleRoyaleLoot';

interface BRHUDProps {
  brState: BattleRoyaleState;
  isMobile: boolean;
  onPickup: () => void;
  onThrowGrenade: () => void;
  onUseMedkit: () => void;
  onApplyArmor: () => void;
  onOpenInventory: () => void;
  onJumpFromPlane?: () => void;
  onDeployParachute?: () => void;
}

export const BRHUD: React.FC<BRHUDProps> = ({
  brState,
  isMobile,
  onPickup,
  onThrowGrenade,
  onUseMedkit,
  onApplyArmor,
  onOpenInventory,
  onJumpFromPlane,
  onDeployParachute,
}) => {
  const [visibleElimId, setVisibleElimId] = useState<string | null>(null);

  useEffect(() => {
    if (!brState.lastElimination) return;
    const id = brState.lastElimination.id;
    setVisibleElimId(id);
    const t = window.setTimeout(() => {
      setVisibleElimId((prev) => (prev === id ? null : prev));
    }, 3200);
    return () => clearTimeout(t);
  }, [brState.lastElimination]);

  const { safeZone, backpack, nearbyLoot, armor, maxArmor, isHealing, healProgress } = brState;
  const dropPhase = brState.dropPhase ?? 'grounded';
  const isAirborne = dropPhase !== 'grounded';
  const altitude = Math.max(0, Math.round(brState.altitude ?? 0));
  const planeProgress = Math.max(0, Math.min(1, brState.planeProgress ?? 0));
  const hasWeapon = brState.hasWeapon ?? backpack.weapons.length > 0;
  const zoneUrgent = safeZone.isShrinking || safeZone.playerOutsideZone;

  return (
    <div className="pointer-events-none fixed inset-0 z-30 select-none">
      {/* Top-Center Compact Battle Royale Status Bar */}
      <div className="flex flex-col items-center pt-2 px-2 gap-1.5">
        <div className="flex items-center gap-2 rounded-2xl border border-sky-400/50 bg-[#081533]/85 px-3 py-1.5 shadow-lg text-white">
          <div className="flex items-center gap-1.5 pr-2 border-r border-white/20">
            <Users className="w-3.5 h-3.5 text-amber-300" />
            <span className="text-xs sm:text-sm font-black tracking-wide">
              {brState.aliveCount}/{brState.totalPlayers}
            </span>
            <span className="text-[9px] font-bold uppercase text-cyan-300 hidden sm:inline">
              ALIVE
            </span>
          </div>

          <div className="pr-2 border-r border-white/20 text-[9px] sm:text-[10px] font-extrabold text-sky-200 whitespace-nowrap">
            {brState.aliveRealPlayers} Real · {brState.aliveBots} Bots
          </div>

          <div
            className={`flex items-center gap-1 text-[10px] sm:text-xs font-black whitespace-nowrap ${
              zoneUrgent ? 'text-rose-400 animate-pulse' : 'text-cyan-300'
            }`}
          >
            <span>
              {safeZone.isShrinking ? `SHRINK P${safeZone.phase}` : `ZONE ${safeZone.phase}`}
            </span>
            <span className="rounded bg-black/40 px-1.5 py-0.5 text-white">
              {safeZone.countdown}s
            </span>
          </div>
        </div>

        {/* Airborne Drop Status Banner */}
        {dropPhase === 'plane' && (
          <div className="flex flex-col items-center gap-1 rounded-2xl border-2 border-amber-300/80 bg-[#0a1b42]/90 px-4 py-1.5 shadow-xl text-white">
            <div className="flex items-center gap-2 text-xs font-black tracking-wide text-amber-300">
              <Plane className="w-4 h-4" />
              <span>IN AIRPLANE · ALT {altitude}m</span>
            </div>
            <div className="w-44 h-1.5 rounded-full bg-slate-900/90 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-sky-400 via-cyan-300 to-amber-300 transition-all duration-100"
                style={{ width: `${Math.round(planeProgress * 100)}%` }}
              />
            </div>
            <div className="text-[9px] font-bold text-sky-200">
              {isMobile ? 'Geser layar untuk putar kamera' : 'Drag mouse untuk putar kamera'}
            </div>
          </div>
        )}

        {dropPhase === 'freefall' && (
          <div className="flex items-center gap-2 rounded-2xl border-2 border-cyan-300/80 bg-[#0a1b42]/90 px-4 py-1.5 shadow-xl text-white">
            <ArrowDown className="w-4 h-4 text-cyan-300 animate-bounce" />
            <span className="text-xs font-black tracking-wide text-cyan-300">
              SKYDIVING · ALT {altitude}m
            </span>
          </div>
        )}

        {dropPhase === 'parachute' && (
          <div className="flex items-center gap-2 rounded-2xl border-2 border-emerald-300/80 bg-[#0a1b42]/90 px-4 py-1.5 shadow-xl text-white">
            <ArrowDown className="w-4 h-4 text-emerald-300" />
            <span className="text-xs font-black tracking-wide text-emerald-300">
              PARACHUTING · ALT {altitude}m
            </span>
          </div>
        )}

        {/* Unarmed Warning Pill when landed without a weapon */}
        {!isAirborne && !hasWeapon && (
          <div className="flex items-center gap-1.5 rounded-xl border-2 border-amber-300 bg-amber-600/90 px-3 py-1 text-[11px] font-black text-white shadow-lg animate-pulse">
            <Search className="w-3.5 h-3.5 shrink-0" />
            <span>LOOT A WEAPON FIRST!</span>
          </div>
        )}

        {/* Outside Safe Zone Warning */}
        {safeZone.playerOutsideZone && (
          <div className="flex items-center gap-1.5 rounded-xl border border-rose-400 bg-rose-600/85 px-3 py-1 text-[11px] font-black text-white shadow-lg animate-pulse">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>OUTSIDE SAFE ZONE ({safeZone.damagePerSecond} DMG/S)</span>
          </div>
        )}

        {/* Recent Elimination Banner */}
        {visibleElimId && brState.lastElimination && (
          <div className="rounded-xl border border-amber-300/60 bg-[#0b1d47]/90 px-3 py-1 text-[11px] font-black text-white shadow">
            <span className="text-amber-300">{brState.lastElimination.killerName}</span>
            <span className="text-slate-300 mx-1">
              {brState.lastElimination.cause === 'zone' ? 'lost to' : 'eliminated'}
            </span>
            <span className="text-rose-300">{brState.lastElimination.victimName}</span>
          </div>
        )}
      </div>

      {/* Airborne Drop Action Buttons */}
      {dropPhase === 'plane' && (
        <div className="pointer-events-auto fixed bottom-16 sm:bottom-20 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 z-30">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onJumpFromPlane?.();
            }}
            onTouchStart={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            className="flex items-center gap-2 rounded-2xl border-2 border-yellow-200 bg-gradient-to-b from-amber-300 to-amber-500 hover:from-amber-200 hover:to-amber-400 active:scale-95 px-7 py-3 text-sm sm:text-base font-black text-[#091a40] shadow-[0_6px_0_#92400e,0_12px_28px_rgba(0,0,0,0.45)] transition-transform cursor-pointer touch-manipulation"
          >
            <Plane className="w-5 h-5" />
            <span>JUMP! / TERJUN {!isMobile && '[SPACE]'}</span>
          </button>
          <span className="rounded-lg bg-[#081533]/80 px-2.5 py-0.5 text-[10px] font-bold text-sky-200 pointer-events-none">
            Auto-eject at 88% flight route
          </span>
        </div>
      )}

      {dropPhase === 'freefall' && (
        <div className="pointer-events-auto fixed bottom-16 sm:bottom-20 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 z-30">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDeployParachute?.();
            }}
            onTouchStart={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            className="flex items-center gap-2 rounded-2xl border-2 border-cyan-200 bg-gradient-to-b from-sky-400 to-blue-600 hover:from-sky-300 hover:to-blue-500 active:scale-95 px-6 py-2.5 text-sm font-black text-white shadow-[0_5px_0_#1e3a8a,0_10px_24px_rgba(0,0,0,0.4)] transition-transform cursor-pointer touch-manipulation"
          >
            <ArrowDown className="w-4 h-4" />
            <span>OPEN PARACHUTE {!isMobile && '[SPACE]'}</span>
          </button>
          <span className="rounded-lg bg-[#081533]/80 px-2.5 py-0.5 text-[10px] font-bold text-cyan-200 pointer-events-none">
            {isMobile ? 'Use joystick to steer' : 'WASD to steer · Auto-deploy at 30m'}
          </span>
        </div>
      )}

      {dropPhase === 'parachute' && (
        <div className="fixed bottom-16 sm:bottom-20 left-1/2 -translate-x-1/2">
          <span className="rounded-xl border border-emerald-300/60 bg-[#081533]/85 px-3.5 py-1.5 text-[11px] font-black text-emerald-200 shadow-lg">
            {isMobile
              ? 'Steer toward glowing weapon beacons!'
              : 'WASD to glide toward glowing weapon beacons!'}
          </span>
        </div>
      )}

      {/* Grounded Armor, Healing, Loot Prompt & Quick Actions */}
      {!isAirborne && (
        <>
          {/* Armor Bar + Healing Indicator (Compact Left Edge above joystick area) */}
          <div
            className={`fixed left-2.5 flex flex-col gap-1.5 ${
              isMobile ? 'top-16' : 'bottom-28'
            }`}
          >
            <div className="w-32 sm:w-36 rounded-lg border border-sky-400/50 bg-[#081533]/80 px-2 py-1">
              <div className="flex items-center justify-between text-[9px] font-black text-sky-300 mb-0.5">
                <span className="flex items-center gap-1">
                  <Shield className="w-3 h-3" /> ARMOR
                </span>
                <span>
                  {armor}/{maxArmor}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-sky-400 to-cyan-300 transition-all duration-150"
                  style={{ width: `${Math.round((armor / Math.max(1, maxArmor)) * 100)}%` }}
                />
              </div>
            </div>

            {isHealing && (
              <div className="w-32 sm:w-36 rounded-lg border border-emerald-400 bg-emerald-950/85 px-2 py-1">
                <div className="text-[9px] font-black text-emerald-300 mb-0.5">HEALING...</div>
                <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-100"
                    style={{ width: `${Math.round(healProgress * 100)}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Nearby Loot Pickup Prompt (Bottom-Center, unobstructed) */}
          {nearbyLoot && (
            <div className="pointer-events-auto fixed bottom-24 sm:bottom-28 left-1/2 -translate-x-1/2 z-30">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onPickup();
                }}
                onTouchStart={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                className={`flex items-center gap-2 rounded-2xl border-2 px-3.5 py-2 shadow-xl text-white active:scale-95 transition-transform bg-[#0a1b42]/95 cursor-pointer touch-manipulation ${
                  LOOT_RARITIES[nearbyLoot.rarity].borderClass
                }`}
              >
                <Hand className="w-4 h-4 text-yellow-300 shrink-0" />
                <div className="text-left leading-tight">
                  <div className="text-[9px] font-black uppercase text-amber-300">
                    {LOOT_RARITIES[nearbyLoot.rarity].label} {!isMobile && '· [E]'}
                  </div>
                  <div className="text-xs font-black whitespace-nowrap">
                    {nearbyLoot.isContainer ? 'Open Crate: ' : ''}
                    {nearbyLoot.name}
                    {nearbyLoot.quantity > 1 ? ` x${nearbyLoot.quantity}` : ''}
                  </div>
                </div>
              </button>
            </div>
          )}

          {/* Compact Quick-Action Pills (Right Edge above fire controls on mobile, bottom-right on desktop) */}
          <div
            className={`pointer-events-auto fixed flex gap-1.5 z-30 ${
              isMobile
                ? 'right-2 top-24 flex-col'
                : 'right-4 bottom-32 flex-row'
            }`}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenInventory();
              }}
              onTouchStart={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              className="flex flex-col items-center justify-center w-11 h-11 rounded-xl border border-amber-300/70 bg-[#0b1f4d]/85 hover:bg-blue-800 text-amber-300 active:scale-95 shadow-lg cursor-pointer touch-manipulation"
              title="Backpack (B / Tab)"
            >
              <Backpack className="w-4 h-4" />
              <span className="text-[8px] font-black text-white leading-none mt-0.5">
                {isMobile ? 'BAG' : 'B'}
              </span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onUseMedkit();
              }}
              onTouchStart={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              disabled={backpack.medkits <= 0 || isHealing}
              className="flex flex-col items-center justify-center w-11 h-11 rounded-xl border border-emerald-400/70 bg-[#0b1f4d]/85 hover:bg-emerald-900/80 text-emerald-300 disabled:opacity-40 active:scale-95 shadow-lg cursor-pointer touch-manipulation"
              title="Medkit (H)"
            >
              <Heart className="w-4 h-4" />
              <span className="text-[8px] font-black text-white leading-none mt-0.5">
                x{backpack.medkits}
              </span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onApplyArmor();
              }}
              onTouchStart={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              disabled={backpack.armorPlates <= 0 || armor >= maxArmor}
              className="flex flex-col items-center justify-center w-11 h-11 rounded-xl border border-sky-400/70 bg-[#0b1f4d]/85 hover:bg-sky-900/80 text-sky-300 disabled:opacity-40 active:scale-95 shadow-lg cursor-pointer touch-manipulation"
              title="Armor Plate"
            >
              <Shield className="w-4 h-4" />
              <span className="text-[8px] font-black text-white leading-none mt-0.5">
                x{backpack.armorPlates}
              </span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onThrowGrenade();
              }}
              onTouchStart={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              disabled={backpack.grenades <= 0}
              className="flex flex-col items-center justify-center w-11 h-11 rounded-xl border border-orange-400/70 bg-[#0b1f4d]/85 hover:bg-orange-900/80 text-orange-300 disabled:opacity-40 active:scale-95 shadow-lg cursor-pointer touch-manipulation"
              title="Grenade (G)"
            >
              <Bomb className="w-4 h-4" />
              <span className="text-[8px] font-black text-white leading-none mt-0.5">
                x{backpack.grenades}
              </span>
            </button>
          </div>
        </>
      )}
    </div>
  );
};

