// Headless checks for the guarded storage boundary every persisted state goes
// through: no store, a working one, and one whose every operation throws
// (blocked site data, a full quota). Run: bun apps/studio/scripts/storage.check.ts
import { browserStore, readPref, removePref, writePref } from "../src/engine/storage";

let checks = 0;
function check(name: string, ok: boolean) {
  checks++;
  if (!ok) throw new Error(`FAIL ${name}`);
  console.log(`ok ${name}`);
}

check("no storage in this runtime", browserStore() === null);
check("a missing store reads null", readPref("k", null) === null);
check("a missing store refuses a write", writePref("k", "v", null) === false);
check("a missing store refuses a remove", removePref("k", null) === false);

const mem = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  } as unknown as Storage;
};
const s = mem();
check("a write round-trips", writePref("k", "v", s) && readPref("k", s) === "v");
check("a remove round-trips", removePref("k", s) && readPref("k", s) === null);

const blocked = {
  getItem: () => { throw new Error("blocked"); },
  setItem: () => { throw new Error("quota"); },
  removeItem: () => { throw new Error("blocked"); },
} as unknown as Storage;
check("a blocked read returns null", readPref("k", blocked) === null);
check("a blocked write reports false", writePref("k", "v", blocked) === false);
check("a blocked remove reports false", removePref("k", blocked) === false);

console.log(`${checks}/${checks} checks passed`);
