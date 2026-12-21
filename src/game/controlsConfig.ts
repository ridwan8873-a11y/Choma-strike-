import {
  CustomControlsConfig,
  KeyBindings,
  TouchButtonLayout,
  TouchControlId,
} from '../types/game';

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  forward: 'KeyW',
  backward: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  jump: 'Space',
  sprint: 'ShiftLeft',
  crouch: 'KeyC',
  reload: 'KeyR',
  weapon1: 'Digit1',
  weapon2: 'Digit2',
  weapon3: 'Digit3',
  weapon4: 'Digit4',
  weapon5: 'Digit5',
};

export const CURRENT_TOUCH_LAYOUT_VERSION = 2;

export const DEFAULT_TOUCH_LAYOUT: Record<TouchControlId, TouchButtonLayout> = {
  joystick: { x: 13, y: 74, scale: 1.0, opacity: 0.9, visible: true },
  fire: { x: 86, y: 74, scale: 1.0, opacity: 0.95, visible: true },
  fireLeft: { x: 24, y: 20, scale: 0.95, opacity: 0.9, visible: false },
  ads: { x: 88, y: 45, scale: 1.0, opacity: 0.9, visible: true },
  reload: { x: 77, y: 48, scale: 1.0, opacity: 0.9, visible: true },
  jump: { x: 68, y: 64, scale: 1.0, opacity: 0.9, visible: true },
  crouch: { x: 73, y: 85, scale: 1.0, opacity: 0.9, visible: true },
  swap: { x: 47, y: 88, scale: 1.0, opacity: 0.9, visible: true },
};

export const DEFAULT_CUSTOM_CONTROLS: CustomControlsConfig = {
  touchLayout: DEFAULT_TOUCH_LAYOUT,
  keyBindings: DEFAULT_KEY_BINDINGS,
  leftFireEnabled: false,
  touchLayoutVersion: CURRENT_TOUCH_LAYOUT_VERSION,
};

export const TOUCH_CONTROL_META: Record<
  TouchControlId,
  { label: string; shortLabel: string }
> = {
  joystick: { label: 'Joystick Gerak', shortLabel: 'GERAK' },
  fire: { label: 'Tombol Tembak Utama', shortLabel: 'TEMBAK' },
  fireLeft: { label: 'Tombol Tembak Kiri (3-Jari)', shortLabel: 'TEMBAK 2' },
  jump: { label: 'Tombol Lompat', shortLabel: 'LOMPAT' },
  crouch: { label: 'Tombol Jongkok', shortLabel: 'JONGKOK' },
  ads: { label: 'Tombol Bidik (ADS)', shortLabel: 'BIDIK' },
  reload: { label: 'Tombol Reload', shortLabel: 'RELOAD' },
  swap: { label: 'Ganti Senjata', shortLabel: 'SENJATA' },
};

export const KEY_BINDING_LABELS: { key: keyof KeyBindings; label: string }[] = [
  { key: 'forward', label: 'Jalan Maju' },
  { key: 'backward', label: 'Jalan Mundur' },
  { key: 'left', label: 'Geser Kiri' },
  { key: 'right', label: 'Geser Kanan' },
  { key: 'jump', label: 'Lompat' },
  { key: 'sprint', label: 'Lari (Sprint)' },
  { key: 'crouch', label: 'Jongkok (Crouch)' },
  { key: 'reload', label: 'Isi Peluru (Reload)' },
  { key: 'weapon1', label: 'Senjata 1 (Pulse-4)' },
  { key: 'weapon2', label: 'Senjata 2 (Stinger)' },
  { key: 'weapon3', label: 'Senjata 3 (Scatter-9)' },
  { key: 'weapon4', label: 'Senjata 4 (Apex Sniper)' },
  { key: 'weapon5', label: 'Senjata 5 (Nova-X)' },
];

export function formatKeyCode(code: string): string {
  if (!code) return '-';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  switch (code) {
    case 'Space':
      return 'SPACE';
    case 'ShiftLeft':
      return 'L-SHIFT';
    case 'ShiftRight':
      return 'R-SHIFT';
    case 'ControlLeft':
      return 'L-CTRL';
    case 'ControlRight':
      return 'R-CTRL';
    case 'AltLeft':
      return 'L-ALT';
    case 'AltRight':
      return 'R-ALT';
    case 'ArrowUp':
      return '↑';
    case 'ArrowDown':
      return '↓';
    case 'ArrowLeft':
      return '←';
    case 'ArrowRight':
      return '→';
    case 'Tab':
      return 'TAB';
    default:
      return code.toUpperCase();
  }
}

export function mergeCustomControls(
  raw?: Partial<CustomControlsConfig>
): CustomControlsConfig {
  const keyBindings = {
    ...DEFAULT_KEY_BINDINGS,
    ...raw?.keyBindings,
  };
  const leftFireEnabled = raw?.leftFireEnabled ?? false;

  // Upgrade older v1 defaults automatically so mobile players get non-overlapping spacing
  if (!raw?.touchLayout || (raw.touchLayoutVersion ?? 1) < CURRENT_TOUCH_LAYOUT_VERSION) {
    return getTouchPreset(leftFireEnabled ? 'claw3' : 'default', keyBindings);
  }

  const mergedTouch: Record<TouchControlId, TouchButtonLayout> = {
    joystick: { ...DEFAULT_TOUCH_LAYOUT.joystick, ...raw.touchLayout.joystick },
    fire: { ...DEFAULT_TOUCH_LAYOUT.fire, ...raw.touchLayout.fire },
    fireLeft: { ...DEFAULT_TOUCH_LAYOUT.fireLeft, ...raw.touchLayout.fireLeft },
    jump: { ...DEFAULT_TOUCH_LAYOUT.jump, ...raw.touchLayout.jump },
    crouch: { ...DEFAULT_TOUCH_LAYOUT.crouch, ...raw.touchLayout.crouch },
    ads: { ...DEFAULT_TOUCH_LAYOUT.ads, ...raw.touchLayout.ads },
    reload: { ...DEFAULT_TOUCH_LAYOUT.reload, ...raw.touchLayout.reload },
    swap: { ...DEFAULT_TOUCH_LAYOUT.swap, ...raw.touchLayout.swap },
  };

  return {
    touchLayout: mergedTouch,
    keyBindings,
    leftFireEnabled,
    touchLayoutVersion: CURRENT_TOUCH_LAYOUT_VERSION,
  };
}

export function getTouchPreset(
  preset: 'default' | 'claw3' | 'swapped',
  currentKeys: KeyBindings
): CustomControlsConfig {
  if (preset === 'claw3') {
    return {
      keyBindings: { ...currentKeys },
      leftFireEnabled: true,
      touchLayoutVersion: CURRENT_TOUCH_LAYOUT_VERSION,
      touchLayout: {
        joystick: { x: 13, y: 74, scale: 1.0, opacity: 0.9, visible: true },
        fireLeft: { x: 24, y: 20, scale: 1.0, opacity: 0.95, visible: true },
        fire: { x: 86, y: 74, scale: 0.92, opacity: 0.88, visible: true },
        ads: { x: 88, y: 45, scale: 1.0, opacity: 0.95, visible: true },
        reload: { x: 77, y: 48, scale: 1.0, opacity: 0.9, visible: true },
        jump: { x: 68, y: 64, scale: 1.0, opacity: 0.92, visible: true },
        crouch: { x: 73, y: 85, scale: 1.0, opacity: 0.9, visible: true },
        swap: { x: 47, y: 88, scale: 1.0, opacity: 0.9, visible: true },
      },
    };
  }

  if (preset === 'swapped') {
    return {
      keyBindings: { ...currentKeys },
      leftFireEnabled: false,
      touchLayoutVersion: CURRENT_TOUCH_LAYOUT_VERSION,
      touchLayout: {
        joystick: { x: 87, y: 74, scale: 1.0, opacity: 0.9, visible: true },
        fire: { x: 14, y: 74, scale: 1.0, opacity: 0.95, visible: true },
        fireLeft: { x: 76, y: 20, scale: 0.95, opacity: 0.9, visible: false },
        ads: { x: 12, y: 45, scale: 1.0, opacity: 0.9, visible: true },
        reload: { x: 23, y: 48, scale: 1.0, opacity: 0.9, visible: true },
        jump: { x: 32, y: 64, scale: 1.0, opacity: 0.9, visible: true },
        crouch: { x: 27, y: 85, scale: 1.0, opacity: 0.9, visible: true },
        swap: { x: 53, y: 88, scale: 1.0, opacity: 0.9, visible: true },
      },
    };
  }

  return {
    keyBindings: { ...currentKeys },
    leftFireEnabled: false,
    touchLayoutVersion: CURRENT_TOUCH_LAYOUT_VERSION,
    touchLayout: { ...DEFAULT_TOUCH_LAYOUT },
  };
}
