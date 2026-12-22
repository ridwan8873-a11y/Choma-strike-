import React, { useRef, useState } from 'react';
import { Target, RotateCcw, ArrowUp, Crosshair, ArrowDown } from 'lucide-react';
import { BRDropPhase, CustomControlsConfig, TouchControlId, WeaponType } from '../types/game';
import { WEAPON_CONFIGS } from '../game/weapons';
import { mergeCustomControls } from '../game/controlsConfig';

interface MobileControlsProps {
  onMoveChange: (vector: { x: number; y: number }) => void;
  onLookChange: (delta: { x: number; y: number }) => void;
  onFireChange: (firing: boolean) => void;
  onJump: () => void;
  onReload: () => void;
  onToggleAds: (ads: boolean) => void;
  onCycleWeapon: () => void;
  onToggleCrouch?: () => void;
  activeWeapon: WeaponType;
  isAds: boolean;
  isCrouching?: boolean;
  isReloading?: boolean;
  isDead?: boolean;
  brDropPhase?: BRDropPhase;
  customControls?: CustomControlsConfig;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  onMoveChange,
  onLookChange,
  onFireChange,
  onJump,
  onReload,
  onToggleAds,
  onCycleWeapon,
  onToggleCrouch,
  activeWeapon,
  isAds,
  isCrouching = false,
  isReloading = false,
  isDead = false,
  brDropPhase = 'grounded',
  customControls,
}) => {
  const controls = mergeCustomControls(customControls);
  const layout = controls.touchLayout;
  const isInPlane = brDropPhase === 'plane';
  const isAirborne = brDropPhase !== 'grounded';

  // Virtual joystick state
  const joystickBaseRef = useRef<HTMLDivElement>(null);
  const joystickTouchIdRef = useRef<number | null>(null);
  const [knobPos, setKnobPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Touch & mouse-drag look state (independent from fire-button drag touch)
  const lookTouchIdRef = useRef<number | null>(null);
  const lastLookPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const isMouseLookDraggingRef = useRef<boolean>(false);
  const lastTouchActionRef = useRef<number>(0);

  // Active fire touch tracking (supports both main Fire & optional Left Fire button)
  const activeFireTouchesRef = useRef<Set<number>>(new Set());
  const rightFireTouchIdRef = useRef<number | null>(null);
  const lastFirePosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const maxRadius = 40;

  const getStyle = (id: TouchControlId): React.CSSProperties => {
    const cfg = layout[id];
    return {
      left: `${cfg.x}%`,
      top: `${cfg.y}%`,
      transform: `translate(-50%, -50%) scale(${cfg.scale})`,
      opacity: cfg.opacity,
    };
  };

  // Touch handlers for joystick
  const handleJoystickTouchStart = (e: React.TouchEvent) => {
    e.stopPropagation();
    const touch = e.changedTouches[0];
    if (!touch || !joystickBaseRef.current) return;

    joystickTouchIdRef.current = touch.identifier;
    updateJoystick(touch.clientX, touch.clientY);
  };

  const handleJoystickTouchMove = (e: React.TouchEvent) => {
    e.stopPropagation();
    if (joystickTouchIdRef.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i];
      if (touch.identifier === joystickTouchIdRef.current) {
        updateJoystick(touch.clientX, touch.clientY);
        break;
      }
    }
  };

  const handleJoystickTouchEnd = (e: React.TouchEvent) => {
    e.stopPropagation();
    if (joystickTouchIdRef.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joystickTouchIdRef.current) {
        joystickTouchIdRef.current = null;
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

  // Touch handlers for Look Zone (Full background behind joystick & action buttons)
  const handleLookTouchStart = (e: React.TouchEvent) => {
    lastTouchActionRef.current = performance.now();
    const touch = e.changedTouches[0];
    if (!touch) return;
    if (lookTouchIdRef.current !== null) {
      const stillActive = Array.from(e.touches).some(
        (t) => t.identifier === lookTouchIdRef.current
      );
      if (stillActive) return;
    }

    lookTouchIdRef.current = touch.identifier;
    lastLookPosRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleLookTouchMove = (e: React.TouchEvent) => {
    if (lookTouchIdRef.current === null) {
      const fallback = e.changedTouches[0];
      if (!fallback) return;
      lookTouchIdRef.current = fallback.identifier;
      lastLookPosRef.current = { x: fallback.clientX, y: fallback.clientY };
      return;
    }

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

  // Mouse-drag fallback on the look zone (so touch-screen laptops / emulators can also drag camera)
  const handleLookMouseDown = (e: React.MouseEvent) => {
    if (performance.now() - lastTouchActionRef.current < 500) return;
    if (e.button !== 0 && e.button !== 2) return;
    isMouseLookDraggingRef.current = true;
    lastLookPosRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleLookMouseMove = (e: React.MouseEvent) => {
    if (!isMouseLookDraggingRef.current) return;
    if (performance.now() - lastTouchActionRef.current < 500) return;
    const dx = e.clientX - lastLookPosRef.current.x;
    const dy = e.clientY - lastLookPosRef.current.y;
    lastLookPosRef.current = { x: e.clientX, y: e.clientY };
    onLookChange({ x: dx, y: dy });
  };

  const handleLookMouseUp = () => {
    isMouseLookDraggingRef.current = false;
  };

  const addFireTouch = (id: number) => {
    const wasEmpty = activeFireTouchesRef.current.size === 0;
    activeFireTouchesRef.current.add(id);
    if (wasEmpty) onFireChange(true);
  };

  const removeFireTouch = (id: number) => {
    activeFireTouchesRef.current.delete(id);
    if (activeFireTouchesRef.current.size === 0) onFireChange(false);
  };

  const runButtonAction = (cb: () => void, isTouch: boolean) => {
    if (isTouch) {
      lastTouchActionRef.current = performance.now();
      cb();
    } else if (performance.now() - lastTouchActionRef.current > 450) {
      cb();
    }
  };

  const currentWepCfg = WEAPON_CONFIGS[activeWeapon];

  return (
    <div
      className={`fixed inset-0 pointer-events-none select-none overflow-hidden z-10 transition-opacity duration-300 ${
        isDead ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* 1. Full-Screen Touch & Mouse Drag Look Zone (strictly behind HUD/BRHUD buttons) */}
      <div
        className="absolute inset-0 pointer-events-auto touch-none z-0"
        onTouchStart={handleLookTouchStart}
        onTouchMove={handleLookTouchMove}
        onTouchEnd={handleLookTouchEnd}
        onTouchCancel={handleLookTouchEnd}
        onMouseDown={handleLookMouseDown}
        onMouseMove={handleLookMouseMove}
        onMouseUp={handleLookMouseUp}
        onMouseLeave={handleLookMouseUp}
      />

      {/* 2. Virtual Touch Movement Joystick (hidden only while inside the airplane) */}
      {!isInPlane && (
        <div
          style={getStyle('joystick')}
          className="absolute w-28 h-28 flex items-center justify-center pointer-events-auto touch-none z-20"
          onTouchStart={handleJoystickTouchStart}
          onTouchMove={handleJoystickTouchMove}
          onTouchEnd={handleJoystickTouchEnd}
          onTouchCancel={handleJoystickTouchEnd}
        >
          <div
            ref={joystickBaseRef}
            className="relative w-28 h-28 rounded-full bg-white/10 border-2 border-white/25 flex items-center justify-center backdrop-blur-[1px]"
          >
            <div
              className="w-12 h-12 rounded-full bg-cyan-500/85 border-2 border-cyan-200 shadow-lg flex items-center justify-center"
              style={{
                transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
              }}
            >
              <div className="w-3.5 h-3.5 rounded-full bg-white/90" />
            </div>
          </div>
        </div>
      )}

      {/* Grounded combat controls (hidden while in airplane / skydiving / parachuting) */}
      {!isAirborne && (
        <>
          {/* 3. Cycle Weapon Pill */}
          <button
            style={{ ...getStyle('swap'), color: currentWepCfg.colorHex }}
            onTouchStart={(e) => {
              e.stopPropagation();
              runButtonAction(onCycleWeapon, true);
            }}
            onClick={(e) => {
              e.stopPropagation();
              runButtonAction(onCycleWeapon, false);
            }}
            className="absolute h-9 px-3 rounded-full bg-[#121624]/90 border-2 border-white/30 active:scale-95 flex items-center justify-center gap-1.5 text-[10px] font-mono font-black shadow-xl pointer-events-auto touch-none cursor-pointer z-20 whitespace-nowrap"
            aria-label="Switch Weapon"
          >
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: currentWepCfg.colorHex }}
            />
            <span>{currentWepCfg.name}</span>
          </button>

          {/* 4. Reload Button */}
          <button
            style={getStyle('reload')}
            onTouchStart={(e) => {
              e.stopPropagation();
              if (!isReloading) runButtonAction(onReload, true);
            }}
            onClick={(e) => {
              e.stopPropagation();
              if (!isReloading) runButtonAction(onReload, false);
            }}
            disabled={isReloading}
            className={`absolute w-11 h-11 rounded-full border-2 active:scale-95 flex items-center justify-center shadow-xl transition-colors pointer-events-auto touch-none cursor-pointer z-20 ${
              isReloading
                ? 'bg-yellow-500/30 border-yellow-400 text-yellow-300 ring-2 ring-yellow-400/40'
                : 'bg-[#181a24]/90 border-white/30 text-gray-100'
            }`}
            aria-label="Reload"
          >
            <RotateCcw className={`w-4 h-4 ${isReloading ? 'animate-spin text-yellow-300' : ''}`} />
          </button>

          {/* 5. ADS Button */}
          <button
            style={getStyle('ads')}
            onTouchStart={(e) => {
              e.stopPropagation();
              runButtonAction(() => onToggleAds(!isAds), true);
            }}
            onClick={(e) => {
              e.stopPropagation();
              runButtonAction(() => onToggleAds(!isAds), false);
            }}
            className={`absolute w-12 h-12 rounded-full border-2 flex items-center justify-center shadow-xl active:scale-95 transition-colors pointer-events-auto touch-none cursor-pointer z-20 ${
              isAds
                ? 'bg-cyan-500 text-black border-cyan-200'
                : 'bg-[#181a24]/90 border-white/30 text-white'
            }`}
            aria-label="Aim Down Sights"
          >
            <Target className="w-5 h-5" />
          </button>

          {/* 6. Crouch Button */}
          {onToggleCrouch && (
            <button
              style={getStyle('crouch')}
              onTouchStart={(e) => {
                e.stopPropagation();
                runButtonAction(onToggleCrouch, true);
              }}
              onClick={(e) => {
                e.stopPropagation();
                runButtonAction(onToggleCrouch, false);
              }}
              className={`absolute w-12 h-12 rounded-full border-2 active:scale-95 flex items-center justify-center shadow-xl transition-colors pointer-events-auto touch-none cursor-pointer z-20 ${
                isCrouching
                  ? 'bg-amber-400 text-black border-amber-100 ring-2 ring-amber-400/40'
                  : 'bg-[#181a24]/90 border-white/30 text-white'
              }`}
              aria-label="Crouch"
            >
              <ArrowDown className="w-5 h-5" />
            </button>
          )}

          {/* 7. Jump Button */}
          <button
            style={getStyle('jump')}
            onTouchStart={(e) => {
              e.stopPropagation();
              runButtonAction(onJump, true);
            }}
            onClick={(e) => {
              e.stopPropagation();
              runButtonAction(onJump, false);
            }}
            className="absolute w-12 h-12 rounded-full bg-white/20 border-2 border-white/45 active:scale-95 flex items-center justify-center text-white shadow-xl pointer-events-auto touch-none cursor-pointer z-20"
            aria-label="Jump"
          >
            <ArrowUp className="w-5 h-5" />
          </button>

          {/* 8. Primary Fire Button (with drag-to-look while firing) */}
          <button
            style={{
              ...getStyle('fire'),
              backgroundColor: currentWepCfg.colorHex,
              borderColor: '#FFFFFF',
            }}
            onTouchStart={(e) => {
              e.stopPropagation();
              lastTouchActionRef.current = performance.now();
              const t = e.changedTouches[0];
              if (t) {
                rightFireTouchIdRef.current = t.identifier;
                lastFirePosRef.current = { x: t.clientX, y: t.clientY };
                addFireTouch(t.identifier);
              } else {
                onFireChange(true);
              }
            }}
            onTouchMove={(e) => {
              e.stopPropagation();
              for (let i = 0; i < e.changedTouches.length; i++) {
                const t = e.changedTouches[i];
                if (
                  rightFireTouchIdRef.current === null ||
                  t.identifier === rightFireTouchIdRef.current
                ) {
                  rightFireTouchIdRef.current = t.identifier;
                  const dx = t.clientX - lastFirePosRef.current.x;
                  const dy = t.clientY - lastFirePosRef.current.y;
                  lastFirePosRef.current = { x: t.clientX, y: t.clientY };
                  onLookChange({ x: dx, y: dy });
                  break;
                }
              }
            }}
            onTouchEnd={(e) => {
              e.stopPropagation();
              for (let i = 0; i < e.changedTouches.length; i++) {
                const id = e.changedTouches[i].identifier;
                if (id === rightFireTouchIdRef.current) {
                  rightFireTouchIdRef.current = null;
                }
                removeFireTouch(id);
              }
            }}
            onTouchCancel={(e) => {
              e.stopPropagation();
              if (rightFireTouchIdRef.current !== null) {
                removeFireTouch(rightFireTouchIdRef.current);
                rightFireTouchIdRef.current = null;
              } else {
                activeFireTouchesRef.current.clear();
                onFireChange(false);
              }
            }}
            onMouseDown={(e) => {
              e.stopPropagation();
              if (performance.now() - lastTouchActionRef.current < 450) return;
              onFireChange(true);
            }}
            onMouseUp={(e) => {
              e.stopPropagation();
              if (performance.now() - lastTouchActionRef.current < 450) return;
              onFireChange(false);
            }}
            className="absolute w-20 h-20 rounded-full border-4 flex items-center justify-center shadow-2xl active:scale-95 transition-transform pointer-events-auto touch-none cursor-pointer z-20"
            aria-label="Fire"
          >
            <Crosshair className="w-9 h-9 text-black stroke-[2.5]" />
          </button>

          {/* 9. Optional Left-Side Fire Button (for 3-Finger Claw players) */}
          {controls.leftFireEnabled && (
            <button
              style={{
                ...getStyle('fireLeft'),
                backgroundColor: currentWepCfg.colorHex,
                borderColor: '#FFFFFF',
              }}
              onTouchStart={(e) => {
                e.stopPropagation();
                lastTouchActionRef.current = performance.now();
                const t = e.changedTouches[0];
                if (t) {
                  addFireTouch(t.identifier);
                } else {
                  onFireChange(true);
                }
              }}
              onTouchEnd={(e) => {
                e.stopPropagation();
                for (let i = 0; i < e.changedTouches.length; i++) {
                  removeFireTouch(e.changedTouches[i].identifier);
                }
              }}
              onTouchCancel={(e) => {
                e.stopPropagation();
                for (let i = 0; i < e.changedTouches.length; i++) {
                  removeFireTouch(e.changedTouches[i].identifier);
                }
              }}
              className="absolute w-20 h-20 rounded-full border-4 flex items-center justify-center shadow-2xl active:scale-95 transition-transform pointer-events-auto touch-none cursor-pointer z-20"
              aria-label="Fire Left"
            >
              <Crosshair className="w-9 h-9 text-black stroke-[2.5]" />
            </button>
          )}
        </>
      )}
    </div>
  );
};

