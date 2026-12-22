import React from 'react';
import { Backpack, Heart, Shield, Bomb, X, ArrowDownToLine, Check } from 'lucide-react';
import { BattleRoyaleState, WeaponType } from '../types/game';
import { LOOT_RARITIES } from '../game/battleRoyaleLoot';
import { WEAPON_CONFIGS } from '../game/weapons';

interface BRInventoryModalProps {
  brState: BattleRoyaleState;
  onClose: () => void;
  onEquipWeapon: (slotIndex: number) => void;
  onDropWeapon: (slotIndex: number) => void;
  onUseMedkit: () => void;
  onUseArmor: () => void;
  onThrowGrenade: () => void;
}

const AMMO_TYPES: { id: WeaponType; label: string }[] = [
  { id: 'rifle', label: 'Rifle / SMG' },
  { id: 'pistol', label: 'Pistol' },
  { id: 'shotgun', label: 'Shotgun' },
  { id: 'sniper', label: 'Sniper' },
];

export const BRInventoryModal: React.FC<BRInventoryModalProps> = ({
  brState,
  onClose,
  onEquipWeapon,
  onDropWeapon,
  onUseMedkit,
  onUseArmor,
  onThrowGrenade,
}) => {
  const { backpack, armor, maxArmor } = brState;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060f24]/80 p-3 sm:p-5">
      <div className="w-full max-w-2xl rounded-2xl border-2 border-sky-400/60 bg-gradient-to-b from-[#0f2454] to-[#081533] shadow-2xl overflow-hidden text-white">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-blue-400/30 bg-[#0b1b42]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-yellow-500 flex items-center justify-center text-[#0b1b42]">
              <Backpack className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-black tracking-wide text-base sm:text-lg uppercase">
                Backpack Inventory
              </h2>
              <p className="text-[11px] font-bold text-cyan-300">
                SLOTS {backpack.usedSlots} / {backpack.maxSlots} · ARMOR {armor}/{maxArmor}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-blue-900/70 hover:bg-blue-800 border border-blue-400/40 flex items-center justify-center transition-colors"
            aria-label="Close Inventory"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Equipped Weapons */}
          <div>
            <h3 className="text-xs font-extrabold tracking-widest text-amber-300 uppercase mb-2">
              Weapons ({backpack.weapons.length}/3)
            </h3>
            {backpack.weapons.length === 0 ? (
              <div className="rounded-xl border border-amber-400/40 bg-amber-950/30 p-3 text-center text-xs font-bold text-amber-200">
                Belum ada senjata — cari senjata di map terlebih dahulu!
              </div>
            ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {backpack.weapons.map((wep, idx) => {
                const rarity = LOOT_RARITIES[wep.rarity];
                const isActive = idx === backpack.activeWeaponIndex;
                return (
                  <div
                    key={wep.id}
                    className={`rounded-xl border-2 p-2.5 transition-all ${rarity.borderClass} ${
                      isActive ? 'bg-blue-700/60 ring-2 ring-yellow-300/80' : 'bg-[#0a1c42]/90'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span
                        className={`text-[10px] font-black px-1.5 py-0.5 rounded uppercase text-white ${rarity.bgClass}`}
                      >
                        {rarity.label}
                      </span>
                      {isActive && (
                        <span className="text-[10px] font-black text-yellow-300 flex items-center gap-0.5">
                          <Check className="w-3 h-3" /> ACTIVE
                        </span>
                      )}
                    </div>
                    <div className="font-black text-sm truncate">{wep.displayName}</div>
                    <div className="text-[10px] text-sky-200/80 uppercase font-semibold mb-2">
                      DMG x{wep.damageMultiplier.toFixed(2)} · AMMO {backpack.ammoReserve[wep.weaponType] || 0}
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => onEquipWeapon(idx)}
                        disabled={isActive}
                        className="flex-1 py-1.5 rounded-lg text-[11px] font-black uppercase bg-cyan-500 hover:bg-cyan-400 disabled:bg-blue-900/50 disabled:text-blue-300/60 text-[#061530] transition-colors"
                      >
                        {isActive ? 'Equipped' : 'Equip'}
                      </button>
                      {backpack.weapons.length > 1 && (
                        <button
                          onClick={() => onDropWeapon(idx)}
                          className="px-2 py-1.5 rounded-lg bg-rose-600/80 hover:bg-rose-500 text-white"
                          title="Drop Weapon"
                        >
                          <ArrowDownToLine className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            )}
          </div>

          {/* Consumables & Gear */}
          <div className="grid grid-cols-3 gap-2.5">
            <button
              onClick={onUseMedkit}
              disabled={backpack.medkits <= 0 || brState.isHealing}
              className="rounded-xl border border-emerald-400/60 bg-emerald-900/40 hover:bg-emerald-800/60 disabled:opacity-45 p-3 flex flex-col items-center gap-1 transition-all"
            >
              <Heart className="w-6 h-6 text-emerald-300" />
              <span className="text-xs font-black uppercase">Medkit</span>
              <span className="text-sm font-black text-emerald-300">x{backpack.medkits}</span>
              <span className="text-[10px] text-emerald-200/80">+60 HP</span>
            </button>

            <button
              onClick={onUseArmor}
              disabled={backpack.armorPlates <= 0 || armor >= maxArmor}
              className="rounded-xl border border-sky-400/60 bg-sky-900/40 hover:bg-sky-800/60 disabled:opacity-45 p-3 flex flex-col items-center gap-1 transition-all"
            >
              <Shield className="w-6 h-6 text-sky-300" />
              <span className="text-xs font-black uppercase">Armor Plate</span>
              <span className="text-sm font-black text-sky-300">x{backpack.armorPlates}</span>
              <span className="text-[10px] text-sky-200/80">+50 Armor</span>
            </button>

            <button
              onClick={onThrowGrenade}
              disabled={backpack.grenades <= 0}
              className="rounded-xl border border-orange-400/60 bg-orange-900/40 hover:bg-orange-800/60 disabled:opacity-45 p-3 flex flex-col items-center gap-1 transition-all"
            >
              <Bomb className="w-6 h-6 text-orange-300" />
              <span className="text-xs font-black uppercase">Grenade</span>
              <span className="text-sm font-black text-orange-300">x{backpack.grenades}</span>
              <span className="text-[10px] text-orange-200/80">Tap to Throw</span>
            </button>
          </div>

          {/* Ammo Reserves */}
          <div>
            <h3 className="text-xs font-extrabold tracking-widest text-amber-300 uppercase mb-2">
              Ammunition Reserve
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {AMMO_TYPES.map((a) => (
                <div
                  key={a.id}
                  className="rounded-xl border border-blue-400/30 bg-[#071430] px-3 py-2 flex items-center justify-between"
                >
                  <div>
                    <div className="text-[10px] font-bold text-blue-200/80 uppercase">{a.label}</div>
                    <div className="text-[10px] text-slate-400">{WEAPON_CONFIGS[a.id].name}</div>
                  </div>
                  <div className="text-base font-black text-amber-300">
                    {backpack.ammoReserve[a.id] || 0}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
