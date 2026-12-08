import { Effect } from "effect";

export type EvalResult = { ok: boolean; note: string };

export const evaluateRecord = (id: string) =>
  Effect.tryPromise({
    try: async (): Promise<EvalResult> => {
      // Honest: no live MuJoCo solve endpoint wired; gateway returns record gate status.
      const res = await fetch(`/api/records/${encodeURIComponent(id)}/gate1`);
      if (!res.ok) throw new Error(`gate1 ${res.status}`);
      const j = (await res.json()) as { ok?: boolean; gate1?: { status?: string } | null; note?: string; error?: string };
      if (!j.ok) return { ok: false, note: j.error || "gate unavailable" };
      const st = j.gate1?.status ?? "not recorded";
      return { ok: true, note: `Gate 1 ${st} (${j.note || "record"})` };
    },
    catch: (e) => (e instanceof Error ? e : new Error(String(e))),
  });
