// Motion sources: any capture that arrives as frames of joint positions
// animates the same transport. 3D is bf's motion-1 export: 25 rig joints in
// mm. 2D is source-native pixels (BRACE COCO-17) with a per-frame torso scale
// and detector box; it is never fed through the 3D pose math.
import { spaceOf, type RecordItem } from "../../../../packages/contracts/src/index";

// The CMU breaking captures converted into apps/web (served by bf serve).
export const MOTION_FILES = [
  "/cmu-85-05.json",
  "/cmu-85-06.json",
  "/cmu-85-08.json",
  "/cmu-85-10.json",
  "/cmu-85-14.json",
] as const;

// Extra captures live in gitignored served folders (research licences), so
// each one is discovered through a manifest written beside it. No manifest
// means that dataset is not installed, which is not an error.
// B-Boy game clips are not listed here: their library is 5,000+ clips, so
// bboy.ts loads the manifest and one clip binary on demand instead.
export const EXTRA_MANIFESTS = ["/aist/index.json", "/lafan1/index.json", "/brace/index.json"] as const;

type MotionFile = {
  id?: string;
  name?: string;
  fps?: number;
  frames?: number;
  keypoints?: unknown[];
  source?: string;
  license?: string;
  subject_height_mm?: number;
  space?: "2d" | "3d";
  units?: "mm" | "px";
  joints?: string[];
  torso_scale?: number[];
  box?: number[][];
  gate?: number[];
};

const FAMILY: Record<string, string> = { smpl: "AIST", lafan: "LAFAN1", brace: "BRACE", cmu: "CMU", bboy: "B-BOY" };

// motion-1 / capture records only. clip-1 is converted by clips.ts
// (clipToRecord) so skeleton mapping and provenance stay explicit.
export function motionRecord(raw: unknown): RecordItem | null {
  const m = raw as MotionFile | null;
  if (!m || !Array.isArray(m.keypoints) || !m.keypoints.length) return null;
  const src = (m.source || "").toLowerCase();
  const label = Object.entries(FAMILY).find(([k]) => src.includes(k))?.[1] ?? "CMU";
  const space = m.space === "2d" ? "2d" : undefined;
  return {
    id: m.id ?? "mocap",
    // The space is part of the name: a 2D clip must never read as a 3D one.
    name: m.name ? `${label}${space === "2d" ? " 2D" : ""} ${m.name}` : m.id,
    fps: m.fps,
    frames: m.frames ?? m.keypoints.length,
    keypoints: m.keypoints,
    source: m.source,
    license: m.license,
    height_mm: m.subject_height_mm,
    space,
    units: m.units,
    joints: m.joints,
    torso_scale: m.torso_scale,
    box: m.box,
    gate: m.gate,
  };
}

// A manifest is local dev data, so its entries are only trusted as plain
// file names inside the manifest's own folder.
async function manifestFiles(manifest: string): Promise<string[]> {
  try {
    // Manifests are local dev data that changes as datasets convert; the
    // browser's heuristic cache would otherwise serve a stale list.
    const res = await fetch(manifest, { cache: "no-store" });
    if (!res.ok) return [];
    const list = (await res.json()) as unknown;
    if (!Array.isArray(list)) return [];
    const dir = manifest.slice(0, manifest.lastIndexOf("/") + 1);
    return list
      .filter((f): f is string => typeof f === "string" && /^[\w.-]+\.json$/.test(f))
      .map((f) => `${dir}${f}`);
  } catch {
    return [];
  }
}

async function extraFiles(): Promise<string[]> {
  return (await Promise.all(EXTRA_MANIFESTS.map(manifestFiles))).flat();
}

// A missing file is not a failure of the Studio: skip it and keep the rest.
// The failures are returned, never swallowed, so the status area can say how
// many clips did not load.
export type MotionLoad = { records: RecordItem[]; failed: string[] };
export async function loadMotion(urls: readonly string[] = MOTION_FILES): Promise<MotionLoad> {
  const all = [...urls, ...(await extraFiles())];
  const results = await Promise.allSettled(
    all.map(async (url) => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${url} ${res.status}`);
      return motionRecord(await res.json());
    }),
  );
  const records: RecordItem[] = [];
  const failed: string[] = [];
  results.forEach((r, i) => {
    if (r.status === "fulfilled" && r.value) records.push(r.value);
    else failed.push(all[i]);
  });
  return { records, failed };
}

// What the Studio can honestly say about a record's space, for the chip and
// the viewport switch. A 2D record has no depth; it never claims 3D.
export function spaceNote(r: Pick<RecordItem, "space" | "units"> | null | undefined): string {
  return spaceOf(r ?? {}) === "2d"
    ? `2D${r?.units === "px" ? " · px" : ""} · no depth`
    : "3D · mm";
}
