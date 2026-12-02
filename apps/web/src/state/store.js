export function createStore(initial) {
  let state = structuredClone(initial);
  const listeners = new Set();
  return {
    get: () => state,
    set: (next) => { state = next; listeners.forEach(fn => fn(state)); },
    patch: (fn) => { state = fn(structuredClone(state)); listeners.forEach(l => l(state)); },
    sub: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
  };
}

export function createHistory(initialDoc) {
  let past = [];
  let present = structuredClone(initialDoc);
  let future = [];
  return {
    get present() { return present; },
    commit(next) { past.push(structuredClone(present)); present = structuredClone(next); future = []; if (past.length>200) past.shift(); },
    undo() { if (!past.length) return present; future.unshift(structuredClone(present)); present = past.pop(); return present; },
    redo() { if (!future.length) return present; past.push(structuredClone(present)); present = future.shift(); return present; },
    canUndo() { return past.length > 0; },
    canRedo() { return future.length > 0; },
  };
}
