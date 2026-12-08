// Legacy library classification (apps/web/index.html `regimeOf`): the id and
// name together decide whether a move reads as upright groove or downward
// work. Pure, so the filter and the row label share one answer.
export type Regime = "up" | "down";
export type LibraryFilter = "all" | Regime;

const UP = /toprock|groove|uprock|bounce|lock|pop/;

type Named = { id?: string; name?: string };

export function regimeOf(r: Named): Regime {
  return UP.test(`${r.id || ""} ${r.name || ""}`.toLowerCase()) ? "up" : "down";
}

export function regimeLabel(r: Named): string {
  return regimeOf(r) === "up" ? "upward groove" : "downward / inverted";
}

export function filterRecords<T extends Named>(records: T[], filter: LibraryFilter): T[] {
  return filter === "all" ? records : records.filter((r) => regimeOf(r) === filter);
}
