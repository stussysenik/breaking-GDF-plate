// Library classification: is a move upright groove or downward / inverted
// work? The tags an author set are the evidence (floor, powermove, inverted),
// and the pose can veto an untagged move (head below the pelvis at any frame).
// Pure, so the filter and the row label share one answer.
export type Regime = "up" | "down";
export type LibraryFilter = "all" | Regime;

const DOWN_TAGS = new Set(["floor", "powermove", "inverted", "hand-plant"]);

type Named = { id?: string; name?: string };

type Classified = Named & { tags?: string[]; keypoints?: unknown[] };

// Head and pelvis are the fixed first five joints (0 pelvis, 4 head); every
// served record uses the solver's 25-joint order.
const invertedPose = (keypoints: unknown[] | undefined): boolean => {
  const frames = keypoints as number[][][] | undefined;
  if (!frames?.length) return false;
  return frames.some((k) => k[4] && k[0] && k[4][2] < k[0][2]);
};

export function regimeOf(r: Classified): Regime {
  const tags = (r.tags || []).map((t) => t.toLowerCase());
  if (tags.includes("upright")) return "up";
  if (tags.some((t) => DOWN_TAGS.has(t))) return "down";
  if (invertedPose(r.keypoints)) return "down";
  // Nothing says otherwise: a move that never inverts and touches no floor
  // reads upright, whatever its name.
  return "up";
}

export function regimeLabel(r: Classified): string {
  return regimeOf(r) === "up" ? "upward groove" : "downward / inverted";
}

export function filterRecords<T extends Classified>(records: T[], filter: LibraryFilter): T[] {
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
  if (src.includes("brace")) return "BRACE 2D keypoints";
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
  if (s.includes("s-lab")) return "S-Lab non-commercial";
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

export type Family = "AIST++" | "BRACE" | "CMU" | "LAFAN1" | "Studio";
export type Genre = { code: string; label: string; family: Family };

type Categorized = Named & { source?: string };

// The dataset a record came from, reusing the provenance labels so the chip
// and the filter never disagree.
export function familyOf(r: Categorized, bundleSource?: string): Family {
  const p = provenanceOf(r, bundleSource);
  if (p.startsWith("AIST")) return "AIST++";
  if (p.startsWith("BRACE")) return "BRACE";
  if (p.startsWith("LAFAN")) return "LAFAN1";
  if (p.startsWith("CMU")) return "CMU";
  return "Studio";
}

// The AIST++ file name is the dataset's database row:
// g<genre>_s<sex>_c<camera>_d<dancer>_m<music>_ch<round>. Reading it is how a
// clip knows its battle, dancer and round without a second metadata file.
export type DanceMeta = {
  genre: string;
  genreLabel: string;
  sex: "BM" | "FM";
  camera: string;
  dancer: string;
  music: string;
  round: string;
};

export const SEX_LABEL: Record<DanceMeta["sex"], string> = { BM: "male", FM: "female" };

const AIST_NAME = /(?:^|[\s_-])g([A-Z]{2})_s(BM|FM)_c([A-Za-z0-9]+)_d(\d+)_m([A-Z]{2}\d+)_ch(\d+)/;

export function danceMetaOf(r: Named): DanceMeta | null {
  const m = AIST_NAME.exec(`${r.id || ""} ${r.name || ""}`);
  if (!m) return null;
  return {
    genre: m[1],
    genreLabel: AIST_GENRES[m[1]] ?? m[1],
    sex: m[2] as DanceMeta["sex"],
    camera: m[3],
    dancer: `d${m[4]}`,
    music: `m${m[5]}`,
    round: `ch${m[6]}`,
  };
}

// Only sources with a real style code get a genre: AIST++'s gXX prefix and the
// CMU subject 85 breaking capture. Everything else says its family and stops.
export function genreOf(r: Categorized, bundleSource?: string): Genre | null {
  const family = familyOf(r, bundleSource);
  if (family === "AIST++") {
    const meta = danceMetaOf(r);
    return meta ? { code: `g${meta.genre}`, label: meta.genreLabel, family } : null;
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

// The library row's headline: the AIST row reads as a coaching title instead
// of a file name; the raw name stays one muted line below for copying.
export function titleOf(r: Named): string {
  const meta = danceMetaOf(r);
  if (!meta) return r.name || r.id || "";
  return `${meta.genreLabel} · Track ${meta.music} · Take ${meta.round} · Dancer ${meta.dancer}`;
}

export function detailIdOf(r: Named): string | null {
  const name = r.name ?? "", id = r.id ?? "";
  const raw = AIST_NAME.test(name) ? name : AIST_NAME.test(id) ? id : name || id;
  return !raw || raw === titleOf(r) ? null : raw;
}

// A battle is one music track in one genre: every AIST++ dancer who moves to
// that track is in it, and the ch numbers are the choreography's rounds.
export type Battle = { key: string; genre: Genre; music: string; label: string };

export function battleOf(r: Named): Battle | null {
  const meta = danceMetaOf(r);
  if (!meta) return null;
  const genre: Genre = { code: `g${meta.genre}`, label: meta.genreLabel, family: "AIST++" };
  return { key: `${genre.code}:${meta.music}`, genre, music: meta.music, label: `${meta.genreLabel} · ${meta.music}` };
}

export type BattleGroup<T> = Battle & { clips: T[]; rounds: string[]; dancers: string[] };

const natural = (a: string, b: string): number => a.localeCompare(b, undefined, { numeric: true });

// Battle order is the datasheet's: genre, then track, then round, then dancer.
export function battleGroups<T extends Named>(records: T[]): BattleGroup<T>[] {
  const groups = new Map<string, BattleGroup<T>>();
  for (const r of records) {
    const battle = battleOf(r);
    const meta = danceMetaOf(r);
    if (!battle || !meta) continue;
    const g = groups.get(battle.key) ?? { ...battle, clips: [], rounds: [], dancers: [] };
    g.clips.push(r);
    if (!g.rounds.includes(meta.round)) g.rounds.push(meta.round);
    if (!g.dancers.includes(meta.dancer)) g.dancers.push(meta.dancer);
    groups.set(battle.key, g);
  }
  const out = [...groups.values()];
  for (const g of out) {
    g.rounds.sort(natural);
    g.dancers.sort(natural);
    g.clips.sort((a, b) => {
      const ma = danceMetaOf(a)!, mb = danceMetaOf(b)!;
      return natural(ma.round, mb.round) || natural(ma.dancer, mb.dancer) || natural(ma.sex, mb.sex);
    });
  }
  return out.sort((a, b) => a.genre.label.localeCompare(b.genre.label) || natural(a.music, b.music));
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
