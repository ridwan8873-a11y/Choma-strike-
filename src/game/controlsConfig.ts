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

export const DEFAULT_TOUCH_LAYOUT: Record<TouchControlId, TouchButtonLayout> = {
  joystick: { x: 14, y: 76, scale: 1.0, opacity: 0.9, visible: true },
  fire: { x: 87, y: 74, scale: 1.0, opacity: 0.95, visible: true },
  fireLeft: { x: 13, y: 34, scale: 0.9, opacity: 0.9, visible: false },
  jump: { x: 73, y: 80, scale: 1.0, opacity: 0.9, visible: true },
  crouch: { x: 63, y: 83, scale: 1.0, opacity: 0.9, visible: true },
  ads: { x: 89, y: 45, scale: 1.0, opacity: 0.9, visible: true },
  reload: { x: 78, y: 50, scale: 1.0, opacity: 0.9, visible: true },
  swap: { x: 68, y: 53, scale: 1.0, opacity: 0.9, visible: true },
};

export const DEFAULT_CUSTOM_CONTROLS: CustomControlsConfig = {
  touchLayout: DEFAULT_TOUCH_LAYOUT,
  keyBindings: DEFAULT_KEY_BINDINGS,
  leftFireEnabled: false,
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
  const mergedTouch: Record<TouchControlId, TouchButtonLayout> = {
    joystick: { ...DEFAULT_TOUCH_LAYOUT.joystick, ...raw?.touchLayout?.joystick },
    fire: { ...DEFAULT_TOUCH_LAYOUT.fire, ...raw?.touchLayout?.fire },
    fireLeft: { ...DEFAULT_TOUCH_LAYOUT.fireLeft, ...raw?.touchLayout?.fireLeft },
    jump: { ...DEFAULT_TOUCH_LAYOUT.jump, ...raw?.touchLayout?.jump },
    crouch: { ...DEFAULT_TOUCH_LAYOUT.crouch, ...raw?.touchLayout?.crouch },
    ads: { ...DEFAULT_TOUCH_LAYOUT.ads, ...raw?.touchLayout?.ads },
    reload: { ...DEFAULT_TOUCH_LAYOUT.reload, ...raw?.touchLayout?.reload },
    swap: { ...DEFAULT_TOUCH_LAYOUT.swap, ...raw?.touchLayout?.swap },
  };

  return {
    touchLayout: mergedTouch,
    keyBindings: {
      ...DEFAULT_KEY_BINDINGS,
      ...raw?.keyBindings,
    },
    leftFireEnabled: raw?.leftFireEnabled ?? false,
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
      touchLayout: {
        joystick: { x: 14, y: 74, scale: 1.0, opacity: 0.9, visible: true },
        fireLeft: { x: 13, y: 30, scale: 1.05, opacity: 0.95, visible: true },
        fire: { x: 87, y: 74, scale: 0.9, opacity: 0.85, visible: true },
        ads: { x: 87, y: 34, scale: 1.05, opacity: 0.95, visible: true },
        jump: { x: 75, y: 76, scale: 1.05, opacity: 0.92, visible: true },
        crouch: { x: 64, y: 81, scale: 1.0, opacity: 0.9, visible: true },
        reload: { x: 76, y: 51, scale: 1.0, opacity: 0.9, visible: true },
        swap: { x: 66, y: 54, scale: 0.95, opacity: 0.9, visible: true },
      },
    };
  }

  if (preset === 'swapped') {
    return {
      keyBindings: { ...currentKeys },
      leftFireEnabled: false,
      touchLayout: {
        joystick: { x: 86, y: 76, scale: 1.0, opacity: 0.9, visible: true },
        fire: { x: 13, y: 74, scale: 1.0, opacity: 0.95, visible: true },
        fireLeft: { x: 87, y: 34, scale: 0.9, opacity: 0.9, visible: false },
        jump: { x: 27, y: 80, scale: 1.0, opacity: 0.9, visible: true },
        crouch: { x: 37, y: 83, scale: 1.0, opacity: 0.9, visible: true },
        ads: { x: 11, y: 45, scale: 1.0, opacity: 0.9, visible: true },
        reload: { x: 22, y: 50, scale: 1.0, opacity: 0.9, visible: true },
        swap: { x: 32, y: 53, scale: 0.95, opacity: 0.9, visible: true },
      },
    };
  }

  return {
    keyBindings: { ...currentKeys },
    leftFireEnabled: false,
    touchLayout: { ...DEFAULT_TOUCH_LAYOUT },
  };
}
