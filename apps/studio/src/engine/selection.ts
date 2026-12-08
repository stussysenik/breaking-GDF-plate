// Legacy parity: the workbench's `S.selSet` + `S.locks` as one pure state.
// A selection is joint indices; a locked joint refuses every edit, so a lock
// protects a planted hand while the rest of the body is posed.
export type Selection = { targets: number[]; locks: number[] };

export const emptySelection: Selection = { targets: [], locks: [] };

// Legacy `selectJoint(i, add)`: add toggles, a plain pick inside a
// multi-selection keeps the set (it focuses), a second pick of the lone
// target clears it, and anything else replaces the selection.
export function pick(s: Selection, j: number, add = false): Selection {
  if (j < 0) return s;
  if (add) {
    const targets = s.targets.includes(j)
      ? s.targets.filter((t) => t !== j)
      : [...s.targets, j].sort((a, b) => a - b);
    return { ...s, targets };
  }
  if (s.targets.length === 1 && s.targets[0] === j) return { ...s, targets: [] };
  if (s.targets.includes(j)) return s;
  return { ...s, targets: [j] };
}

// Legacy's 5 px slop: a pointer that barely moved is a click, not a drag.
export const CLICK_SLOP = 5;

export function isClick(x0: number, y0: number, x: number, y: number): boolean {
  return Math.hypot(x - x0, y - y0) <= CLICK_SLOP;
}

// Legacy `selectAt` on a click: a hit picks (toggling with the add
// modifiers), empty space clears a plain selection.
export function selectAt(s: Selection, j: number, add = false): Selection {
  if (j >= 0) return pick(s, j, add);
  return add ? s : { ...s, targets: [] };
}

export function isLocked(s: Selection, j: number): boolean {
  return s.locks.includes(j);
}

// Legacy `toggleLock`: if every target is locked, unlock them all; else lock
// them all. Locks outside the selection are untouched either way.
export function toggleLocks(s: Selection): Selection {
  if (!s.targets.length) return s;
  const on = !s.targets.every((j) => s.locks.includes(j));
  const locks = on
    ? [...new Set([...s.locks, ...s.targets])].sort((a, b) => a - b)
    : s.locks.filter((j) => !s.targets.includes(j));
  return { ...s, locks };
}

// The targets an edit may touch: locks are honoured per joint, never silently
// dropped as a group.
export function editable(s: Selection): number[] {
  return s.targets.filter((j) => !s.locks.includes(j));
}
