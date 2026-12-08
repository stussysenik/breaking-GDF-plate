import { Effect } from "effect";

export type EvalResult = { ok: boolean; note: string };

export const evaluateRecord = (id: string) =>
  Effect.tryPromise({
    try: async (): Promise<EvalResult> => {
      // Honest: no live MuJoCo solve endpoint wired; verify record is available and report gate source.
      const res = await fetch("/records.json");
      if (!res.ok) throw new Error(`records.json ${res.status}`);
      const b = (await res.json()) as { records?: Array<{ id: string; gates?: { gate1?: { status?: string } } }> };
      const r = (b.records || []).find((x) => x.id === id);
      if (!r) return { ok: false, note: `record ${id} not found` };
      const st = r.gates?.gate1?.status ?? "not recorded";
      return { ok: true, note: `Gate 1 ${st} (from record; no live solve)` };
    },
    catch: (e) => (e instanceof Error ? e : new Error(String(e))),
  });
