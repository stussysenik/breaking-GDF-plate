// Legacy parity: the workbench's `S.selSet` + `S.locks` as one pure state.
// A selection is joint indices; a locked joint refuses every edit, so a lock
// protects a planted hand while the rest of the body is posed.
export type Selection = { targets: number[]; locks: number[] };

export const emptySelection: Selection = { targets: [], locks: [] };

// Plain pick replaces, shift-pick toggles (legacy `selectJoint(i, add)`).
export function pick(s: Selection, j: number, add = false): Selection {
  if (j < 0) return s;
  const targets = !add
    ? [j]
    : s.targets.includes(j)
      ? s.targets.filter((t) => t !== j)
      : [...s.targets, j].sort((a, b) => a - b);
  return { ...s, targets };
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
