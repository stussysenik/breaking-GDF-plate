// B-Boy PS2 clip library: one manifest plus one compact binary per moveset.
// The manifest carries the clip table (id, length, start frame, duration) so
// the picker stays small; a clip's frames are fetched on demand and decoded
// from int16 millimetres (frame → 25 joints → x, y, z). Pure decode is
// separate from fetch so tests can read the files directly.
import type { RecordItem } from "../../../../packages/contracts/src/index";

export const BBOY_MANIFEST = "/bboy/manifest.json";
export const BBOY_MOVEBOOK = "/bboy/movebook.json";
// Creator category names, most useful showcase order first.
export const BBOY_CATEGORY_ORDER = ["PowerMove", "Freeze", "Footwork", "TopRock", "Diss", "Other"] as const;
export const BBOY_FORMAT = "bboy-motion-bin";
export const BBOY_VERSION = 1;
export const BBOY_HEADER = 16;
export const BBOY_MAGIC = "BFBB";

export type BboyClipMeta = {
  id: string;
  name: string;
  index: number;
  frames: number;
  start: number;
  duration: number;
  // Creator category name from the pose (manifest category_basis: "pose").
  category?: string;
  // PowerMove clips: kept so older readers keep working.
  powermove?: boolean;
};
export type BboyMovebookMove = {
  id: string;
  label: string;
  category: string;
  accent: boolean;
  locked: boolean;
  chars: string[];
  slots: string[];
};
export type BboyMovebook = {
  format: "bboy-movebook";
  version: number;
  categories: Record<string, string[]>;
  moves: BboyMovebookMove[];
};
export type BboyChar = {
  char: string;
  file: string;
  set: string;
  skeleton: string;
  clips: BboyClipMeta[];
};
export type BboyManifest = {
  format: typeof BBOY_FORMAT;
  version: number;
  fps: number;
  joints: string[];
  units: "mm";
  license?: string;
  chars: BboyChar[];
};

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

export function parseBboyManifest(raw: unknown): BboyManifest | null {
  if (!isObj(raw) || raw.format !== BBOY_FORMAT || raw.version !== BBOY_VERSION) return null;
  if (typeof raw.fps !== "number" || !Array.isArray(raw.joints) || !raw.joints.length) return null;
  if (!Array.isArray(raw.chars)) return null;
  const chars: BboyChar[] = [];
  for (const c of raw.chars) {
    if (!isObj(c) || typeof c.char !== "string" || typeof c.file !== "string" || !Array.isArray(c.clips)) return null;
    if (!/^[\w.-]+\.bin$/.test(c.file)) return null;
    const clips: BboyClipMeta[] = [];
    for (const k of c.clips) {
      if (
        !isObj(k) || typeof k.id !== "string" || typeof k.frames !== "number" ||
        typeof k.start !== "number" || !Number.isInteger(k.frames) || k.frames < 2
      ) return null;
      clips.push({
        id: k.id,
        name: typeof k.name === "string" ? k.name : k.id,
        index: typeof k.index === "number" ? k.index : clips.length,
        frames: k.frames,
        start: k.start,
        duration: typeof k.duration === "number" ? k.duration : 0,
        ...(typeof k.category === "string" ? { category: k.category } : {}),
        ...(k.powermove === true ? { powermove: true } : {}),
      });
    }
    chars.push({
      char: c.char,
      file: c.file,
      set: typeof c.set === "string" ? c.set : c.char,
      skeleton: typeof c.skeleton === "string" ? c.skeleton : "",
      clips,
    });
  }
  return {
    format: BBOY_FORMAT,
    version: BBOY_VERSION,
    fps: raw.fps,
    joints: raw.joints.map(String),
    units: "mm",
    ...(typeof raw.license === "string" ? { license: raw.license } : {}),
    chars,
  };
}

export function findBboyClip(m: BboyManifest, id: string): { char: BboyChar; clip: BboyClipMeta } | null {
  for (const char of m.chars) {
    const clip = char.clips.find((c) => c.id === id);
    if (clip) return { char, clip };
  }
  return null;
}

// Binary layout: 16-byte header + frame-major int16 little-endian triples.
export function decodeBboyClip(
  m: BboyManifest,
  buf: ArrayBuffer,
  char: BboyChar,
  clip: BboyClipMeta,
): RecordItem | null {
  if (buf.byteLength < BBOY_HEADER) return null;
  const dv = new DataView(buf);
  const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
  if (magic !== BBOY_MAGIC) return null;
  if (dv.getUint32(4, true) !== BBOY_VERSION) return null;
  const joints = dv.getUint32(8, true);
  const frames = dv.getUint32(12, true);
  if (joints !== m.joints.length || clip.start + clip.frames > frames) return null;
  const stride = joints * 3;
  const need = BBOY_HEADER + frames * stride * 2;
  if (buf.byteLength < need) return null;
  const keypoints: number[][][] = [];
  for (let f = 0; f < clip.frames; f++) {
    const frame: number[][] = [];
    let off = BBOY_HEADER + (clip.start + f) * stride * 2;
    for (let j = 0; j < joints; j++) {
      frame.push([dv.getInt16(off, true), dv.getInt16(off + 2, true), dv.getInt16(off + 4, true)]);
      off += 6;
    }
    keypoints.push(frame);
  }
  return {
    id: clip.id,
    name: `B-BOY ${clip.name}`,
    fps: m.fps,
    frames: clip.frames,
    keypoints,
    source: "bboy-ps2",
    license: m.license,
    height_mm: 1720,
    space: "3d",
    units: "mm",
    joints: [...m.joints],
  };
}

type FetchLike = (url: string) => Promise<Response>;

async function fetchJson(url: string, f: FetchLike): Promise<unknown> {
  const res = await f(url);
  if (!res.ok) throw new Error(`${url} ${res.status}`);
  return res.json();
}

const binCache = new Map<string, ArrayBuffer>();

export async function loadBboyManifest(f: FetchLike = fetch): Promise<BboyManifest | null> {
  try {
    return parseBboyManifest(await fetchJson(BBOY_MANIFEST, f));
  } catch {
    return null;
  }
}

export function parseBboyMovebook(raw: unknown): BboyMovebook | null {
  if (!isObj(raw) || raw.format !== "bboy-movebook" || raw.version !== 1) return null;
  if (!isObj(raw.categories) || !Array.isArray(raw.moves)) return null;
  const categories: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(raw.categories)) if (Array.isArray(v)) categories[k] = v.map(String);
  const moves: BboyMovebookMove[] = [];
  for (const m of raw.moves) {
    if (!isObj(m) || typeof m.id !== "string" || typeof m.category !== "string") return null;
    moves.push({
      id: m.id,
      label: typeof m.label === "string" ? m.label : m.id,
      category: m.category,
      accent: m.accent === true,
      locked: m.locked === true,
      chars: Array.isArray(m.chars) ? m.chars.map(String) : [],
      slots: Array.isArray(m.slots) ? m.slots.map(String) : [],
    });
  }
  return { format: "bboy-movebook", version: 1, categories, moves };
}

export async function loadBboyMovebook(f: FetchLike = fetch): Promise<BboyMovebook | null> {
  try {
    return parseBboyMovebook(await fetchJson(BBOY_MOVEBOOK, f));
  } catch {
    return null;
  }
}

export async function loadBboyRecord(
  m: BboyManifest,
  id: string,
  f: FetchLike = fetch,
  cache: Map<string, ArrayBuffer> = binCache,
): Promise<RecordItem | null> {
  const hit = findBboyClip(m, id);
  if (!hit) return null;
  const dir = BBOY_MANIFEST.slice(0, BBOY_MANIFEST.lastIndexOf("/") + 1);
  const url = `${dir}${hit.char.file}`;
  try {
    let buf = cache.get(url);
    if (!buf) {
      const res = await f(url);
      if (!res.ok) return null;
      buf = await res.arrayBuffer();
      cache.set(url, buf);
    }
    return decodeBboyClip(m, buf, hit.char, hit.clip);
  } catch {
    return null;
  }
}
