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

// AIST++ names every clip gXX_..., and XX is its dance genre: the dataset's
// own datasheet, read from the id instead of a second metadata file.
export const AIST_GENRES: Record<string, string> = {
  BR: "Break",
  HO: "House",
  JB: "Ballet Jazz",
  JS: "Street Jazz",
  KR: "Krump",
  LH: "LA-style Hip-hop",
  LO: "Lock",
  MH: "Middle Hip-hop",
  PO: "Pop",
  WA: "Waack",
};

export type Family = "AIST++" | "CMU" | "LAFAN1" | "Studio";
export type Genre = { code: string; label: string; family: Family };

type Categorized = Named & { source?: string };

// The dataset a record came from, reusing the provenance labels so the chip
// and the filter never disagree.
export function familyOf(r: Categorized, bundleSource?: string): Family {
  const p = provenanceOf(r, bundleSource);
  if (p.startsWith("AIST")) return "AIST++";
  if (p.startsWith("LAFAN")) return "LAFAN1";
  if (p.startsWith("CMU")) return "CMU";
  return "Studio";
}

// Only sources with a real style code get a genre: AIST++'s gXX prefix and the
// CMU subject 85 breaking capture. Everything else says its family and stops.
export function genreOf(r: Categorized, bundleSource?: string): Genre | null {
  const family = familyOf(r, bundleSource);
  if (family === "AIST++") {
    const m = /(?:^|[\s_-])g([A-Z]{2})_/.exec(`${r.id || ""} ${r.name || ""}`);
    const label = m ? AIST_GENRES[m[1]] : undefined;
    return m && label ? { code: `g${m[1]}`, label, family } : null;
  }
  if (family === "CMU" && /(^|\D)85[_-]/.test(`${r.id || ""} ${r.name || ""}`)) {
    return { code: "85", label: "Break", family };
  }
  return null;
}

export function catalogOf(r: Categorized, bundleSource?: string): string {
  const family = familyOf(r, bundleSource);
  const genre = genreOf(r, bundleSource);
  return genre ? `${family} · ${genre.label}` : family;
}

// How a clip was recorded. AIST++ is studio choreography by construction and
// mocap sources are captures; a name or tag that says cypher / battle /
// performance wins over that default, so footage is labelled the day it lands.
export type Setting = "choreography" | "cypher" | "battle" | "performance" | "capture" | "authored";

export const SETTING_ORDER: Setting[] = ["choreography", "cypher", "battle", "performance", "capture", "authored"];

export function settingOf(r: Categorized & { tags?: string[] }, bundleSource?: string): Setting {
  const text = `${r.id || ""} ${r.name || ""} ${(r.tags || []).join(" ")}`.toLowerCase();
  if (/cypher/.test(text)) return "cypher";
  if (/battle|competition/.test(text)) return "battle";
  if (/performance|showcase/.test(text)) return "performance";
  const family = familyOf(r, bundleSource);
  if (family === "AIST++") return "choreography";
  if (family === "Studio") return "authored";
  return "capture";
}

const SETTING_LABEL: Record<Setting, string> = {
  choreography: "choreography",
  cypher: "cypher",
  battle: "battle",
  performance: "performance",
  capture: "mocap capture",
  authored: "authored",
};

export function settingName(s: Setting): string {
  return SETTING_LABEL[s];
}

export function settingLabel(r: Categorized & { tags?: string[] }, bundleSource?: string): string {
  return settingName(settingOf(r, bundleSource));
}
