import { GameSettings, GraphicsPreset, FpsLimit } from '../types/game';
import { DEFAULT_CUSTOM_CONTROLS } from './controlsConfig';

export interface DeviceCapabilities {
  isTouchDevice: boolean;
  isSoftwareGl: boolean;
  cpuCores: number;
  deviceMemoryGb: number;
  supportsUltra: boolean;
  maxSupportedFps: FpsLimit;
  supportsVsync: boolean;
  recommendedPreset: GraphicsPreset;
}

export function detectDeviceCapabilities(): DeviceCapabilities {
  const isTouchDevice =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0);

  const cpuCores =
    typeof navigator !== 'undefined' && typeof navigator.hardwareConcurrency === 'number'
      ? navigator.hardwareConcurrency
      : 4;

  const navWithMem =
    typeof navigator !== 'undefined'
      ? (navigator as Navigator & { deviceMemory?: number })
      : undefined;
  const deviceMemoryGb =
    navWithMem && typeof navWithMem.deviceMemory === 'number' ? navWithMem.deviceMemory : 4;

  // Quick check without creating an extra WebGL context
  const isLowEnd = cpuCores <= 2 || deviceMemoryGb <= 2;
  const supportsUltra = !isLowEnd && !(isTouchDevice && cpuCores < 6 && deviceMemoryGb < 4);

  // 90 FPS is allowed on modern desktop or high-core mobile devices
  const maxSupportedFps: FpsLimit = isLowEnd ? 30 : cpuCores >= 6 || !isTouchDevice ? 90 : 60;

  const recommendedPreset: GraphicsPreset = isLowEnd
    ? 'low'
    : isTouchDevice
      ? 'medium'
      : 'high';

  return {
    isTouchDevice,
    isSoftwareGl: false,
    cpuCores,
    deviceMemoryGb,
    supportsUltra,
    maxSupportedFps,
    supportsVsync: typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function',
    recommendedPreset,
  };
}

export function getPresetSettings(
  preset: GraphicsPreset,
  caps: DeviceCapabilities = detectDeviceCapabilities()
): Pick<
  GameSettings,
  | 'graphicsQuality'
  | 'resolutionScale'
  | 'shadowQuality'
  | 'textureQuality'
  | 'antiAliasing'
  | 'fpsLimit'
> {
  const safePreset: GraphicsPreset =
    preset === 'ultra' && !caps.supportsUltra ? 'high' : preset;

  switch (safePreset) {
    case 'low':
      return {
        graphicsQuality: 'low',
        resolutionScale: 0.75,
        shadowQuality: 'off',
        textureQuality: 'low',
        antiAliasing: false,
        fpsLimit: 30,
      };
    case 'medium':
      return {
        graphicsQuality: 'medium',
        resolutionScale: 0.9,
        shadowQuality: 'low',
        textureQuality: 'medium',
        antiAliasing: false,
        fpsLimit: 60,
      };
    case 'high':
      return {
        graphicsQuality: 'high',
        resolutionScale: 1.0,
        shadowQuality: 'medium',
        textureQuality: 'high',
        antiAliasing: true,
        fpsLimit: 60,
      };
    case 'ultra':
      return {
        graphicsQuality: 'ultra',
        resolutionScale: 1.15,
        shadowQuality: 'high',
        textureQuality: 'high',
        antiAliasing: true,
        fpsLimit: caps.maxSupportedFps,
      };
  }
}

export function clampSettingsForDevice(
  settings: GameSettings,
  isSoftwareGl: boolean = false
): GameSettings {
  const caps = detectDeviceCapabilities();
  const next = { ...settings };

  if (isSoftwareGl || !caps.supportsUltra) {
    if (next.graphicsQuality === 'ultra') {
      next.graphicsQuality = isSoftwareGl ? 'medium' : 'high';
    }
    if (isSoftwareGl) {
      next.resolutionScale = Math.min(next.resolutionScale ?? 1, 0.85);
      next.shadowQuality = 'off';
      next.antiAliasing = false;
      next.fpsLimit = 30;
    }
  }

  if (next.fpsLimit === 90 && caps.maxSupportedFps < 90) {
    next.fpsLimit = caps.maxSupportedFps;
  }

  return next;
}

export function buildDefaultGameSettings(): GameSettings {
  const caps = detectDeviceCapabilities();
  const preset = getPresetSettings(caps.recommendedPreset, caps);
  return {
    mouseSensitivity: 1.6,
    touchSensitivity: 1.8,
    adsSensitivity: 0.75,
    scopeSensitivity: 0.55,
    verticalSensitivity: 1.0,
    fov: 78,
    masterVolume: 0.75,
    musicVolume: 0.65,
    sfxVolume: 0.85,
    weaponVolume: 0.9,
    uiVolume: 0.8,
    isMuted: false,
    invertY: false,
    showFps: true,
    crosshairStyle: 'cross',
    showDamageNumbers: true,
    showHitMarker: true,
    showKillFeed: true,
    autoReload: true,
    leftHandedMode: false,
    cameraTiltAmount: 1.0,
    mobileAutoAim: true,
    ...preset,
    vsync: true,
    language: 'en',
    customControls: DEFAULT_CUSTOM_CONTROLS,
  };
}
