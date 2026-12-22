import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  Crosshair,
  Gamepad2,
  Globe,
  Maximize2,
  Monitor,
  RotateCcw,
  Save,
  Shield,
  Sliders,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { soundEngine } from '../audio/SoundEngine';
import { getTouchPreset, mergeCustomControls } from '../game/controlsConfig';
import {
  clampSettingsForDevice,
  detectDeviceCapabilities,
  getPresetSettings,
} from '../game/hardwareProfile';
import { t } from '../game/localization';
import {
  FpsLimit,
  GameSettings,
  GraphicsPreset,
  LanguageCode,
  ShadowQuality,
  TextureQuality,
  TouchControlId,
} from '../types/game';
import { ControlCustomizerModal } from './ControlCustomizerModal';

type SettingsCategory =
  | 'graphics'
  | 'controls'
  | 'sensitivity'
  | 'audio'
  | 'gameplay'
  | 'language';

interface SettingsScreenProps {
  settings: GameSettings;
  defaultSettings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onBack: () => void;
  isMuted: boolean;
  onToggleMute?: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  defaultSettings,
  onUpdateSettings,
  onBack,
  isMuted,
  onToggleMute,
}) => {
  const [activeCategory, setActiveCategory] = useState<SettingsCategory>('graphics');
  const [draft, setDraft] = useState<GameSettings>(() => ({
    ...settings,
    isMuted: settings.isMuted ?? isMuted,
    customControls: mergeCustomControls(settings.customControls),
  }));
  const [showHudCustomizer, setShowHudCustomizer] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const caps = useMemo(() => detectDeviceCapabilities(), []);

  useEffect(() => {
    setDraft((prev) => ({
      ...prev,
      ...settings,
      isMuted: settings.isMuted ?? isMuted,
      customControls: mergeCustomControls(settings.customControls),
    }));
  }, [settings, isMuted]);

  const lang: LanguageCode = draft.language || 'en';

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 1800);
  };

  const applyDraft = (kind: 'apply' | 'save') => {
    soundEngine.playUiClick();
    const safe = clampSettingsForDevice(draft);
    setDraft(safe);
    onUpdateSettings(safe);
    triggerToast(kind === 'save' ? t(safe.language, 'savedToast') : t(safe.language, 'appliedToast'));
  };

  const handleConfirmResetAll = () => {
    soundEngine.playUiClick();
    const restored = clampSettingsForDevice({
      ...defaultSettings,
      customControls: mergeCustomControls(defaultSettings.customControls),
    });
    setDraft(restored);
    onUpdateSettings(restored);
    setShowResetConfirm(false);
    triggerToast(t(restored.language, 'savedToast'));
  };

  const toggleFullscreen = () => {
    soundEngine.playUiClick();
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else if (document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  };

  const updateTouchControl = (
    id: TouchControlId,
    field: 'x' | 'y' | 'scale',
    value: number
  ) => {
    const merged = mergeCustomControls(draft.customControls);
    const prevBtn = merged.touchLayout[id];
    const nextMerged = {
      ...merged,
      touchLayout: {
        ...merged.touchLayout,
        [id]: {
          ...prevBtn,
          [field]: value,
        },
      },
    };
    setDraft((d) => ({ ...d, customControls: nextMerged }));
  };

  const previewAudio = (next: GameSettings) => {
    soundEngine.setAudioSettings({
      masterVolume: next.masterVolume,
      musicVolume: next.musicVolume,
      sfxVolume: next.sfxVolume,
      weaponVolume: next.weaponVolume,
      uiVolume: next.uiVolume,
      isMuted: next.isMuted,
    });
  };

  const categories: {
    id: SettingsCategory;
    label: string;
    icon: React.FC<{ className?: string }>;
  }[] = [
    { id: 'graphics', label: t(lang, 'catGraphics'), icon: Monitor },
    { id: 'controls', label: t(lang, 'catControls'), icon: Gamepad2 },
    { id: 'sensitivity', label: t(lang, 'catSensitivity'), icon: Crosshair },
    { id: 'audio', label: t(lang, 'catAudio'), icon: Volume2 },
    { id: 'gameplay', label: t(lang, 'catGameplay'), icon: Shield },
    { id: 'language', label: t(lang, 'catLanguage'), icon: Globe },
  ];

  const mergedControls = mergeCustomControls(draft.customControls);
  const tl = mergedControls.touchLayout;

  const renderToggleRow = (
    title: string,
    desc: string,
    checked: boolean,
    onChange: (nextVal: boolean) => void
  ) => (
    <label className="flex items-center justify-between gap-3 bg-[#0b1633]/85 border-2 border-white/15 hover:border-[#38bdf8]/45 rounded-xl p-3.5 cursor-pointer transition-colors">
      <div className="min-w-0">
        <div className="text-xs sm:text-sm font-black uppercase text-white">{title}</div>
        <div className="text-[11px] text-sky-200/80 leading-snug mt-0.5">{desc}</div>
      </div>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          soundEngine.playUiClick();
          onChange(!checked);
        }}
        className={`w-16 py-1.5 rounded-xl font-black text-xs uppercase border-2 shrink-0 transition-all cursor-pointer ${
          checked
            ? 'bg-gradient-to-b from-[#38bdf8] to-[#0284c7] border-cyan-200 text-white shadow-[0_2px_0_#075985]'
            : 'bg-[#162d5c] border-white/20 text-slate-300'
        }`}
      >
        {checked ? t(lang, 'on') : t(lang, 'off')}
      </button>
    </label>
  );

  const renderSlider = (
    label: string,
    display: string,
    min: number,
    max: number,
    step: number,
    value: number,
    onChange: (v: number) => void
  ) => (
    <div className="bg-[#0b1633]/85 border border-white/15 rounded-xl p-3">
      <div className="flex items-center justify-between text-xs font-black text-sky-100 mb-1.5">
        <span className="uppercase">{label}</span>
        <span className="text-[#fde047] font-mono tabular-nums">{display}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-[#facc15] cursor-pointer"
      />
    </div>
  );

  const renderPositionCard = (
    title: string,
    id: TouchControlId
  ) => {
    const item = tl[id];
    return (
      <div className="bg-[#0b1633]/85 border border-white/15 rounded-xl p-3 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-black uppercase text-white">{title}</span>
          <span className="text-[11px] font-mono font-bold text-[#38bdf8]">
            X:{Math.round(item.x)}% · Y:{Math.round(item.y)}%
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="text-[10px] font-bold text-sky-200 mb-0.5">
              {t(lang, 'horizontalX')}
            </div>
            <input
              type="range"
              min="5"
              max="95"
              step="1"
              value={Math.round(item.x)}
              onChange={(e) => updateTouchControl(id, 'x', parseInt(e.target.value, 10))}
              className="w-full accent-[#38bdf8]"
            />
          </div>
          <div>
            <div className="text-[10px] font-bold text-sky-200 mb-0.5">
              {t(lang, 'verticalY')}
            </div>
            <input
              type="range"
              min="15"
              max="92"
              step="1"
              value={Math.round(item.y)}
              onChange={(e) => updateTouchControl(id, 'y', parseInt(e.target.value, 10))}
              className="w-full accent-[#facc15]"
            />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="relative z-10 w-full h-full flex flex-col safe-screen-pad overflow-hidden select-none">
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 shrink-0 max-w-5xl mx-auto w-full">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              soundEngine.playUiClick();
              onBack();
            }}
            className="w-10 h-10 rounded-xl bg-gradient-to-b from-[#254988] to-[#162d5c] hover:brightness-110 border-2 border-white/30 flex items-center justify-center shadow-[0_3px_0_#0b1633] active:translate-y-0.5 transition-all cursor-pointer"
          >
            <ChevronLeft className="w-6 h-6 text-white" strokeWidth={3} />
          </button>

          <div className="bg-gradient-to-b from-[#1e3a6d] to-[#12264d] border-2 border-[#38bdf8]/50 rounded-xl px-5 py-1.5 -skew-x-12 shadow-lg">
            <h2 className="skew-x-12 text-lg sm:text-xl font-black uppercase text-white">
              {t(lang, 'settingsTitle')}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {toastMsg && (
            <div className="px-3 py-1.5 rounded-xl bg-emerald-500/90 border border-emerald-200 text-white text-xs font-black uppercase flex items-center gap-1.5 shadow-lg animate-fadeIn">
              <Check className="w-3.5 h-3.5" strokeWidth={3} />
              <span>{toastMsg}</span>
            </div>
          )}

          {onToggleMute && (
            <button
              onClick={() => {
                soundEngine.playUiClick();
                onToggleMute();
              }}
              className="px-3 h-10 rounded-xl bg-[#162d5c] hover:bg-[#1f4082] border-2 border-white/25 flex items-center gap-2 cursor-pointer text-xs font-black uppercase text-white"
            >
              {draft.isMuted || isMuted ? (
                <VolumeX className="w-4 h-4 text-red-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#38bdf8]" />
              )}
              <span className="hidden sm:inline">
                {draft.isMuted || isMuted ? 'MUTED' : 'AUDIO ON'}
              </span>
            </button>
          )}

          <button
            onClick={toggleFullscreen}
            className="w-10 h-10 rounded-xl bg-[#162d5c] hover:bg-[#1f4082] border-2 border-white/25 flex items-center justify-center cursor-pointer"
            title="Fullscreen"
          >
            <Maximize2 className="w-5 h-5 text-white" />
          </button>
        </div>
      </div>

      {/* MAIN TWO-PANE SETTINGS LAYOUT */}
      <div className="flex-1 min-h-0 max-w-5xl w-full mx-auto grid grid-cols-1 md:grid-cols-12 gap-2.5 overflow-hidden">
        {/* LEFT CATEGORY RAIL */}
        <div className="md:col-span-3 bg-[#112446]/94 border-2 border-white/25 rounded-2xl p-2 flex md:flex-col gap-1.5 overflow-x-auto md:overflow-y-auto shrink-0 backdrop-blur-md shadow-xl">
          {categories.map((cat) => {
            const Icon = cat.icon;
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => {
                  soundEngine.playUiClick();
                  setActiveCategory(cat.id);
                }}
                className={`px-3 py-2.5 rounded-xl font-black text-xs uppercase tracking-wide flex items-center gap-2.5 transition-all cursor-pointer shrink-0 ${
                  active
                    ? 'bg-gradient-to-b from-[#fde047] to-[#facc15] border-2 border-[#fef9c3] text-slate-950 shadow-[0_3px_0_#b45309]'
                    : 'bg-[#162d5c] hover:bg-[#1f3e7d] border-2 border-white/15 text-sky-100'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-slate-950' : 'text-[#38bdf8]'}`} />
                <span className="whitespace-nowrap">{cat.label}</span>
              </button>
            );
          })}
        </div>

        {/* RIGHT SETTINGS PANEL */}
        <div className="md:col-span-9 bg-[#112446]/94 border-2 border-white/25 rounded-2xl p-3.5 sm:p-5 overflow-y-auto backdrop-blur-md shadow-2xl space-y-3.5">
          {/* 1. GRAPHICS */}
          {activeCategory === 'graphics' && (
            <div className="space-y-3.5">
              <div>
                <div className="text-xs font-black uppercase text-sky-200 mb-2">
                  {t(lang, 'qualityPreset')}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['low', 'medium', 'high', 'ultra'] as GraphicsPreset[]).map((preset) => {
                    const active = draft.graphicsQuality === preset;
                    const disabled = preset === 'ultra' && !caps.supportsUltra;
                    return (
                      <button
                        key={preset}
                        disabled={disabled}
                        onClick={() => {
                          soundEngine.playUiClick();
                          const presetVals = getPresetSettings(preset, caps);
                          setDraft((d) => ({ ...d, ...presetVals }));
                        }}
                        className={`py-2.5 px-3 rounded-xl border-2 font-black text-xs uppercase transition-all cursor-pointer ${
                          disabled
                            ? 'bg-slate-900/70 border-white/10 text-slate-500 cursor-not-allowed'
                            : active
                              ? 'bg-gradient-to-b from-[#fde047] to-[#facc15] border-[#fef9c3] text-slate-950 shadow-[0_3px_0_#b45309]'
                              : 'bg-[#0b1633] border-white/20 text-white hover:border-[#38bdf8]/60'
                        }`}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>
                {!caps.supportsUltra && (
                  <p className="text-[11px] text-amber-300 mt-1.5 font-bold">
                    {t(lang, 'ultraNotSupported')}
                  </p>
                )}
              </div>

              {renderSlider(
                t(lang, 'resolutionScale'),
                `${Math.round(draft.resolutionScale * 100)}%`,
                0.5,
                1.25,
                0.05,
                draft.resolutionScale,
                (v) => setDraft((d) => ({ ...d, resolutionScale: v }))
              )}

              <div>
                <div className="text-xs font-black uppercase text-sky-200 mb-2">
                  {t(lang, 'shadowQuality')}
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {(['off', 'low', 'medium', 'high'] as ShadowQuality[]).map((sq) => (
                    <button
                      key={sq}
                      onClick={() => {
                        soundEngine.playUiClick();
                        setDraft((d) => ({ ...d, shadowQuality: sq }));
                      }}
                      className={`py-2 rounded-xl border-2 font-black text-xs uppercase cursor-pointer transition-all ${
                        draft.shadowQuality === sq
                          ? 'bg-[#1d8cff] border-[#7cc4ff] text-white'
                          : 'bg-[#0b1633] border-white/15 text-sky-200 hover:border-white/40'
                      }`}
                    >
                      {sq}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-black uppercase text-sky-200 mb-2">
                  {t(lang, 'textureQuality')}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['low', 'medium', 'high'] as TextureQuality[]).map((tq) => (
                    <button
                      key={tq}
                      onClick={() => {
                        soundEngine.playUiClick();
                        setDraft((d) => ({ ...d, textureQuality: tq }));
                      }}
                      className={`py-2 rounded-xl border-2 font-black text-xs uppercase cursor-pointer transition-all ${
                        draft.textureQuality === tq
                          ? 'bg-[#1d8cff] border-[#7cc4ff] text-white'
                          : 'bg-[#0b1633] border-white/15 text-sky-200 hover:border-white/40'
                      }`}
                    >
                      {tq}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {renderToggleRow(
                  t(lang, 'antiAliasing'),
                  'MSAA smooth edges',
                  draft.antiAliasing,
                  (v) => setDraft((d) => ({ ...d, antiAliasing: v }))
                )}
                {renderToggleRow(
                  t(lang, 'vsync'),
                  caps.supportsVsync ? 'Display refresh sync' : 'Not supported',
                  draft.vsync,
                  (v) => caps.supportsVsync && setDraft((d) => ({ ...d, vsync: v }))
                )}
              </div>

              <div>
                <div className="text-xs font-black uppercase text-sky-200 mb-2">
                  {t(lang, 'fpsLimit')}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {([30, 60, 90] as FpsLimit[]).map((fps) => {
                    const disabled = fps === 90 && caps.maxSupportedFps < 90;
                    return (
                      <button
                        key={fps}
                        disabled={disabled}
                        onClick={() => {
                          soundEngine.playUiClick();
                          setDraft((d) => ({ ...d, fpsLimit: fps }));
                        }}
                        className={`py-2.5 rounded-xl border-2 font-black text-xs uppercase transition-all cursor-pointer ${
                          disabled
                            ? 'bg-slate-900/70 border-white/10 text-slate-500 cursor-not-allowed'
                            : draft.fpsLimit === fps
                              ? 'bg-gradient-to-b from-[#38bdf8] to-[#0284c7] border-cyan-200 text-white'
                              : 'bg-[#0b1633] border-white/15 text-sky-200 hover:border-white/40'
                        }`}
                      >
                        {fps} FPS
                      </button>
                    );
                  })}
                </div>
                {caps.maxSupportedFps < 90 && (
                  <p className="text-[11px] text-sky-300/80 mt-1.5">
                    {t(lang, 'fps90NotSupported')}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* 2. CONTROLS */}
          {activeCategory === 'controls' && (
            <div className="space-y-3">
              <div className="bg-gradient-to-r from-[#1a3a7a] to-[#0f2452] border-2 border-[#fde047]/55 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-black uppercase text-[#fde047]">
                    {t(lang, 'customizeHud')}
                  </div>
                  <div className="text-xs text-sky-100/90 mt-0.5">
                    {t(lang, 'customizeHudDesc')}
                  </div>
                </div>
                <button
                  onClick={() => {
                    soundEngine.playUiClick();
                    setShowHudCustomizer(true);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-b from-[#fde047] to-[#facc15] hover:brightness-105 border-2 border-[#fef9c3] text-slate-950 font-black text-xs uppercase flex items-center justify-center gap-2 shadow-[0_3px_0_#b45309] shrink-0 cursor-pointer"
                >
                  <Sliders className="w-4 h-4" />
                  <span>{t(lang, 'customizeHud')}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {renderSlider(
                  t(lang, 'joystickSize'),
                  `${Math.round(tl.joystick.scale * 100)}%`,
                  0.65,
                  1.6,
                  0.05,
                  tl.joystick.scale,
                  (v) => updateTouchControl('joystick', 'scale', v)
                )}
                {renderSlider(
                  t(lang, 'fireButtonSize'),
                  `${Math.round(tl.fire.scale * 100)}%`,
                  0.65,
                  1.6,
                  0.05,
                  tl.fire.scale,
                  (v) => updateTouchControl('fire', 'scale', v)
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {renderPositionCard(t(lang, 'joystickPos'), 'joystick')}
                {renderPositionCard(t(lang, 'adsButtonPos'), 'ads')}
                {renderPositionCard(t(lang, 'jumpButtonPos'), 'jump')}
                {renderPositionCard(t(lang, 'crouchButtonPos'), 'crouch')}
                {renderPositionCard(t(lang, 'reloadButtonPos'), 'reload')}
              </div>
            </div>
          )}

          {/* 3. SENSITIVITY */}
          {activeCategory === 'sensitivity' && (
            <div className="space-y-3">
              {renderSlider(
                t(lang, 'cameraSensTouch'),
                draft.touchSensitivity.toFixed(1),
                0.5,
                4.0,
                0.1,
                draft.touchSensitivity,
                (v) => setDraft((d) => ({ ...d, touchSensitivity: v }))
              )}
              {renderSlider(
                t(lang, 'cameraSensMouse'),
                draft.mouseSensitivity.toFixed(1),
                0.5,
                4.0,
                0.1,
                draft.mouseSensitivity,
                (v) => setDraft((d) => ({ ...d, mouseSensitivity: v }))
              )}
              {renderSlider(
                t(lang, 'adsSens'),
                `${draft.adsSensitivity.toFixed(2)}×`,
                0.2,
                2.0,
                0.05,
                draft.adsSensitivity,
                (v) => setDraft((d) => ({ ...d, adsSensitivity: v }))
              )}
              {renderSlider(
                t(lang, 'scopeSens'),
                `${draft.scopeSensitivity.toFixed(2)}×`,
                0.15,
                1.8,
                0.05,
                draft.scopeSensitivity,
                (v) => setDraft((d) => ({ ...d, scopeSensitivity: v }))
              )}
              {renderSlider(
                t(lang, 'verticalSens'),
                `${draft.verticalSensitivity.toFixed(2)}×`,
                0.4,
                2.0,
                0.05,
                draft.verticalSensitivity,
                (v) => setDraft((d) => ({ ...d, verticalSensitivity: v }))
              )}
              {renderSlider(
                t(lang, 'fovLabel'),
                `${draft.fov}°`,
                60,
                105,
                1,
                draft.fov,
                (v) => setDraft((d) => ({ ...d, fov: v }))
              )}
              {renderSlider(
                t(lang, 'cameraTilt'),
                `${Math.round((draft.cameraTiltAmount ?? 1.0) * 100)}%`,
                0,
                2.0,
                0.1,
                draft.cameraTiltAmount ?? 1.0,
                (v) => setDraft((d) => ({ ...d, cameraTiltAmount: v }))
              )}

              <button
                onClick={() => {
                  soundEngine.playUiClick();
                  setDraft((d) => ({
                    ...d,
                    touchSensitivity: defaultSettings.touchSensitivity,
                    mouseSensitivity: defaultSettings.mouseSensitivity,
                    adsSensitivity: defaultSettings.adsSensitivity,
                    scopeSensitivity: defaultSettings.scopeSensitivity,
                    verticalSensitivity: defaultSettings.verticalSensitivity,
                    fov: defaultSettings.fov,
                    cameraTiltAmount: defaultSettings.cameraTiltAmount,
                  }));
                  triggerToast(t(lang, 'appliedToast'));
                }}
                className="w-full py-2.5 rounded-xl bg-[#162d5c] hover:bg-[#1f3e7d] border-2 border-white/20 text-sky-100 font-black text-xs uppercase flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{t(lang, 'resetSensitivity')}</span>
              </button>
            </div>
          )}

          {/* 4. AUDIO */}
          {activeCategory === 'audio' && (
            <div className="space-y-3">
              {renderSlider(
                t(lang, 'masterVolume'),
                `${Math.round(draft.masterVolume * 100)}%`,
                0,
                1,
                0.05,
                draft.masterVolume,
                (v) => {
                  const next = { ...draft, masterVolume: v };
                  setDraft(next);
                  previewAudio(next);
                }
              )}
              {renderSlider(
                t(lang, 'musicVolume'),
                `${Math.round(draft.musicVolume * 100)}%`,
                0,
                1,
                0.05,
                draft.musicVolume,
                (v) => {
                  const next = { ...draft, musicVolume: v };
                  setDraft(next);
                  previewAudio(next);
                }
              )}
              {renderSlider(
                t(lang, 'sfxVolume'),
                `${Math.round(draft.sfxVolume * 100)}%`,
                0,
                1,
                0.05,
                draft.sfxVolume,
                (v) => {
                  const next = { ...draft, sfxVolume: v };
                  setDraft(next);
                  previewAudio(next);
                }
              )}
              {renderSlider(
                t(lang, 'weaponVolume'),
                `${Math.round(draft.weaponVolume * 100)}%`,
                0,
                1,
                0.05,
                draft.weaponVolume,
                (v) => {
                  const next = { ...draft, weaponVolume: v };
                  setDraft(next);
                  previewAudio(next);
                }
              )}
              {renderSlider(
                t(lang, 'uiVolume'),
                `${Math.round(draft.uiVolume * 100)}%`,
                0,
                1,
                0.05,
                draft.uiVolume,
                (v) => {
                  const next = { ...draft, uiVolume: v };
                  setDraft(next);
                  previewAudio(next);
                }
              )}

              <button
                onClick={() => {
                  const nextMuted = !(draft.isMuted ?? isMuted);
                  const next = { ...draft, isMuted: nextMuted };
                  setDraft(next);
                  previewAudio(next);
                  if (!nextMuted) soundEngine.playUiClick();
                }}
                className={`w-full py-3 rounded-xl border-2 font-black text-xs uppercase flex items-center justify-center gap-2 cursor-pointer transition-all ${
                  draft.isMuted
                    ? 'bg-red-500/25 border-red-400 text-red-200'
                    : 'bg-[#162d5c] border-white/25 text-white hover:bg-[#1f3e7d]'
                }`}
              >
                {draft.isMuted ? (
                  <>
                    <VolumeX className="w-4 h-4" />
                    <span>{t(lang, 'unmuteAll')}</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4 text-[#fde047]" />
                    <span>{t(lang, 'muteAll')}</span>
                  </>
                )}
              </button>
            </div>
          )}

          {/* 5. GAMEPLAY */}
          {activeCategory === 'gameplay' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {renderToggleRow(
                t(lang, 'aimAssist'),
                t(lang, 'aimAssistDesc'),
                draft.mobileAutoAim ?? true,
                (v) => setDraft((d) => ({ ...d, mobileAutoAim: v }))
              )}
              {renderToggleRow(
                t(lang, 'autoReload'),
                t(lang, 'autoReloadDesc'),
                draft.autoReload,
                (v) => setDraft((d) => ({ ...d, autoReload: v }))
              )}
              {renderToggleRow(
                t(lang, 'hitMarker'),
                t(lang, 'hitMarkerDesc'),
                draft.showHitMarker,
                (v) => setDraft((d) => ({ ...d, showHitMarker: v }))
              )}
              {renderToggleRow(
                t(lang, 'damageNumbers'),
                t(lang, 'damageNumbersDesc'),
                draft.showDamageNumbers,
                (v) => setDraft((d) => ({ ...d, showDamageNumbers: v }))
              )}
              {renderToggleRow(
                t(lang, 'showFps'),
                t(lang, 'showFpsDesc'),
                draft.showFps,
                (v) => setDraft((d) => ({ ...d, showFps: v }))
              )}
              {renderToggleRow(
                t(lang, 'showKillFeed'),
                t(lang, 'showKillFeedDesc'),
                draft.showKillFeed,
                (v) => setDraft((d) => ({ ...d, showKillFeed: v }))
              )}
              {renderToggleRow(
                t(lang, 'leftHandedMode'),
                t(lang, 'leftHandedModeDesc'),
                draft.leftHandedMode,
                (v) => {
                  const currentKeys = mergeCustomControls(draft.customControls).keyBindings;
                  const nextLayout = getTouchPreset(v ? 'swapped' : 'default', currentKeys);
                  setDraft((d) => ({
                    ...d,
                    leftHandedMode: v,
                    customControls: nextLayout,
                  }));
                }
              )}
              {renderToggleRow(
                t(lang, 'invertY'),
                t(lang, 'invertYDesc'),
                draft.invertY,
                (v) => setDraft((d) => ({ ...d, invertY: v }))
              )}
            </div>
          )}

          {/* 6. LANGUAGE */}
          {activeCategory === 'language' && (
            <div className="space-y-3">
              <div>
                <div className="text-sm font-black uppercase text-[#fde047]">
                  {t(lang, 'selectLanguage')}
                </div>
                <p className="text-xs text-sky-200/85 mt-0.5">
                  {t(lang, 'languageDesc')}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {([
                  { code: 'en' as LanguageCode, title: 'English', subtitle: 'English (Global)' },
                  {
                    code: 'id' as LanguageCode,
                    title: 'Bahasa Indonesia',
                    subtitle: 'Indonesia (Lokal)',
                  },
                ]).map((opt) => {
                  const active = draft.language === opt.code;
                  return (
                    <button
                      key={opt.code}
                      onClick={() => {
                        soundEngine.playUiClick();
                        const next = { ...draft, language: opt.code };
                        setDraft(next);
                        onUpdateSettings(clampSettingsForDevice(next));
                      }}
                      className={`p-4 rounded-2xl border-2 text-left flex items-center justify-between gap-3 cursor-pointer transition-all ${
                        active
                          ? 'bg-[#1b3a73] border-[#fde047] shadow-[0_0_20px_rgba(250,204,21,0.25)]'
                          : 'bg-[#0b1633]/85 border-white/15 hover:border-[#38bdf8]/60'
                      }`}
                    >
                      <div>
                        <div className="text-base font-black text-white">{opt.title}</div>
                        <div className="text-xs text-sky-300 mt-0.5">{opt.subtitle}</div>
                      </div>
                      {active && (
                        <div className="w-8 h-8 rounded-full bg-[#facc15] text-slate-950 flex items-center justify-center shrink-0">
                          <Check className="w-5 h-5" strokeWidth={3} />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM ACTION BAR: APPLY / SAVE / RESET TO DEFAULT / BACK */}
      <div className="shrink-0 max-w-5xl w-full mx-auto mt-2.5 bg-[#112446]/94 border-2 border-white/25 rounded-2xl p-2.5 flex flex-wrap items-center justify-between gap-2 backdrop-blur-md shadow-xl">
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              soundEngine.playUiClick();
              setShowResetConfirm(true);
            }}
            className="px-3.5 py-2 rounded-xl bg-red-500/20 hover:bg-red-500/35 border-2 border-red-400/50 text-red-200 font-black text-xs uppercase flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t(lang, 'resetDefault')}</span>
          </button>

          <button
            onClick={() => {
              soundEngine.playUiClick();
              onBack();
            }}
            className="px-3.5 py-2 rounded-xl bg-[#162d5c] hover:bg-[#1f3e7d] border-2 border-white/25 text-white font-black text-xs uppercase cursor-pointer"
          >
            {t(lang, 'back')}
          </button>
        </div>

        <div className="flex items-center gap-2 ml-auto">
          <button
            onClick={() => applyDraft('apply')}
            className="px-4 py-2 rounded-xl bg-gradient-to-b from-[#1d8cff] to-[#0a60dc] hover:brightness-110 border-2 border-[#7cc4ff] text-white font-black text-xs uppercase shadow-[0_3px_0_#073d91] active:translate-y-0.5 transition-all cursor-pointer"
          >
            {t(lang, 'apply')}
          </button>
          <button
            onClick={() => applyDraft('save')}
            className="px-5 py-2 rounded-xl bg-gradient-to-b from-[#fde047] to-[#facc15] hover:brightness-105 border-2 border-[#fef9c3] text-slate-950 font-black text-xs uppercase flex items-center gap-1.5 shadow-[0_3px_0_#b45309] active:translate-y-0.5 transition-all cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{t(lang, 'save')}</span>
          </button>
        </div>
      </div>

      {/* CUSTOMIZE HUD MODAL */}
      {showHudCustomizer && (
        <ControlCustomizerModal
          initialConfig={draft.customControls}
          onSave={(nextControls) => {
            const next = { ...draft, customControls: nextControls };
            setDraft(next);
            onUpdateSettings(clampSettingsForDevice(next));
            setShowHudCustomizer(false);
            triggerToast(t(lang, 'savedToast'));
          }}
          onClose={() => setShowHudCustomizer(false)}
        />
      )}

      {/* RESET TO DEFAULT CONFIRMATION PROMPT */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center safe-screen-pad">
          <div className="bg-[#112446] border-2 border-red-400/60 rounded-2xl max-w-sm w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-500/20 border border-red-400/50 flex items-center justify-center text-red-300 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black uppercase text-white">
                  {t(lang, 'confirmResetTitle')}
                </h3>
                <p className="text-xs text-sky-200/85 mt-0.5">
                  {t(lang, 'confirmResetBody')}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                onClick={() => {
                  soundEngine.playUiClick();
                  setShowResetConfirm(false);
                }}
                className="px-4 py-2 rounded-xl bg-[#162d5c] border border-white/25 text-white font-black text-xs uppercase cursor-pointer"
              >
                {t(lang, 'cancel')}
              </button>
              <button
                onClick={handleConfirmResetAll}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 border border-red-300 text-white font-black text-xs uppercase cursor-pointer"
              >
                {t(lang, 'confirm')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
