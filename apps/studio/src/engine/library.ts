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

// Legacy row status: an explicit gate verdict wins, else a validated tag
// reads PASS and everything else is still motion-only.
type Gated = { gates?: { gate1?: { status?: string } }; tags?: string[] };

export function statusOf(r: Gated): string {
  return r.gates?.gate1?.status || ((r.tags || []).includes("validated") ? "PASS" : "MOTION");
}

// Legacy `provenanceOf`: the record's source (falling back to the bundle's)
// decides the label by substring; an unrecognised source is shown as-is.
type Sourced = { source?: string };

export function provenanceOf(r: Sourced, bundleSource?: string): string {
  const src = (r.source || bundleSource || "unknown").toLowerCase();
  if (src.includes("aist")) return "AIST++ mocap";
  if (src.includes("smpl")) return "AIST++ mocap";
  if (src.includes("lafan")) return "LAFAN1 mocap";
  if (src.includes("cmu") || src.includes("mocap") || src.includes("bvh")) return "CMU mocap";
  if (src.includes("lift") || src.includes("2d")) return "2D lift";
  if (src.includes("physics") || src.includes("solve")) return "Physics-solved";
  if (src.includes("author")) return "Authored";
  return r.source || bundleSource || "Recorded";
}

// Licence chip: the pill shows a short label, its title carries the full text.
type Licensed = { license?: string };

export function licenseOf(r: Licensed): string {
  return r.license?.trim() || "no licence declared";
}

export function licenseLabel(r: Licensed): string {
  const s = licenseOf(r).toLowerCase();
  if (s.includes("cmu")) return "CMU attribution";
  if (s.includes("aist")) return "AIST research-only";
  if (s.includes("lafan")) return "LAFAN1 non-commercial";
  if (s.includes("cc-by") || s.includes("cc by")) return "CC BY";
  if (s.includes("mit")) return "MIT";
  if (s === "no licence declared") return "no licence";
  return "see licence";
}
