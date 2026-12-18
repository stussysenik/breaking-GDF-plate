// The shipped full-rate take, read as an mv-bundle-1 in the page. The npz
// carries the same fields the JSON bundle does (two views, one relative pose,
// room points per frame), so the stage sees one contract and the residual is
// recomputed from the pose written with it - never copied from an experiment.
import type { MvBundle, MvInstant, MvJoint2D } from "../../../../packages/contracts/src/index";
import { readNpy, readNpz, NpzError, type Npy } from "./npz.ts";
import { fundamental, mulVec3, transpose3, type Mat3 } from "./multiview.ts";

// bf.multiview.bundle.MIN_VISIBILITY: a joint below this is a missed joint.
const VIS_FLOOR = 0.5;

// Pixel Sampson distance of one correspondence, the same formula as
// bf.multiview.geometry.epipolar_residual.
export const sampsonPx = (F: Mat3, xA: readonly [number, number], xB: readonly [number, number]): number | null => {
  const Fx = mulVec3(F, [xA[0], xA[1], 1]);
  const Ft = mulVec3(transpose3(F), [xB[0], xB[1], 1]);
  const den = Fx[0] ** 2 + Fx[1] ** 2 + Ft[0] ** 2 + Ft[1] ** 2;
  if (!(den > 0)) return null;
  const r2 = (xB[0] * Fx[0] + xB[1] * Fx[1] + Fx[2]) ** 2 / den;
  return Number.isFinite(r2) ? Math.sqrt(r2) : null;
};

const f8 = (n: Npy): Float64Array => {
  if (!(n.data instanceof Float64Array)) throw new NpzError("dtype", `expected float64, got ${n.descr}`);
  return n.data;
};

const shapeIs = (n: Npy, want: readonly number[], field: string) => {
  const ok = n.shape.length === want.length && want.every((w, i) => w < 0 || w === n.shape[i]);
  if (!ok) throw new NpzError(field, `has shape (${n.shape.join(", ")}), expected (${want.map((w) => (w < 0 ? "…" : w)).join(", ")})`);
};

const mat3At = (a: Float64Array, at: number): Mat3 => [a[at], a[at + 1], a[at + 2], a[at + 3], a[at + 4], a[at + 5], a[at + 6], a[at + 7], a[at + 8]];

const visible = (vis: number, x: number, y: number) => vis > VIS_FLOOR && Number.isFinite(x) && Number.isFinite(y);

// The take's t is a frame index; the bundle's t is seconds on the paired
// timeline. d stays as shipped (a time offset).
export const takeBundle = async (bytes: Uint8Array): Promise<MvBundle> => {
  const zip = await readNpz(bytes);
  const entry = (name: string): Npy => {
    const b = zip.get(name);
    if (!b) throw new NpzError(name, "is missing from the take");
    return readNpy(b);
  };
  const label = (name: string): string | undefined => {
    const n = entry(name);
    return Array.isArray(n.data) ? n.data[0] : undefined;
  };

  const fpsN = entry("fps.npy");
  const fps = f8(fpsN)[0];
  if (!(fps > 0)) throw new NpzError("fps", `must be positive, got ${fps}`);

  const t = f8(entry("t.npy"));
  const d = f8(entry("d.npy"));
  const n = t.length;
  const KA = f8(entry("K_A.npy"));
  const KB = f8(entry("K_B.npy"));
  shapeIs(entry("K_A.npy"), [3, 3], "K_A");
  shapeIs(entry("K_B.npy"), [3, 3], "K_B");
  const K_A = mat3At(KA, 0);
  const K_B = mat3At(KB, 0);
  const R = f8(entry("R.npy"));
  const tv = f8(entry("tvec.npy"));
  shapeIs(entry("R.npy"), [n, 3, 3], "R");
  shapeIs(entry("tvec.npy"), [n, 3], "tvec");
  const xyA = f8(entry("xy_A.npy"));
  const xyB = f8(entry("xy_B.npy"));
  const visA = f8(entry("vis_A.npy"));
  const visB = f8(entry("vis_B.npy"));
  shapeIs(entry("xy_A.npy"), [n, -1, 2], "xy_A");
  shapeIs(entry("xy_B.npy"), [n, -1, 2], "xy_B");
  const J = entry("xy_A.npy").shape[1];
  shapeIs(entry("xy_B.npy"), [n, J, 2], "xy_B");
  shapeIs(entry("vis_A.npy"), [n, J], "vis_A");
  shapeIs(entry("vis_B.npy"), [n, J], "vis_B");
  const room = f8(entry("room.npy"));
  shapeIs(entry("room.npy"), [n, -1, 3], "room");
  const RN = entry("room.npy").shape[1];

  const instants: MvInstant[] = [];
  for (let i = 0; i < n; i++) {
    const o = i * 9;
    const p = i * 3;
    const T_AB = [R[o], R[o + 1], R[o + 2], tv[p], R[o + 3], R[o + 4], R[o + 5], tv[p + 1], R[o + 6], R[o + 7], R[o + 8], tv[p + 2], 0, 0, 0, 1];
    const F = fundamental(K_A, K_B, T_AB);
    const joints_A: MvJoint2D[] = [];
    const joints_B: MvJoint2D[] = [];
    const residuals_px: (number | null)[] = [];
    for (let k = 0; k < J; k++) {
      const q = (i * J + k) * 2;
      const xA: [number, number] = [xyA[q], xyA[q + 1]];
      const xB: [number, number] = [xyB[q], xyB[q + 1]];
      const vA = visA[i * J + k];
      const vB = visB[i * J + k];
      joints_A.push({ xy: xA, visibility: vA });
      joints_B.push({ xy: xB, visibility: vB });
      residuals_px.push(F && visible(vA, xA[0], xA[1]) && visible(vB, xB[0], xB[1]) ? sampsonPx(F, xA, xB) : null);
    }
    const room_i: [number, number, number][] = [];
    for (let k = 0; k < RN; k++) {
      const q = (i * RN + k) * 3;
      const p: [number, number, number] = [room[q], room[q + 1], room[q + 2]];
      // A room point the scan did not measure is omitted, not drawn at NaN.
      if (p.every(Number.isFinite)) room_i.push(p);
    }
    instants.push({ t: t[i] / fps, d: d[i], T_AB, K_A: [...K_A], K_B: [...K_B], room: room_i, joints_A, joints_B, residuals_px });
  }

  const source = label("source.npy");
  return {
    format: "mv-bundle-1",
    units: { world: "m", image: "px" },
    take_A: label("take_A.npy") ?? "A",
    take_B: label("take_B.npy") ?? "B",
    fps,
    instants,
    ...(source ? { source } : {}),
  };
};
