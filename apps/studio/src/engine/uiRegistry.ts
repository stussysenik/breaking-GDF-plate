// The central UI registry: one place that knows every element on screen, the
// region it lives in and whether it is visible. Views are stacks of registered
// primitives; nothing renders that is not registered here. Every change lands
// in a bounded log so a layout can be exported, replayed and restored.
export type UiRegion = "stage" | "rail" | "sidebar" | "hud" | "timeline" | "console" | "overlay" | "modeler";

export type UiElement = {
  id: string;
  region: UiRegion;
  owner: string; // the view or panel that places it
  label: string; // human name, doubling as the accessible name
  priority?: number; // ordering inside a region, lower first
  defaultVisible?: boolean;
};

type Entry = Required<UiElement> & { visible: boolean };

export type UiLogEntry = { at: number; id: string; from: boolean; to: boolean; why: string };

export type UiExport = { version: 1; entries: UiLogEntry[] };

const LOG_LIMIT = 500;

export function createUiRegistry(
  seed: UiElement[] = [],
  opts: { now?: () => number; limit?: number } = {},
) {
  const now = opts.now ?? (() => Date.now());
  const limit = opts.limit ?? LOG_LIMIT;
  const els = new Map<string, Entry>();
  const entries: UiLogEntry[] = [];
  const listeners = new Set<() => void>();

  function put(e: UiElement) {
    const prev = els.get(e.id);
    els.set(e.id, {
      id: e.id,
      region: prev?.region ?? e.region,
      owner: e.owner,
      label: e.label,
      priority: e.priority ?? prev?.priority ?? 100,
      defaultVisible: e.defaultVisible ?? prev?.defaultVisible ?? true,
      visible: prev?.visible ?? e.defaultVisible ?? true,
    });
  }

  function notify() {
    for (const fn of listeners) fn();
  }

  function apply(id: string, to: boolean, why: string, record = true) {
    const e = els.get(id);
    if (!e || e.visible === to) return false;
    const from = e.visible;
    e.visible = to;
    if (record) {
      entries.push({ at: now(), id, from, to, why });
      if (entries.length > limit) entries.splice(0, entries.length - limit);
    }
    notify();
    return true;
  }

  seed.forEach(put);

  return {
    register(element: UiElement) {
      put(element);
      notify();
    },
    has: (id: string) => els.has(id),
    get: (id: string) => els.get(id) ?? null,
    list(region?: UiRegion) {
      return [...els.values()]
        .filter((e) => !region || e.region === region)
        .sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id));
    },
    visible: (id: string) => els.get(id)?.visible ?? false,
    setVisible: (id: string, visible: boolean, why = "") => apply(id, visible, why),
    toggle: (id: string, why = "") => {
      const e = els.get(id);
      return e ? apply(id, !e.visible, why) : false;
    },
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    log: () => [...entries],
    exportLog(): UiExport {
      return { version: 1, entries: [...entries] };
    },
    importLog(data: UiExport) {
      // Replay absolute states in order: the result does not depend on the
      // current layout or on defaults that may have moved since export.
      for (const e of els.values()) e.visible = e.defaultVisible;
      for (const entry of data.entries ?? []) {
        const e = els.get(entry.id);
        if (e) e.visible = entry.to;
      }
      notify();
    },
    reset() {
      for (const e of els.values()) e.visible = e.defaultVisible;
      entries.length = 0;
      notify();
    },
  };
}

export type UiRegistry = ReturnType<typeof createUiRegistry>;
