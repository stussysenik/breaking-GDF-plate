// Headless checks for the edit envelope's clip annotations: old envelopes keep
// parsing, clips round-trip, and clearing keys never erases clips.
// Run: bun apps/studio/scripts/edits.check.ts
import { loadClips, loadEdits, parseClips, parseStoredEdit, saveClips, saveEdits } from "../src/engine/edits";

let checks = 0;
function check(name: string, ok: boolean) {
  checks++;
  if (!ok) throw new Error(`FAIL ${name}`);
  console.log(`ok ${name}`);
}

const mem = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: () => null,
    get length() { return m.size; },
  } as unknown as Storage;
};

const pose = [[0, 0, 0]];
const store = mem();

check("old envelope without clips parses", (() => {
  const e = parseStoredEdit({ joints: ["j"], keys: [{ frame: 0, pose }] });
  return e !== null && e.clips === undefined;
})());
check("junk clips are dropped", parseClips([{ start: -1, name: "x" }, { start: 3 }, { start: 2, name: "ok" }])?.length === 1);
check("clips sort by start", JSON.stringify(parseClips([{ start: 9, name: "b" }, { start: 2, name: "a" }])?.map((c) => c.start)) === "[2,9]");

saveEdits("r", ["j"], [{ frame: 0, pose }], [], store);
saveClips("r", ["j"], [{ start: 4, name: "freeze" }], store);
check("clips round-trip", JSON.stringify(loadClips("r", store)) === JSON.stringify([{ start: 4, name: "freeze" }]));

saveEdits("r", ["j"], [], [], store);
check("clearing keys keeps clips", JSON.stringify(loadClips("r", store)) === JSON.stringify([{ start: 4, name: "freeze" }]));
check("clips-only envelope loads", loadEdits("r", store)?.keys.length === 0);

saveClips("r", ["j"], [], store);
check("last clip clears the entry", loadEdits("r", store) === null && loadClips("r", store).length === 0);

console.log(`${checks}/${checks} checks passed`);
