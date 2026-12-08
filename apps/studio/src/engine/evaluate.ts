import { Effect } from "effect";

export type EvalResult = { ok: boolean; note: string; bundle?: unknown };

// Browser uses relative URLs (Vite proxies to the gateway); headless tests set BF_API.
const BASE = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.BF_API ?? "";

export const evaluateRecord = (id: string) =>
  Effect.tryPromise({
    try: async (): Promise<EvalResult> => {
      // Honest: no live MuJoCo solve endpoint wired; gateway returns record gate status.
      const res = await fetch(`${BASE}/api/records/${encodeURIComponent(id)}/gate1`);
      if (!res.ok) throw new Error(`gate1 ${res.status}`);
      const j = (await res.json()) as { ok?: boolean; gate1?: { status?: string } | null; note?: string; error?: string };
      if (!j.ok) return { ok: false, note: j.error || "gate unavailable" };
      const st = j.gate1?.status ?? "not recorded";
      return { ok: true, note: `Gate 1 ${st} (${j.note || "record"})` };
    },
    catch: (e) => (e instanceof Error ? e : new Error(String(e))),
  });

// Real solve through bf /solve (proxied by the Hono gateway); returns a full record bundle.
export const solveRecord = (name: string, mass?: number, height?: number) =>
  Effect.tryPromise({
    try: async (): Promise<EvalResult> => {
      const q = new URLSearchParams({ moves: name, floor: "1.2", speed: "1" });
      if (mass) q.set("mass", String(mass));
      if (height) q.set("height", String(height));
      const res = await fetch(`${BASE}/api/solve?${q}`);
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
        note: `${r.id ?? name} · ${r.frames ?? 0} frames · Gate 1 ${r.gates?.gate1?.status ?? "not recorded"}`,
        bundle: j,
      };
    },
    catch: (e) => (e instanceof Error ? e : new Error(String(e))),
  });
