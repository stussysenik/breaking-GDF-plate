// Custom tags: the user's own labels for any record, keyed by id and kept on
// this machine. Storage is injectable so this runs headless, like authored.ts.
import { browserStore } from "./storage";

export const TAGS_KEY = "breakfloor.tags";

export type TagStore = Record<string, string[]>;

// One spelling per tag: trimmed, lowercase, no leading #, single spaces.
export function normalizeTag(raw: string): string {
  return raw.trim().toLowerCase().replace(/^#+/, "").replace(/\s+/g, " ");
}

// Stored tags are only trusted as far as they parse: string lists per id.
export function parseTags(v: unknown): TagStore {
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  const out: TagStore = {};
  for (const [id, list] of Object.entries(v as Record<string, unknown>)) {
    // __proto__ is not an id: assigning it would rewrite the store's prototype.
    if (!id || id === "__proto__" || !Array.isArray(list)) continue;
    const tags = [...new Set(list.filter((t): t is string => typeof t === "string").map(normalizeTag).filter(Boolean))];
    if (tags.length) out[id] = tags;
  }
  return out;
}

export function loadTags(store: Storage | null = browserStore()): TagStore {
  try {
    const raw = store?.getItem(TAGS_KEY);
    return raw ? parseTags(JSON.parse(raw)) : {};
  } catch {
    return {};
  }
}

export function saveTags(tags: TagStore, store: Storage | null = browserStore()): boolean {
  if (!store) return false;
  try {
    store.setItem(TAGS_KEY, JSON.stringify(tags));
    return true;
  } catch {
    return false;
  }
}

export function tagsOf(tags: TagStore, id: string): string[] {
  // Own property only: an id like __proto__ must read as no tags, not as the
  // object's prototype.
  return Object.prototype.hasOwnProperty.call(tags, id) ? (tags[id] ?? []) : [];
}

// Immutable updates: the caller swaps the whole store and the view re-renders.
export function addTag(tags: TagStore, id: string, raw: string): TagStore {
  const tag = normalizeTag(raw);
  if (!id || !tag) return tags;
  const cur = tagsOf(tags, id);
  if (cur.includes(tag)) return tags;
  return { ...tags, [id]: [...cur, tag].sort() };
}

export function removeTag(tags: TagStore, id: string, tag: string): TagStore {
  const cur = tagsOf(tags, id).filter((t) => t !== tag);
  const next = { ...tags };
  if (cur.length) next[id] = cur;
  else delete next[id];
  return next;
}

// Every tag in the store with how many records carry it, most used first.
export function tagCounts(tags: TagStore): { tag: string; count: number }[] {
  const m = new Map<string, number>();
  for (const list of Object.values(tags)) for (const t of list) m.set(t, (m.get(t) ?? 0) + 1);
  return [...m].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}
