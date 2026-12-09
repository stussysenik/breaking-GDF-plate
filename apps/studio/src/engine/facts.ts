// Legacy deck facts (apps/web/index.html `deckFacts`): the bundle's plate
// geometry with legacy's defaults, plus the record's peak/friction numbers
// formatted to three places or honestly said to be absent, plus the legacy
// rig camera rows. Pure so the panels render exactly what the helpers
// return, and split by meaning so each fact has one home: geometry in the
// hardware block, loads in diagnostics, cameras in the rig view.
import type { Bundle, RecordItem } from "../../../../packages/contracts/src/index";
import { FOOTPRINT_MARGIN_MM, neutralFootprint } from "./footprint";

type G1 = Record<string, number | string>;

export function deckFacts(b: Bundle | null | undefined): [string, string][] {
  const bb: Bundle = b || { records: [] };
  return [
    ["Deck", `${bb.deck_mm || 904} mm`],
    ["Grid", "3 x 3 tiles · 4 cells/tile"],
    ["Tile pitch", `${bb.tile_pitch_mm || 300} mm`],
    ["Cell offset", `${bb.cell_offset_mm || 85} mm`],
    ["Channels", (bb.channel_order || ["Q0", "Q1", "Q2", "Q3"]).join(", ")],
  ];
}

// The plate is sized from the neutral stance, so its facts name the source and
// the measured size next to the hardware deck it is compared against.
export function plateFacts(b: Bundle | null | undefined, r: RecordItem | null | undefined): [string, string][] {
  const deck = b?.deck_mm || 904;
  const fp = neutralFootprint(r?.keypoints as number[][][] | undefined);
  if (!fp) return [["Plate", `${deck} mm (no pose · hardware)`]];
  return [
    ["Plate neutral", `${fp.source} · ${Math.round(fp.spanMm[0])} × ${Math.round(fp.spanMm[1])} mm`],
    ["Plate side", `${Math.round(fp.sideMm)} mm (margin ${FOOTPRINT_MARGIN_MM}) vs deck ${deck} mm`],
  ];
}

export function loadFacts(r: RecordItem | null | undefined): [string, string][] {
  const g1 = (r?.gates?.gate1?.numbers || {}) as G1;
  return [
    ["Peak load", g1.peak_bw != null
      ? `${Number(g1.peak_bw).toFixed(3)} BW (${g1.peak_cell ?? "—"})`
      : "not in record"],
    ["Friction req", g1.friction_req != null
      ? `${Number(g1.friction_req).toFixed(3)} / mu ${g1.friction ?? "—"}`
      : "not in record"],
  ];
}

// Legacy renderRig camera rows (apps/web/index.html:4055-4061), with one
// correction: the served payload keeps K and t on the record (solve.py), not
// the bundle, so the honest missing-noun is the record. The rest of legacy's
// rig facts panel duplicates the hardware block and is not repeated here.
type CameraRecord = { K?: number[][][]; t?: number[][] };

export function cameraFacts(r: RecordItem | null | undefined): [string, string][] {
  const c = (r || {}) as RecordItem & CameraRecord;
  const K = c.K || [];
  const t = c.t || [];
  if (!K.length) return [["Cameras", "not in record (honest: missing)"]];
  return K.flatMap((k, i): [string, string][] => [
    [`Cam ${i} K[0][0]`, `${k?.[0]?.[0] ?? "—"}`],
    [`Cam ${i} t`, (t[i] || []).map((v) => Number(v).toFixed(0)).join(", ") || "—"],
  ]);
}

// The whole legacy panel, in its order; the UI renders the parts.
export function recordFacts(
  b: Bundle | null | undefined,
  r: RecordItem | null | undefined,
): [string, string][] {
  return [...deckFacts(b), ...loadFacts(r)];
}
