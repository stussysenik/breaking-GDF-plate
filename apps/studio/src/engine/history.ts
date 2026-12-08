export type HistoryEntry<T> = { label: string; state: T };

// Snapshot history for small states. A repeated label inside `windowMs` keeps the
// earliest snapshot, so one slider drag or a burst of nudges is one undo step.
export function createHistory<T>(opts: { max?: number; windowMs?: number; now?: () => number } = {}) {
  const max = opts.max ?? 60;
  const windowMs = opts.windowMs ?? 600;
  const now = opts.now ?? (() => Date.now());
  const undoStack: HistoryEntry<T>[] = [];
  const redoStack: HistoryEntry<T>[] = [];
  let last = { label: "", at: 0 };

  function checkpoint(state: T, label: string, coalesce = false) {
    const t = now();
    const top = undoStack[undoStack.length - 1];
    if (coalesce && top && top.label === label && t - last.at < windowMs) { last.at = t; return; }
    undoStack.push({ label, state });
    if (undoStack.length > max) undoStack.shift();
    redoStack.length = 0;
    last = { label, at: t };
  }

  function undo(current: T): HistoryEntry<T> | null {
    const e = undoStack.pop();
    if (!e) return null;
    redoStack.push({ label: e.label, state: current });
    return e;
  }

  function redo(current: T): HistoryEntry<T> | null {
    const e = redoStack.pop();
    if (!e) return null;
    undoStack.push({ label: e.label, state: current });
    return e;
  }

  return {
    checkpoint,
    undo,
    redo,
    canUndo: () => undoStack.length > 0,
    canRedo: () => redoStack.length > 0,
    depth: () => [undoStack.length, redoStack.length] as const,
    // A reload keeps the undo steps but not the redo ones: a redo entry points
    // forward to states that were never saved, so hydrating it would lie.
    snapshot: () => undoStack.map((e) => ({ label: e.label, state: e.state })),
    hydrate: (entries: HistoryEntry<T>[]) => {
      undoStack.length = 0;
      undoStack.push(...entries);
      redoStack.length = 0;
      last = { label: "", at: 0 };
    },
    clear: () => { undoStack.length = 0; redoStack.length = 0; last = { label: "", at: 0 }; },
  };
}
