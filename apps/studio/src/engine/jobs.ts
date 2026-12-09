// Named background jobs: one typed state per job so the status area can only
// show what actually happened. Every transition lands in a bounded log, the
// same shape as the UI registry, so a session can be replayed after the fact.
export type JobState = "idle" | "loading" | "done" | "error";
export type JobEntry = { state: JobState; note: string };
export type JobLogEntry = { at: number; id: string; from: JobState; to: JobState; note: string };

export const JOBS = [
  { id: "bundle", label: "Moves" },
  { id: "rig", label: "Rig" },
  { id: "motion", label: "Mocap" },
  { id: "solve", label: "Solve" },
] as const;
export type JobId = (typeof JOBS)[number]["id"];

export function createJobs(opts: { now?: () => number; limit?: number } = {}) {
  const now = opts.now ?? (() => Date.now());
  const limit = opts.limit ?? 200;
  const state = new Map<string, JobEntry>(JOBS.map((j) => [j.id, { state: "idle", note: "" }]));
  const log: JobLogEntry[] = [];
  const listeners = new Set<() => void>();

  function set(id: JobId, to: JobState, note = "") {
    const prev = state.get(id)!;
    if (prev.state === to && prev.note === note) return false;
    state.set(id, { state: to, note });
    log.push({ at: now(), id, from: prev.state, to, note });
    if (log.length > limit) log.splice(0, log.length - limit);
    listeners.forEach((fn) => fn());
    return true;
  }

  return {
    set,
    get: (id: JobId): JobEntry => state.get(id)!,
    list: () => JOBS.map((j) => ({ ...j, ...state.get(j.id)! })),
    busy: () => JOBS.some((j) => state.get(j.id)!.state === "loading"),
    errors: () => JOBS.filter((j) => state.get(j.id)!.state === "error").map((j) => j.id),
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    log: () => [...log],
    reset() {
      for (const j of JOBS) set(j.id, "idle", "");
      log.length = 0;
    },
  };
}

export type Jobs = ReturnType<typeof createJobs>;
