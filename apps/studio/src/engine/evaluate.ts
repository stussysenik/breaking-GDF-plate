import { Effect } from "effect";
import { api } from "./api";

export type EvalResult = { ok: boolean; note: string; bundle?: unknown };

export type AuthoringParams = { mass_kg: number; height_mm: number; friction: number; speed: number; fps: number };
export type AuthoringLimbRole = {
  limb: string; role: "driving" | "assistive" | "neutral";
  drive_impulse_n_m_s: number; spin_share_pct: number; offset_share_pct: number; transverse_cancel_pct: number;
  contact_force_share_pct: number; peak_contact_force_share_pct: number;
};
export type AuthoringBlock = {
  input_hash: string;
  params: AuthoringParams & { g: number };
  frames: {
    com_mm: number[][]; support: { active_joints: string[][]; polygon_mm: number[][][]; pivot_mm: (number[] | null)[] };
    weight_share: (number | null)[]; airborne: boolean[]; mu_req: number[]; mu_limit: number[]; friction_ratio: (number | null)[]; residual_n: number[];
  };
  limb_roles: AuthoringLimbRole[] | null;
  attribution_unavailable: string | null;
  thresholds: Record<string, number>;
};

export type SolveState =
  | { status: "UNRUN"; reason: string; hash: string }
  | { status: "PENDING"; reason: string; hash: string }
  | { status: "ERROR"; reason: string; hash: string }
  | { status: "READY"; hash: string; note: string; bundle: unknown; authoring: AuthoringBlock | null; gate1?: { status?: string; reason?: string; numbers?: Record<string, unknown> } };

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

// Canonical input hash must match Python bf.solve.input_hash contract.
function canon(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(canon);
  if (v && typeof v === "object") {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(v as Record<string, unknown>).sort()) out[k] = canon((v as Record<string, unknown>)[k]);
    return out;
  }
  if (typeof v === "number") {
    if (!Number.isFinite(v)) return null;
    return Math.round(v * 1e6) / 1e6;
  }
  return v;
}

function round4(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(round4);
  if (typeof v === "number") return Math.round(v * 1e4) / 1e4;
  return v;
}

async function sha16(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function solveInputHash(input: {
  keypoints: unknown; fps: number; mass_kg: number; height_mm: number; friction: number; speed: number; macros?: unknown;
}): Promise<string> {
  const payload = {
    keypoints: canon(round4(input.keypoints)),
    fps: Math.round(input.fps * 1e6) / 1e6,
    mass_kg: Math.round(input.mass_kg * 1e6) / 1e6,
    height_mm: Math.round(input.height_mm * 1e6) / 1e6,
    friction: Math.round(input.friction * 1e6) / 1e6,
    speed: Math.round(input.speed * 1e6) / 1e6,
    macros: canon(input.macros ?? {}),
  };
  return sha16(JSON.stringify(payload));
}

export type SolveParams = { floor: number; speed: number; mass_kg?: number; height_mm?: number };

export type SolveTarget = {
  id: string;
  name: string;
  keypoints?: unknown[];
  fps?: number;
  mass_kg?: number;
  height_mm?: number;
  source?: string;
};

export const solveRecord = (target: SolveTarget, params: SolveParams = { floor: 1.2, speed: 1 }, signal?: AbortSignal) =>
  Effect.tryPromise({
    try: async (): Promise<EvalResult & { authoring?: AuthoringBlock | null; gate1?: { status?: string; reason?: string; numbers?: Record<string, unknown> } }> => {
      const q = new URLSearchParams({ floor: String(params.floor), speed: String(params.speed) });
      const mass = params.mass_kg ?? target.mass_kg;
      const height = params.height_mm ?? target.height_mm;
      if (mass) q.set("mass", String(mass));
      if (height) q.set("height", String(height / 10));
      const kp = target.keypoints?.length ? target.keypoints : null;
      const res = kp
        ? await fetch(api(`/api/solve?${q}`), {
            method: "POST",
            headers: { "content-type": "application/json" },
            signal,
            body: JSON.stringify({
              keypoints: kp,
              fps: target.fps ?? 60,
              name: target.id,
              source: target.source ?? "capture",
            }),
          })
        : await fetch(api(`/api/solve?${q}&moves=${encodeURIComponent(target.name)}`), { signal });
      if (!res.ok) throw new Error(`solve ${res.status}`);
      const j = (await res.json()) as {
        error?: string;
        records?: Array<{ id?: string; frames?: number; gates?: { gate1?: { status?: string; reason?: string; numbers?: Record<string, unknown> } }; authoring?: AuthoringBlock }>;
      };
      if (j.error) return { ok: false, note: j.error };
      const r = j.records?.[0];
      if (!r) return { ok: false, note: "solve returned no records" };
      const hash = r.authoring?.input_hash ? ` · ${r.authoring.input_hash.slice(0, 8)}` : "";
      return {
        ok: true,
        note: `${r.id ?? target.name} · ${r.frames ?? 0} frames · Gate 1 ${r.gates?.gate1?.status ?? "not recorded"}${hash}`,
        bundle: j,
        authoring: r.authoring ?? null,
        gate1: r.gates?.gate1,
      };
    },
    catch: (e) => (e instanceof Error ? e : new Error(String(e))),
  });
