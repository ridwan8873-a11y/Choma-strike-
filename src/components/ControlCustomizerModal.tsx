import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Crosshair,
  Keyboard,
  Move,
  RotateCcw,
  Sliders,
  Smartphone,
  Target,
  X,
} from 'lucide-react';
import {
  DEFAULT_KEY_BINDINGS,
  formatKeyCode,
  getTouchPreset,
  KEY_BINDING_LABELS,
  mergeCustomControls,
  TOUCH_CONTROL_META,
} from '../game/controlsConfig';
import {
  CustomControlsConfig,
  KeyBindings,
  TouchControlId,
} from '../types/game';

interface ControlCustomizerModalProps {
  initialConfig?: CustomControlsConfig;
  initialTab?: 'touch' | 'keyboard';
  onSave: (next: CustomControlsConfig) => void;
  onClose: () => void;
}

const TOUCH_IDS: TouchControlId[] = [
  'joystick',
  'fire',
  'fireLeft',
  'jump',
  'crouch',
  'ads',
  'reload',
  'swap',
];

export const ControlCustomizerModal: React.FC<ControlCustomizerModalProps> = ({
  initialConfig,
  initialTab,
  onSave,
  onClose,
}) => {
  const isTouchDevice =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0);

  const [tab, setTab] = useState<'touch' | 'keyboard'>(
    initialTab ?? (isTouchDevice ? 'touch' : 'touch')
  );
  const [draft, setDraft] = useState<CustomControlsConfig>(() =>
    mergeCustomControls(initialConfig)
  );
  const [selectedId, setSelectedId] = useState<TouchControlId>('fire');
  const [listeningKey, setListeningKey] = useState<keyof KeyBindings | null>(null);
  const [showInspector, setShowInspector] = useState<boolean>(true);

  const stageRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef<{
    id: TouchControlId;
    pointerId: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  // Listen for keyboard key press when rebinding a PC key
  useEffect(() => {
    if (!listeningKey) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setListeningKey(null);
        return;
      }

      setDraft((prev) => {
        const nextBindings = { ...prev.keyBindings };
        const oldCode = nextBindings[listeningKey];
        // Swap if another action already uses this key
        (Object.keys(nextBindings) as (keyof KeyBindings)[]).forEach((k) => {
          if (k !== listeningKey && nextBindings[k] === e.code) {
            nextBindings[k] = oldCode;
          }
        });
        nextBindings[listeningKey] = e.code;
        return { ...prev, keyBindings: nextBindings };
      });
      setListeningKey(null);
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [listeningKey]);

  const handleControlPointerDown = (
    id: TouchControlId,
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    e.stopPropagation();
    setSelectedId(id);
    const stage = stageRef.current;
    if (!stage) return;

    const rect = stage.getBoundingClientRect();
    const layout = draft.touchLayout[id];
    const centerX = rect.left + (layout.x / 100) * rect.width;
    const centerY = rect.top + (layout.y / 100) * rect.height;

    draggingRef.current = {
      id,
      pointerId: e.pointerId,
      offsetX: e.clientX - centerX,
      offsetY: e.clientY - centerY,
    };

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = draggingRef.current;
    const stage = stageRef.current;
    if (!drag || !stage || drag.pointerId !== e.pointerId) return;

    const rect = stage.getBoundingClientRect();
    const targetX = e.clientX - drag.offsetX;
    const targetY = e.clientY - drag.offsetY;

    const pctX = Math.max(6, Math.min(94, ((targetX - rect.left) / rect.width) * 100));
    const pctY = Math.max(12, Math.min(89, ((targetY - rect.top) / rect.height) * 100));

    setDraft((prev) => ({
      ...prev,
      touchLayout: {
        ...prev.touchLayout,
        [drag.id]: {
          ...prev.touchLayout[drag.id],
          x: Math.round(pctX * 10) / 10,
          y: Math.round(pctY * 10) / 10,
        },
      },
    }));
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingRef.current && draggingRef.current.pointerId === e.pointerId) {
      draggingRef.current = null;
    }
  };

  const selectedLayout = draft.touchLayout[selectedId];

  const updateSelectedProp = (prop: 'scale' | 'opacity', val: number) => {
    setDraft((prev) => ({
      ...prev,
      touchLayout: {
        ...prev.touchLayout,
        [selectedId]: {
          ...prev.touchLayout[selectedId],
          [prop]: val,
        },
      },
    }));
  };

  const toggleLeftFire = () => {
    setDraft((prev) => {
      const nextEnabled = !prev.leftFireEnabled;
      if (!nextEnabled && selectedId === 'fireLeft') {
        setSelectedId('fire');
      } else if (nextEnabled) {
        setSelectedId('fireLeft');
      }
      return {
        ...prev,
        leftFireEnabled: nextEnabled,
        touchLayout: {
          ...prev.touchLayout,
          fireLeft: {
            ...prev.touchLayout.fireLeft,
            visible: nextEnabled,
          },
        },
      };
    });
  };

  const applyPreset = (preset: 'default' | 'claw3' | 'swapped') => {
    const next = getTouchPreset(preset, draft.keyBindings);
    setDraft(next);
    if (!next.leftFireEnabled && selectedId === 'fireLeft') {
      setSelectedId('fire');
    }
  };

  const renderControlPreview = (id: TouchControlId) => {
    const isSelected = selectedId === id;
    const baseRing = isSelected
      ? 'ring-4 ring-[#facc15] shadow-[0_0_20px_rgba(250,204,21,0.75)]'
      : 'ring-1 ring-white/30';

    switch (id) {
      case 'joystick':
        return (
          <div
            className={`w-28 h-28 rounded-full bg-white/15 border-2 border-white/40 flex items-center justify-center ${baseRing}`}
          >
            <div className="w-12 h-12 rounded-full bg-cyan-500/90 border-2 border-cyan-100 flex items-center justify-center">
              <Move className="w-5 h-5 text-white" />
            </div>
          </div>
        );
      case 'fire':
      case 'fireLeft':
        return (
          <div
            className={`w-20 h-20 rounded-full border-4 border-white bg-[#00E5FF] flex flex-col items-center justify-center ${baseRing}`}
          >
            <Crosshair className="w-8 h-8 text-black stroke-[2.5]" />
            <span className="text-[8px] font-black text-black uppercase leading-none mt-0.5">
              {id === 'fireLeft' ? 'TEMBAK 2' : 'TEMBAK'}
            </span>
          </div>
        );
      case 'jump':
        return (
          <div
            className={`w-13 h-13 rounded-full bg-white/25 border-2 border-white/60 flex flex-col items-center justify-center text-white ${baseRing}`}
          >
            <ArrowUp className="w-5 h-5" />
            <span className="text-[7px] font-black uppercase leading-none">LOMPAT</span>
          </div>
        );
      case 'crouch':
        return (
          <div
            className={`w-12 h-12 rounded-full bg-[#181a24]/90 border-2 border-white/45 flex flex-col items-center justify-center text-white ${baseRing}`}
          >
            <ArrowDown className="w-4 h-4" />
            <span className="text-[7px] font-black uppercase leading-none">JONGKOK</span>
          </div>
        );
      case 'ads':
        return (
          <div
            className={`w-11 h-11 rounded-full bg-[#181a24]/90 border-2 border-cyan-300/70 flex flex-col items-center justify-center text-cyan-300 ${baseRing}`}
          >
            <Target className="w-4 h-4" />
            <span className="text-[7px] font-black uppercase leading-none">BIDIK</span>
          </div>
        );
      case 'reload':
        return (
          <div
            className={`w-11 h-11 rounded-full bg-[#181a24]/90 border-2 border-white/45 flex flex-col items-center justify-center text-gray-100 ${baseRing}`}
          >
            <RotateCcw className="w-4 h-4" />
            <span className="text-[7px] font-black uppercase leading-none">RELOAD</span>
          </div>
        );
      case 'swap':
        return (
          <div
            className={`w-11 h-11 rounded-full bg-[#181a24]/90 border-2 border-amber-300/60 flex flex-col items-center justify-center text-[#fde047] ${baseRing}`}
          >
            <span className="text-[9px] font-black leading-none">RIF</span>
            <span className="text-[7px] font-bold uppercase leading-none mt-0.5">GANTI</span>
          </div>
        );
    }
  };

  return (
    <div className="fixed inset-0 z-[70] bg-[#0b132b]/95 backdrop-blur-md flex flex-col select-none text-white font-sans overflow-hidden">
      {/* Top Toolbar */}
      <div className="bg-[#162854] border-b border-white/15 px-2.5 py-2 sm:px-4 flex flex-wrap items-center justify-between gap-2 shrink-0 z-30">
        {/* Left: Title & Tabs */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 bg-[#0f1d3d] p-1 rounded-xl border border-white/15">
            <button
              onClick={() => setTab('touch')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all ${
                tab === 'touch'
                  ? 'bg-[#facc15] text-slate-900 shadow'
                  : 'text-sky-200 hover:text-white'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Layout HP</span>
            </button>
            <button
              onClick={() => setTab('keyboard')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all ${
                tab === 'keyboard'
                  ? 'bg-[#facc15] text-slate-900 shadow'
                  : 'text-sky-200 hover:text-white'
              }`}
            >
              <Keyboard className="w-3.5 h-3.5" />
              <span>Keyboard PC</span>
            </button>
          </div>

          {tab === 'touch' && (
            <button
              onClick={() => setShowInspector((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border flex items-center gap-1 cursor-pointer ${
                showInspector
                  ? 'bg-cyan-500/20 border-cyan-300 text-cyan-200'
                  : 'bg-white/10 border-white/20 text-slate-200'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Atur Ukuran</span>
            </button>
          )}
        </div>

        {/* Right: Presets + Reset + Save + Close */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {tab === 'touch' && (
            <div className="hidden md:flex items-center gap-1 mr-1">
              <button
                onClick={() => applyPreset('default')}
                className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-bold cursor-pointer"
              >
                2-Jari
              </button>
              <button
                onClick={() => applyPreset('claw3')}
                className="px-2.5 py-1.5 rounded-lg bg-purple-500/30 hover:bg-purple-500/50 border border-purple-300/40 text-[11px] font-bold cursor-pointer"
              >
                3-Jari Claw
              </button>
              <button
                onClick={() => applyPreset('swapped')}
                className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-bold cursor-pointer"
              >
                Kidal
              </button>
            </div>
          )}

          <button
            onClick={() => {
              if (tab === 'touch') {
                applyPreset('default');
              } else {
                setDraft((prev) => ({
                  ...prev,
                  keyBindings: { ...DEFAULT_KEY_BINDINGS },
                }));
              }
            }}
            className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-[11px] sm:text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>

          <button
            onClick={() => onSave(draft)}
            className="px-3 py-1.5 rounded-xl bg-gradient-to-b from-[#4ade80] to-[#16a34a] hover:from-[#86efac] hover:to-[#22c55e] border border-emerald-200 text-white text-[11px] sm:text-xs font-black flex items-center gap-1 shadow cursor-pointer"
          >
            <Check className="w-4 h-4" strokeWidth={3} />
            <span>Simpan</span>
          </button>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-white/10 hover:bg-red-500/40 border border-white/20 flex items-center justify-center cursor-pointer"
            title="Batal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* TAB 1: TOUCH HUD VISUAL EDITOR */}
      {tab === 'touch' && (
        <div
          ref={stageRef}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onPointerCancel={handleStagePointerUp}
          className="relative flex-1 w-full overflow-hidden touch-none"
          style={{
            background:
              'radial-gradient(circle at 50% 42%, rgba(56,189,248,0.22), rgba(15,23,42,0.96) 72%)',
          }}
        >
          {/* Subtle Alignment Grid & Center Crosshair Preview */}
          <div
            className="absolute inset-0 pointer-events-none opacity-20"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(255,255,255,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.18) 1px, transparent 1px)',
              backgroundSize: '10% 10%',
            }}
          />
          <div className="absolute left-1/2 top-0 bottom-0 w-px bg-cyan-300/25 pointer-events-none" />
          <div className="absolute top-1/2 left-0 right-0 h-px bg-cyan-300/25 pointer-events-none" />

          {/* Simulated Center Crosshair */}
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none opacity-50">
            <div className="w-6 h-6 border-2 border-cyan-300 rounded-full flex items-center justify-center">
              <div className="w-1 h-1 bg-cyan-300 rounded-full" />
            </div>
          </div>

          {/* Floating Inspector Panel (top center, compact for phone landscape) */}
          {showInspector && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute top-2 left-1/2 -translate-x-1/2 z-30 w-[94vw] max-w-xl bg-[#11224d]/92 border-2 border-[#3b66b5] rounded-2xl px-3 py-2 shadow-2xl backdrop-blur-md flex flex-col gap-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-black text-[#fde047] truncate">
                  Terpilih: {TOUCH_CONTROL_META[selectedId].label}
                </div>

                <div className="flex items-center gap-1.5">
                  {/* Mobile preset buttons */}
                  <div className="flex md:hidden items-center gap-1">
                    <button
                      onClick={() => applyPreset('default')}
                      className="px-2 py-1 rounded bg-white/10 text-[10px] font-bold cursor-pointer"
                    >
                      2-Jari
                    </button>
                    <button
                      onClick={() => applyPreset('claw3')}
                      className="px-2 py-1 rounded bg-purple-500/35 text-[10px] font-bold cursor-pointer"
                    >
                      3-Jari
                    </button>
                    <button
                      onClick={() => applyPreset('swapped')}
                      className="px-2 py-1 rounded bg-white/10 text-[10px] font-bold cursor-pointer"
                    >
                      Kidal
                    </button>
                  </div>

                  <button
                    onClick={toggleLeftFire}
                    className={`px-2 py-1 rounded-lg text-[10px] font-black border cursor-pointer ${
                      draft.leftFireEnabled
                        ? 'bg-emerald-500/30 border-emerald-300 text-emerald-100'
                        : 'bg-white/10 border-white/20 text-slate-200'
                    }`}
                  >
                    {draft.leftFireEnabled ? 'Tembak Kiri: ON' : '+ Tembak Kiri'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-[11px]">
                <label className="flex flex-col gap-0.5">
                  <div className="flex justify-between text-sky-100 font-bold">
                    <span>Ukuran</span>
                    <span className="text-[#fde047] tabular-nums">
                      {Math.round(selectedLayout.scale * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.65"
                    max="1.55"
                    step="0.05"
                    value={selectedLayout.scale}
                    onChange={(e) =>
                      updateSelectedProp('scale', parseFloat(e.target.value))
                    }
                    className="w-full accent-[#facc15]"
                  />
                </label>

                <label className="flex flex-col gap-0.5">
                  <div className="flex justify-between text-sky-100 font-bold">
                    <span>Transparansi</span>
                    <span className="text-[#fde047] tabular-nums">
                      {Math.round(selectedLayout.opacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.35"
                    max="1.0"
                    step="0.05"
                    value={selectedLayout.opacity}
                    onChange={(e) =>
                      updateSelectedProp('opacity', parseFloat(e.target.value))
                    }
                    className="w-full accent-[#facc15]"
                  />
                </label>
              </div>
            </div>
          )}

          {/* Drag Hint */}
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 pointer-events-none bg-black/50 border border-white/15 rounded-full px-3 py-1 text-[10px] sm:text-xs font-bold text-sky-100 whitespace-nowrap z-10">
            Geser tombol ke posisi mana saja, lalu tekan Simpan
          </div>

          {/* Draggable Touch Widgets */}
          {TOUCH_IDS.map((id) => {
            if (id === 'fireLeft' && !draft.leftFireEnabled) return null;
            const layout = draft.touchLayout[id];
            return (
              <div
                key={id}
                onPointerDown={(e) => handleControlPointerDown(id, e)}
                style={{
                  left: `${layout.x}%`,
                  top: `${layout.y}%`,
                  transform: `translate(-50%, -50%) scale(${layout.scale})`,
                  opacity: layout.opacity,
                }}
                className="absolute cursor-grab active:cursor-grabbing z-20 touch-none"
              >
                {renderControlPreview(id)}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: KEYBOARD BINDINGS EDITOR */}
      {tab === 'keyboard' && (
        <div className="flex-1 overflow-y-auto p-3 sm:p-6">
          <div className="max-w-3xl mx-auto bg-[#12224f]/90 border-2 border-[#3b66b5] rounded-2xl p-4 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base sm:text-lg font-black text-white">
                  ATUR TOMBOL KEYBOARD (PC)
                </h3>
                <p className="text-xs text-sky-200">
                  Klik tombol di sebelah kanan lalu tekan tombol keyboard baru yang diinginkan.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {KEY_BINDING_LABELS.map(({ key, label }) => {
                const isListening = listeningKey === key;
                const code = draft.keyBindings[key];
                return (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-3 bg-black/35 border border-white/15 rounded-xl px-3.5 py-2.5"
                  >
                    <span className="text-xs sm:text-sm font-bold text-slate-100">
                      {label}
                    </span>
                    <button
                      onClick={() => setListeningKey(isListening ? null : key)}
                      className={`min-w-[96px] px-3 py-1.5 rounded-lg font-mono text-xs font-black border transition-all cursor-pointer ${
                        isListening
                          ? 'bg-[#facc15] text-slate-900 border-white animate-pulse'
                          : 'bg-[#1e3a8a] hover:bg-[#2563eb] text-cyan-200 border-sky-300/40'
                      }`}
                    >
                      {isListening ? 'Tekan Key...' : formatKeyCode(code)}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
