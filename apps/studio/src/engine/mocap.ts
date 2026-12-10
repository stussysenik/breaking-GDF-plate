// 3D motion sources: any capture that arrives as frames of 25 joint
// positions in mm animates the same skeleton. bf's motion-1 export is that
// shape already; this adapts it to the record the Studio plays.
import type { RecordItem } from "../../../../packages/contracts/src/index";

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
export const EXTRA_MANIFESTS = ["/aist/index.json", "/lafan1/index.json"] as const;

type MotionFile = {
  id?: string;
  name?: string;
  fps?: number;
  frames?: number;
  keypoints?: unknown[];
  source?: string;
  license?: string;
  subject_height_mm?: number;
};

export function motionRecord(raw: unknown): RecordItem | null {
  const m = raw as MotionFile | null;
  if (!m || !Array.isArray(m.keypoints) || !m.keypoints.length) return null;
  const src = (m.source || "").toLowerCase();
  const label = src.includes("smpl") ? "AIST" : src.includes("lafan") ? "LAFAN1" : "CMU";
  return {
    id: m.id ?? "mocap",
    name: m.name ? `${label} ${m.name}` : m.id,
    fps: m.fps,
    frames: m.frames ?? m.keypoints.length,
    keypoints: m.keypoints,
    source: m.source,
    license: m.license,
    height_mm: m.subject_height_mm,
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
