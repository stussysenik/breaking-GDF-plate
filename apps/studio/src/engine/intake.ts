import type { Bundle, RecordItem } from "../../../../packages/contracts/src/index";
import { parseSketch, type Sketch } from "./sketch";

export type IntakeKind =
  | "sketch"
  | "bundle"
  | "record"
  | "bvh"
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
  bundle?: Bundle;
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
      note: "BVH is 3D mocap source. This view does not convert it; load it through the bf/mocap pipeline and import the resulting record.",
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
    return { kind: "npz", label: "3D/array (NPZ)", provenance: "record source file", note: "Binary array source. No conversion or lift runs here; use the bf pipeline. " + (size ? `${(size / 1024).toFixed(1)} KB.` : "") };
  }
  if (ext === "json") {
    return { kind: "json-invalid", label: "JSON (unread)", provenance: "unverified", note: "JSON text was not available to inspect; nothing loaded." };
  }
  return { kind: "unknown", label: "unknown", provenance: "unknown", note: "No automatic import/lift run." };
}
