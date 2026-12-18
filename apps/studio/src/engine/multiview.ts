// The mv-bundle-1 loader. A bundle is self-describing or it is refused: the
// format, the units and every instant's joint counts are checked here, and a
// refusal names the field so the producer can be fixed from the message alone.
// The 25 px gate lives here too, so the stage and the residual table cannot
// disagree about what "pass" means.
import { Effect } from "effect";
import type { MvBundle, MvInstant, MvJoint2D } from "../../../../packages/contracts/src/index";

export const MV_GATE_PX = 25;

export class MvBundleError extends Error {
  readonly field: string;

  constructor(field: string, detail: string) {
    super(`mv-bundle-1 refused: ${field} ${detail}`);
    this.name = "MvBundleError";
    this.field = field;
  }
}

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

const isNumArray = (v: unknown, n: number): v is number[] =>
  Array.isArray(v) && v.length === n && v.every(isNum);

const isVec3 = (v: unknown): v is [number, number, number] =>
  Array.isArray(v) && v.length === 3 && v.every(isNum);

const isJoint = (v: unknown): v is MvJoint2D =>
  typeof v === "object" && v !== null &&
  Array.isArray((v as MvJoint2D).xy) && (v as MvJoint2D).xy.length === 2 &&
  (v as MvJoint2D).xy.every(isNum);

const checkInstant = (raw: unknown, i: number): MvInstant => {
  const at = `instants[${i}]`;
  if (typeof raw !== "object" || raw === null) throw new MvBundleError(at, "is not an object");
  const inst = raw as Record<string, unknown>;

  if (!isNum(inst.t)) throw new MvBundleError(`${at}.t`, "is missing or not a finite number");
  if (!isNum(inst.d)) throw new MvBundleError(`${at}.d`, "is missing or not a finite number");
  if (!isNumArray(inst.T_AB, 16)) throw new MvBundleError(`${at}.T_AB`, "must be 16 numbers (row-major 4x4)");
  if (!isNumArray(inst.K_A, 9)) throw new MvBundleError(`${at}.K_A`, "must be 9 numbers (row-major 3x3)");
  if (!isNumArray(inst.K_B, 9)) throw new MvBundleError(`${at}.K_B`, "must be 9 numbers (row-major 3x3)");
  if (!Array.isArray(inst.room) || !inst.room.every(isVec3)) {
    throw new MvBundleError(`${at}.room`, "must be an array of [x, y, z] meter points");
  }

  const a = inst.joints_A;
  const b = inst.joints_B;
  if (!Array.isArray(a) || !a.every(isJoint)) throw new MvBundleError(`${at}.joints_A`, "must be an array of { xy: [x, y] }");
  if (!Array.isArray(b) || !b.every(isJoint)) throw new MvBundleError(`${at}.joints_B`, "must be an array of { xy: [x, y] }");
  if (a.length !== b.length) {
    throw new MvBundleError(`${at}.joints_B`, `has ${b.length} joints but joints_A has ${a.length}`);
  }

  const r = inst.residuals_px;
  if (!Array.isArray(r) || r.length !== a.length || !r.every((v) => v === null || isNum(v))) {
    throw new MvBundleError(`${at}.residuals_px`, `must be ${a.length} numbers or nulls, one per joint`);
  }

  return inst as MvInstant;
};

export const checkMvBundle = (raw: unknown): MvBundle => {
  if (typeof raw !== "object" || raw === null) throw new MvBundleError("bundle", "is not an object");
  const b = raw as Record<string, unknown>;

  if (b.format !== "mv-bundle-1") {
    throw new MvBundleError("format", `expected "mv-bundle-1", got ${JSON.stringify(b.format)}`);
  }
  const units = b.units as Record<string, unknown> | undefined;
  if (typeof units !== "object" || units === null) {
    throw new MvBundleError("units", "is missing (world meters, image pixels)");
  }
  if (units.world !== "m") throw new MvBundleError("units.world", `expected "m", got ${JSON.stringify(units.world)}`);
  if (units.image !== "px") throw new MvBundleError("units.image", `expected "px", got ${JSON.stringify(units.image)}`);
  if (typeof b.take_A !== "string" || !b.take_A) throw new MvBundleError("take_A", "is missing");
  if (typeof b.take_B !== "string" || !b.take_B) throw new MvBundleError("take_B", "is missing");
  if (!isNum(b.fps) || b.fps <= 0) throw new MvBundleError("fps", "must be a positive number");
  if (!Array.isArray(b.instants) || b.instants.length === 0) {
    throw new MvBundleError("instants", "must be a non-empty array");
  }

  const instants = b.instants.map(checkInstant);

  if (b.joint_names !== undefined) {
    const names = b.joint_names;
    if (!Array.isArray(names) || !names.every((n) => typeof n === "string")) {
      throw new MvBundleError("joint_names", "must be an array of strings");
    }
    if (names.length !== instants[0].joints_A.length) {
      throw new MvBundleError("joint_names", `has ${names.length} names but instants[0] has ${instants[0].joints_A.length} joints`);
    }
  }

  return { ...(b as unknown as MvBundle), instants };
};

// Median over the joints both views measured; null when no joint was paired.
export const medianResidual = (instant: MvInstant): number | null => {
  const values = instant.residuals_px.filter((v): v is number => v !== null);
  if (values.length === 0) return null;
  const sorted = [...values].sort((x, y) => x - y);
  const mid = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

// Joint indices over the gate, in table order; the stage highlights exactly these.
export const failingJoints = (instant: MvInstant): number[] =>
  instant.residuals_px.flatMap((v, i) => (v !== null && v > MV_GATE_PX ? [i] : []));

export const loadMvBundle = (url: string) =>
  Effect.tryPromise({
    try: async () => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${url} ${res.status}`);
      return checkMvBundle(await res.json());
    },
    catch: (e) => (e instanceof Error ? e : new Error(String(e))),
  });
