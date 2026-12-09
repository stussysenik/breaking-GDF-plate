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
  return {
    id: m.id ?? "mocap",
    name: m.name ? `CMU ${m.name}` : m.id,
    fps: m.fps,
    frames: m.frames ?? m.keypoints.length,
    keypoints: m.keypoints,
    source: m.source,
    license: m.license,
    height_mm: m.subject_height_mm,
  };
}

// A missing file is not a failure of the Studio: skip it and keep the rest.
export async function loadMotion(urls: readonly string[] = MOTION_FILES): Promise<RecordItem[]> {
  const results = await Promise.allSettled(
    urls.map(async (url) => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${url} ${res.status}`);
      return motionRecord(await res.json());
    }),
  );
  return results.flatMap((r) => (r.status === "fulfilled" && r.value ? [r.value] : []));
}
