// Legacy deck facts (apps/web/index.html `deckFacts`): the bundle's plate
// geometry with legacy's defaults, plus the record's peak/friction numbers
// formatted to three places or honestly said to be absent. Pure so the
// panel renders exactly what the helper returns.
import type { Bundle, RecordItem } from "../../../../packages/contracts/src/index";

export function recordFacts(
  b: Bundle | null | undefined,
  r: RecordItem | null | undefined,
): [string, string][] {
  const g1 = (r?.gates?.gate1?.numbers || {}) as Record<string, number | string>;
  const bb: Bundle = b || { records: [] };
  return [
    ["Deck", `${bb.deck_mm || 904} mm`],
    ["Grid", "3 x 3 tiles · 4 cells/tile"],
    ["Tile pitch", `${bb.tile_pitch_mm || 300} mm`],
    ["Cell offset", `${bb.cell_offset_mm || 85} mm`],
    ["Channels", (bb.channel_order || ["Q0", "Q1", "Q2", "Q3"]).join(", ")],
    ["Peak load", g1.peak_bw != null
      ? `${Number(g1.peak_bw).toFixed(3)} BW (${g1.peak_cell ?? "—"})`
      : "not in record"],
    ["Friction req", g1.friction_req != null
      ? `${Number(g1.friction_req).toFixed(3)} / mu ${g1.friction ?? "—"}`
      : "not in record"],
  ];
}
