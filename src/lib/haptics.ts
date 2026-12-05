const HAPTICS_STORAGE_KEY = 'fs_haptics_enabled';

export type HapticPattern =
  | 'light'
  | 'selection'
  | 'medium'
  | 'heavy'
  | 'success'
  | 'warning';

const PATTERNS: Record<HapticPattern, number | number[]> = {
  light: 10,
  selection: 14,
  medium: 20,
  heavy: 32,
  success: [14, 34, 24],
  warning: [28, 40, 28],
};

export function supportsHaptics(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.vibrate === 'function'
  );
}

export function isHapticsEnabled(): boolean {
  try {
    const stored = localStorage.getItem(HAPTICS_STORAGE_KEY);
    if (stored === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function setHapticsEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(HAPTICS_STORAGE_KEY, enabled ? 'true' : 'false');
    window.dispatchEvent(new Event('haptics-preference-updated'));
  } catch {
    // ignore storage errors
  }
}

export function triggerHaptic(type: HapticPattern = 'light'): boolean {
  if (!isHapticsEnabled() || !supportsHaptics()) {
    return false;
  }

  try {
    const pattern = PATTERNS[type] ?? 12;
    return navigator.vibrate(pattern);
  } catch {
    return false;
  }
}
