// Headless checks for the job store: transitions, dedupe, error and busy
// summaries, and a bounded log with an injected clock.
// Run: bun apps/studio/scripts/jobs.check.ts
import { createJobs, JOBS } from "../src/engine/jobs";

let checks = 0;
function check(name: string, ok: boolean) {
  checks++;
  if (!ok) throw new Error(`FAIL ${name}`);
  console.log(`ok ${name}`);
}

let t = 1000;
const j = createJobs({ now: () => t++, limit: 3 });

check("every job starts idle", j.list().every((x) => x.state === "idle"));
check("nothing is busy", !j.busy());
check("no errors", j.errors().length === 0);

j.set("bundle", "loading", "reading");
check("loading is busy", j.busy());
check("duplicate transition is dropped", j.set("bundle", "loading", "reading") === false);
check("one log entry so far", j.log().length === 1);

j.set("bundle", "done", "12 moves");
j.set("rig", "error", "no rig");
check("error summary names the job", j.errors().join() === "rig");
check("done is not busy", !j.busy());

for (const id of ["motion", "solve"] as const) j.set(id, "done", id);
check("log is bounded", j.log().length === 3);
check("log keeps the newest", j.log().at(-1)?.note === "solve");
check("log records the from state", j.log().at(-1)?.from === "idle");

j.reset();
check("reset returns to idle", j.list().every((x) => x.state === "idle"));
check("reset clears the log", j.log().length === 0);
check("job ids are unique", new Set(JOBS.map((x) => x.id)).size === JOBS.length);

console.log(`${checks}/${checks} checks passed`);
