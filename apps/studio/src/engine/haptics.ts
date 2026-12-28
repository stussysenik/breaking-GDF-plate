// Small touch feedback for key actions. Uses the Vibration API where the
// device and browser allow it; everywhere else it is a silent no-op. The
// caller decides whether haptics are on (a saved setting), so tests can turn
// it off and a desktop never gets a surprise.
export type HapticKind = "light" | "medium" | "success" | "warn";

export const HAPTIC_PATTERNS: Record<HapticKind, number | number[]> = {
  light: 8,
  medium: 16,
  success: [10, 30, 10],
  warn: [25, 40, 25],
};

type VibrateTarget = { vibrate?: (pattern: number | number[]) => boolean };

export function canVibrate(): boolean {
  return typeof navigator !== "undefined" && typeof (navigator as VibrateTarget).vibrate === "function";
}

export function haptic(kind: HapticKind, enabled = true): boolean {
  if (!enabled) return false;
  if (typeof navigator === "undefined") return false;
  const nav = navigator as VibrateTarget;
  if (typeof nav.vibrate !== "function") return false;
  try {
    return nav.vibrate(HAPTIC_PATTERNS[kind]) !== false;
  } catch {
    // Some browsers throw when vibration is blocked by a permission policy.
    return false;
  }
}
