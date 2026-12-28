import type { Bundle, RecordItem } from "../../../../packages/contracts/src/index";
import type { Clip1 } from "./clips";
import { parseSketch, type Sketch } from "./sketch";
import { parseRecipe, RECIPE_FORMAT, type Recipe } from "./recipe";

export type IntakeKind =
  | "sketch"
  | "recipe"
  | "bundle"
  | "record"
  | "bvh"
  | "clip-1"
  | "json-unknown"
  | "json-invalid"
  | "2d-data"
  | "2d-video"
  | "npz"
  | "unknown";

export type Intake = {
  kind: IntakeKind;
  label: string;
  provenance: string;
  note: string;
  sketch?: Sketch;
  recipe?: Recipe;
  bundle?: Bundle;
  clip?: Clip1;
};

const VIDEO = ["mp4", "mov", "webm", "m4v", "avi"];
const TEXT = ["json", "csv", "bvh", "txt", "motion"];
const NO_LIFT = "No 3D lift executed. A 2D source stays unverified until a bf lift/vision run records a 3D result.";

export const isTextIntake = (name: string): boolean => TEXT.includes(extOf(name));

export function extOf(name: string): string {
  return (name.split(".").pop() || "").toLowerCase();
}

const isRecord = (v: unknown): v is RecordItem =>
  !!v && typeof v === "object" && typeof (v as RecordItem).id === "string";

function asBundle(v: unknown): Bundle | null {
  if (Array.isArray(v)) return v.every(isRecord) && v.length ? { records: v } : null;
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (Array.isArray(o.records)) {
    const records = o.records.filter(isRecord);
    return records.length ? { ...(o as unknown as Bundle), records } : null;
  }
  return isRecord(v) ? { records: [v as RecordItem] } : null;
}

// Content decides when text is available (a .json that is a sketch, a .txt that is
// BVH); the extension only labels binary files, which are never faked into 3D.
export function intake(name: string, text?: string, size?: number): Intake {
  const ext = extOf(name);
  if (text != null && /^\s*HIERARCHY/m.test(text)) {
    return {
      kind: "bvh",
      label: "3D mocap (BVH)",
      provenance: "CMU/3D mocap source",
      note: "BVH is 3D mocap source. This view does not convert it; run `bf vision <file.bvh>` and import the resulting record.",
    };
  }
  if (text != null && ext === "json") {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch (e) {
      return { kind: "json-invalid", label: "invalid JSON", provenance: "unverified", note: `JSON did not parse (${(e as Error).message}); nothing loaded.` };
    }
    if ((parsed as { kind?: string })?.kind === "breakfloor.sketch") {
      const r = parseSketch(text);
      return r.ok
        ? {
            kind: "sketch",
            label: "breakfloor sketch",
            provenance: "Authored keyframes",
            note: `Sketch with ${r.sketch.keys.length} keys${r.sketch.name ? ` from ${r.sketch.name}` : ""}. Keys only; no physics was run.`,
            sketch: r.sketch,
          }
        : { kind: "json-invalid", label: "invalid sketch", provenance: "Authored keyframes", note: `Sketch envelope rejected: ${r.error}. Nothing loaded.` };
    }
    if ((parsed as { format?: string })?.format === RECIPE_FORMAT) {
      const r = parseRecipe(text);
      return r.ok
        ? {
            kind: "recipe",
            label: "breakfloor recipe",
            provenance: "Authored movement",
            note: `Recipe "${r.recipe.name}" with ${r.recipe.keys.length} keys. Keys only; no physics was run.`,
            recipe: r.recipe,
          }
        : { kind: "json-invalid", label: "invalid recipe", provenance: "Authored movement", note: `Recipe rejected: ${r.error}. Nothing loaded.` };
    }
    const c = parsed as Record<string, unknown> | null;
    if (
      c && typeof c === "object" &&
      c.skeleton && typeof c.skeleton === "object" &&
      Array.isArray(c.tracks) &&
      c.provenance && typeof c.provenance === "object"
    ) {
      const clip = c as unknown as Clip1;
      const src = clip.source?.file ?? clip.source?.game ?? "clip";
      const keys = clip.tracks.reduce((n, t) => n + (Array.isArray(t.keys) ? t.keys.length : 0), 0);
      const method = clip.provenance?.method ?? "unknown";
      return {
        kind: "clip-1",
        label: "clip-1 motion clip",
        provenance: `${method} · ${src}`,
        note: `clip-1 from ${src} · ${clip.skeleton.joints.length} joints · ${keys} keys · method ${method}. Replay fidelity applies, not physics.`,
        clip,
      };
    }
    const b = asBundle(parsed);
    if (b) {
      const n = b.records.length;
      return {
        kind: n === 1 ? "record" : "bundle",
        label: n === 1 ? "record" : "bundle",
        provenance: "Record data (as filed)",
        note: `Loaded ${n} record${n === 1 ? "" : "s"} into the stage for inspection; no physics was run. Deck ${b.deck_mm ?? "default"} mm.`,
        bundle: b,
      };
    }
    return { kind: "json-unknown", label: "unknown JSON", provenance: "unknown", note: "JSON parsed but is not a breakfloor sketch, bundle or record. Nothing loaded." };
  }
  if (ext === "csv" || (text != null && ext === "txt")) {
    return { kind: "2d-data", label: "2D keypoints/data", provenance: "2D lift (unverified)", note: NO_LIFT };
  }
  if (VIDEO.includes(ext)) {
    return { kind: "2d-video", label: "2D video", provenance: "2D lift (unverified)", note: NO_LIFT };
  }
  if (ext === "npz") {
    return { kind: "npz", label: "3D/array (NPZ)", provenance: "record source file", note: "Binary array source. Convert with `bf motion ...`; no conversion or lift runs here. " + (size ? `${(size / 1024).toFixed(1)} KB.` : "") };
  }
  if (ext === "set") {
    return {
      kind: "clip-1",
      label: "PS2 .SET moveset (refused)",
      provenance: "PS2 .SET source",
      note: "Raw .bvh/.npz/.set refuse with exact CLI commands:\n  bf ps2set decode <file.set>\n  bf vision <file.bvh>\n  bf motion ... (for native binary)",
    };
  }
  if (ext === "json") {
    return { kind: "json-invalid", label: "JSON (unread)", provenance: "unverified", note: "JSON text was not available to inspect; nothing loaded." };
  }
  return { kind: "unknown", label: "unknown", provenance: "unknown", note: "No automatic import/lift run." };
}

// Legacy import panel rows (apps/web/index.html:4103-4110): file identity, the
// detected kind and an honest lift/solve line. The studio never fakes a lift,
// so the line names what actually happens to this kind instead.
export type FileInfo = { name: string; size: number; type?: string };

export function liftNote(kind: IntakeKind): string {
  if (kind === "sketch" || kind === "recipe") return "keys only (no physics)";
  if (kind === "bundle" || kind === "record") return "loaded as records (no re-solve)";
  if (kind === "bvh") return "not converted here (bf/mocap pipeline)";
  if (kind === "clip-1") return "loaded as clip-1 (no physics lift; provenance preserved)";
  if (kind === "2d-data" || kind === "2d-video") return "Not run (no fake 3D)";
  return "Not run";
}

export function fileMeta(r: Intake, f: FileInfo): [string, string][] {
  return [
    ["File", f.name],
    ["Size", `${(f.size / 1024).toFixed(1)} KB`],
    ["Type", f.type || extOf(f.name) || "unknown"],
    ["Detected kind", r.label],
    ["Provenance label", r.provenance],
    ["Lift/solve", liftNote(r.kind)],
  ];
}
