// One guarded door to the browser's key-value store. Reading the localStorage
// global itself throws when site data is blocked, and every write can throw
// when the quota is full, so persistence is best-effort by construction: a
// failure is a null or a false, never an exception that takes the studio down
// or overwrites a value that is already saved.

export function browserStore(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export function readPref(key: string, s: Storage | null = browserStore()): string | null {
  try {
    return s?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

// True only when the value landed; callers that show a note can say so.
export function writePref(key: string, value: string, s: Storage | null = browserStore()): boolean {
  if (!s) return false;
  try {
    s.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function removePref(key: string, s: Storage | null = browserStore()): boolean {
  if (!s) return false;
  try {
    s.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
