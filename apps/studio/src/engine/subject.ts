// Legacy subject facts (apps/web/index.html `deckSubject`): who is being
// solved, the floor friction and the two UI ceilings, then the record's own
// identity. Legacy's subject is centimetres; the record stores stature in
// millimetres, so the conversion lives here once. The UI values are the
// legacy defaults until the studio grows the matching controls.
import type { RecordItem } from "../../../../packages/contracts/src/index";

export type SubjectUi = { floor?: number; cellLimitN?: number; bwLimit?: number };

// Millimetres to legacy's centimetres, at most one decimal (1750 → 175).
export function cm(mm: number): number {
  return Math.round(mm) / 10;
}

export function subjectFacts(
  r: RecordItem | null | undefined,
  ui: SubjectUi = {},
): [string, string][] {
  const height = r?.height_mm != null ? cm(r.height_mm) : 175;
  const mass = r?.mass_kg ?? 70;
  return [
    ["Subject height", `${height} cm`],
    ["Subject mass", `${mass} kg`],
    ["Floor mu", Number(ui.floor ?? 1.2).toFixed(2)],
    ["Cell limit (UI)", `${ui.cellLimitN ?? 1500} N`],
    ["BW limit (UI)", `${Number(ui.bwLimit ?? 5).toFixed(1)} BW`],
  ];
}

export function recordIdentity(r: RecordItem | null | undefined): [string, string][] {
  return [
    ["Record", r?.id || "—"],
    ["Frames", `${r?.frames ?? "—"}`],
    ["FPS", `${r?.fps ?? "—"}`],
  ];
}

// The whole legacy panel, in its order; the UI renders the parts.
export function deckSubject(
  r: RecordItem | null | undefined,
  ui: SubjectUi = {},
): [string, string][] {
  return [...subjectFacts(r, ui), ...recordIdentity(r)];
}
