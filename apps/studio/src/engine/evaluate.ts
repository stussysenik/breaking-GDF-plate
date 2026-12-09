import { Effect } from "effect";
import { api } from "./api";

export type EvalResult = { ok: boolean; note: string; bundle?: unknown };

export const evaluateRecord = (id: string) =>
  Effect.tryPromise({
    try: async (): Promise<EvalResult> => {
      // Honest: no live MuJoCo solve endpoint wired; gateway returns record gate status.
      const res = await fetch(api(`/api/records/${encodeURIComponent(id)}/gate1`));
      if (!res.ok) throw new Error(`gate1 ${res.status}`);
      const j = (await res.json()) as { ok?: boolean; gate1?: { status?: string } | null; note?: string; error?: string };
      if (!j.ok) return { ok: false, note: j.error || "gate unavailable" };
      const st = j.gate1?.status ?? "not recorded";
      return { ok: true, note: `Gate 1 ${st} (${j.note || "record"})` };
    },
    catch: (e) => (e instanceof Error ? e : new Error(String(e))),
  });

// A record with keypoints is re-solved from its motion: POST the trajectory and
// bf returns the forces and gates for exactly it. A record without keypoints can
// only be looked up as an authored move by name.
export type SolveTarget = {
  id: string;
  name: string;
  keypoints?: unknown[];
  fps?: number;
  mass_kg?: number;
  height_mm?: number;
  source?: string;
};

export const solveRecord = (target: SolveTarget) =>
  Effect.tryPromise({
    try: async (): Promise<EvalResult> => {
      const q = new URLSearchParams({ floor: "1.2", speed: "1" });
      if (target.mass_kg) q.set("mass", String(target.mass_kg));
      if (target.height_mm) q.set("height", String(target.height_mm / 10));
      const kp = target.keypoints?.length ? target.keypoints : null;
      const res = kp
        ? await fetch(api(`/api/solve?${q}`), {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              keypoints: kp,
              fps: target.fps ?? 60,
              name: target.id,
              source: target.source ?? "capture",
            }),
          })
        : await fetch(api(`/api/solve?${q}&moves=${encodeURIComponent(target.name)}`));
      if (!res.ok) throw new Error(`solve ${res.status}`);
      const j = (await res.json()) as {
        error?: string;
        records?: Array<{ id?: string; frames?: number; gates?: { gate1?: { status?: string } } }>;
      };
      if (j.error) return { ok: false, note: j.error };
      const r = j.records?.[0];
      if (!r) return { ok: false, note: "solve returned no records" };
      return {
        ok: true,
        note: `${r.id ?? target.name} · ${r.frames ?? 0} frames · Gate 1 ${r.gates?.gate1?.status ?? "not recorded"}`,
        bundle: j,
      };
    },
    catch: (e) => (e instanceof Error ? e : new Error(String(e))),
  });
