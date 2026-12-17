// Data-driven powermove mechanisms: catalog + generation over the bf server
// (GET /api/mechanisms, POST /api/generate, POST /api/analyze via the gateway).
// The server is the only generator; a refusal comes back named and the caller
// keeps whatever keys are already on stage.

import { api } from "./api";
import type {
  GeneratedKeys,
  PlantSide,
  PowermoveAnalysis,
  PowermoveMechanism,
} from "../../../../packages/contracts/src/index";

export type MechanismParams = {
  name: string;
  revolutions?: number;
  seconds_per_rev?: number;
  plant_side?: PlantSide;
  key_step?: number;
  height_mm?: number;
};

export async function fetchMechanisms(): Promise<PowermoveMechanism[]> {
  const res = await fetch(api("/api/mechanisms"));
  if (!res.ok) throw new Error(`mechanisms ${res.status}`);
  const j = (await res.json()) as { ok?: boolean; mechanisms?: PowermoveMechanism[] };
  if (!j.ok || !j.mechanisms) throw new Error("mechanisms unavailable");
  return j.mechanisms;
}

export async function generateMechanism(params: MechanismParams): Promise<GeneratedKeys> {
  const res = await fetch(api("/api/generate"), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(params),
  });
  const j = (await res.json()) as GeneratedKeys;
  if (!res.ok && j.ok) throw new Error(`generate ${res.status}`);
  return j;
}

export async function analyzeKeypoints(
  keypoints: number[][][],
  fps: number,
  massKg: number,
): Promise<PowermoveAnalysis> {
  const res = await fetch(api("/api/analyze"), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ keypoints, fps, mass_kg: massKg }),
  });
  const j = (await res.json()) as { ok?: boolean; analysis?: PowermoveAnalysis; reason?: string };
  if (!res.ok || !j.ok || !j.analysis) throw new Error(j.reason || `analyze ${res.status}`);
  return j.analysis;
}

