import React, { useRef, useState, useEffect } from 'react';
import { Target, RotateCcw, ArrowUp, Crosshair } from 'lucide-react';
import { WeaponType } from '../types/game';
import { WEAPON_CONFIGS } from '../game/weapons';

interface MobileControlsProps {
  onMoveChange: (vector: { x: number; y: number }) => void;
  onLookChange: (delta: { x: number; y: number }) => void;
  onFireChange: (firing: boolean) => void;
  onJump: () => void;
  onReload: () => void;
  onToggleAds: (ads: boolean) => void;
  onCycleWeapon: () => void;
  activeWeapon: WeaponType;
  isAds: boolean;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  onMoveChange,
  onLookChange,
  onFireChange,
  onJump,
  onReload,
  onToggleAds,
  onCycleWeapon,
  activeWeapon,
  isAds,
}) => {
  // Virtual joystick state
  const joystickBaseRef = useRef<HTMLDivElement>(null);
  const [joystickTouchId, setJoystickTouchId] = useState<number | null>(null);
  const [knobPos, setKnobPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Touch look state
  const lookTouchIdRef = useRef<number | null>(null);
  const lastLookPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const maxRadius = 45;

  // Touch handlers for joystick (Left half)
  const handleJoystickTouchStart = (e: React.TouchEvent) => {
    if (joystickTouchId !== null) return;
    const touch = e.changedTouches[0];
    if (!touch || !joystickBaseRef.current) return;

    setJoystickTouchId(touch.identifier);
    updateJoystick(touch.clientX, touch.clientY);
  };

  const handleJoystickTouchMove = (e: React.TouchEvent) => {
    if (joystickTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i];
      if (touch.identifier === joystickTouchId) {
        updateJoystick(touch.clientX, touch.clientY);
        break;
      }
    }
  };

  const handleJoystickTouchEnd = (e: React.TouchEvent) => {
    if (joystickTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joystickTouchId) {
        setJoystickTouchId(null);
        setKnobPos({ x: 0, y: 0 });
        onMoveChange({ x: 0, y: 0 });
        break;
      }
    }
  };

  const updateJoystick = (clientX: number, clientY: number) => {
    if (!joystickBaseRef.current) return;
    const rect = joystickBaseRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    const dx = clientX - centerX;
    const dy = clientY - centerY;
    const dist = Math.hypot(dx, dy);

    if (dist <= maxRadius) {
      setKnobPos({ x: dx, y: dy });
      onMoveChange({ x: dx / maxRadius, y: dy / maxRadius });
    } else {
      const angle = Math.atan2(dy, dx);
      const clampedX = Math.cos(angle) * maxRadius;
      const clampedY = Math.sin(angle) * maxRadius;
      setKnobPos({ x: clampedX, y: clampedY });
      onMoveChange({ x: clampedX / maxRadius, y: clampedY / maxRadius });
    }
  };

  // Touch handlers for Look Zone (Right half of screen)
  const handleLookTouchStart = (e: React.TouchEvent) => {
    const touch = e.changedTouches[0];
    if (!touch || lookTouchIdRef.current !== null) return;

    lookTouchIdRef.current = touch.identifier;
    lastLookPosRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleLookTouchMove = (e: React.TouchEvent) => {
    if (lookTouchIdRef.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i];
      if (touch.identifier === lookTouchIdRef.current) {
        const dx = touch.clientX - lastLookPosRef.current.x;
        const dy = touch.clientY - lastLookPosRef.current.y;
        lastLookPosRef.current = { x: touch.clientX, y: touch.clientY };
        onLookChange({ x: dx, y: dy });
        break;
      }
    }
  };

  const handleLookTouchEnd = (e: React.TouchEvent) => {
    if (lookTouchIdRef.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === lookTouchIdRef.current) {
        lookTouchIdRef.current = null;
        break;
      }
    }
  };

  const currentWepCfg = WEAPON_CONFIGS[activeWeapon];

  return (
    <div className="absolute inset-0 pointer-events-none select-none overflow-hidden z-25">
      {/* 1. Virtual Touch Movement Area (Bottom Left) */}
      <div
        className="absolute bottom-6 left-6 w-44 h-44 flex items-center justify-center pointer-events-auto touch-none"
        onTouchStart={handleJoystickTouchStart}
        onTouchMove={handleJoystickTouchMove}
        onTouchEnd={handleJoystickTouchEnd}
        onTouchCancel={handleJoystickTouchEnd}
      >
        <div
          ref={joystickBaseRef}
          className="relative w-32 h-32 rounded-full bg-white/10 border-2 border-white/20 flex items-center justify-center"
        >
          {/* Knob */}
          <div
            className="w-14 h-14 rounded-full bg-cyan-500/80 border-2 border-cyan-300 shadow-lg flex items-center justify-center transition-transform"
            style={{
              transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
            }}
          >
            <div className="w-4 h-4 rounded-full bg-white/80" />
          </div>
        </div>
      </div>

      {/* 2. Touch Look Drag Zone (Right half, excludes buttons) */}
      <div
        className="absolute inset-y-0 right-0 w-1/2 pointer-events-auto touch-none z-10"
        onTouchStart={handleLookTouchStart}
        onTouchMove={handleLookTouchMove}
        onTouchEnd={handleLookTouchEnd}
        onTouchCancel={handleLookTouchEnd}
      />

      {/* 3. Mobile Action Buttons (Right side - compact & well-spaced) */}
      <div className="absolute bottom-4 right-4 flex flex-col items-end gap-2.5 pointer-events-auto z-20">
        {/* Weapon Switch & ADS row */}
        <div className="flex items-center gap-2.5">
          {/* Weapon Cycle Button */}
          <button
            onTouchStart={(e) => {
              e.stopPropagation();
              onCycleWeapon();
            }}
            className="w-12 h-12 rounded-full bg-[#181a24]/95 border-2 border-white/25 active:scale-95 flex items-center justify-center text-xs font-mono font-bold shadow-xl"
            style={{ color: currentWepCfg.colorHex }}
          >
            {activeWeapon.toUpperCase().slice(0, 3)}
          </button>

          {/* Aim Down Sights (ADS) Toggle */}
          <button
            onTouchStart={(e) => {
              e.stopPropagation();
              onToggleAds(!isAds);
            }}
            className={`w-12 h-12 rounded-full border-2 flex items-center justify-center shadow-xl active:scale-95 transition-all ${
              isAds
                ? 'bg-cyan-500 text-black border-cyan-300'
                : 'bg-[#181a24]/95 border-white/25 text-white'
            }`}
          >
            <Target className="w-5 h-5" />
          </button>
        </div>

        {/* Reload & Jump row */}
        <div className="flex items-center gap-2.5">
          {/* Reload Button */}
          <button
            onTouchStart={(e) => {
              e.stopPropagation();
              onReload();
            }}
            className="w-12 h-12 rounded-full bg-[#181a24]/95 border-2 border-white/25 active:scale-95 flex items-center justify-center text-gray-200 shadow-xl"
          >
            <RotateCcw className="w-5 h-5" />
          </button>

          {/* Jump Button */}
          <button
            onTouchStart={(e) => {
              e.stopPropagation();
              onJump();
            }}
            className="w-14 h-14 rounded-full bg-white/25 border-2 border-white/50 active:scale-95 flex items-center justify-center text-white shadow-xl"
          >
            <ArrowUp className="w-6 h-6" />
          </button>
        </div>

        {/* Big Primary Fire Button with drag-to-look support */}
        <button
          onTouchStart={(e) => {
            e.stopPropagation();
            onFireChange(true);
            const t = e.changedTouches[0];
            if (t) {
              lastLookPosRef.current = { x: t.clientX, y: t.clientY };
            }
          }}
          onTouchMove={(e) => {
            e.stopPropagation();
            const t = e.changedTouches[0];
            if (t) {
              const dx = t.clientX - lastLookPosRef.current.x;
              const dy = t.clientY - lastLookPosRef.current.y;
              lastLookPosRef.current = { x: t.clientX, y: t.clientY };
              onLookChange({ x: dx, y: dy });
            }
          }}
          onTouchEnd={(e) => {
            e.stopPropagation();
            onFireChange(false);
          }}
          onTouchCancel={(e) => {
            e.stopPropagation();
            onFireChange(false);
          }}
          className="w-18 h-18 rounded-full border-4 flex items-center justify-center shadow-2xl active:scale-95 transition-transform mt-1"
          style={{
            backgroundColor: currentWepCfg.colorHex,
            borderColor: '#FFFFFF',
          }}
        >
          <Crosshair className="w-9 h-9 text-black stroke-[2.5]" />
        </button>
      </div>
    </div>
  );
};
