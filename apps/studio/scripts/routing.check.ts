// Headless checks for table-derived hash routing: every view round-trips, an
// unknown hash falls back to the first view and names itself in a note.
// Run: bun apps/studio/scripts/routing.check.ts
import { routeFromHash, recordFromQuery } from "../src/engine/routing";
import { VIEWS } from "../src/engine/views";

let checks = 0;
function check(name: string, ok: boolean) {
  checks++;
  if (!ok) throw new Error(`FAIL ${name}`);
  console.log(`ok ${name}`);
}

check(
  "every view hash round-trips",
  VIEWS.every((v) => {
    const r = routeFromHash(v.hash);
    return r.view === v.id && r.note === null;
  }),
);
check("a bare id works without #", routeFromHash("library").view === "library");
check("empty hash is the default view", routeFromHash("").view === VIEWS[0].id && routeFromHash("").note === null);
check("a panel hash opens its owning view", routeFromHash("#forces").view === "ground-force" && routeFromHash("#forces").note === null);

const bad = routeFromHash("#nope");
check("unknown hash falls back", bad.view === VIEWS[0].id);
check("unknown note names the hash", bad.note?.includes("nope") === true);
check("unknown note names the shown view", bad.note?.includes(VIEWS[0].label) === true);
check("matching is case-sensitive", routeFromHash("#Library").note !== null);

// The record handoff parameter: present and trimmed, absent, empty.
check("record query parses", recordFromQuery("?record=cmu-85-10") === "cmu-85-10");
check("record query trims", recordFromQuery("?record=%20cmu-85-10%20") === "cmu-85-10");
check("record query absent", recordFromQuery("") === null && recordFromQuery("?view=library") === null);
check("record query empty is absent", recordFromQuery("?record=") === null);

console.log(`${checks}/${checks} checks passed`);
