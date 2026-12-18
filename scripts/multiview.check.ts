// Headless check for the mv-bundle-1 loader, run with:
//   node scripts/multiview.check.ts
// One valid fixture must load, each malformed fixture must be refused with the
// offending field named, and a joint over the 25 px gate must be flagged.
import assert from "node:assert/strict";

import {
  checkMvBundle,
  failingJoints,
  medianResidual,
  MvBundleError,
  MV_GATE_PX,
} from "../apps/studio/src/engine/multiview.ts";

const K = [720, 0, 480, 0, 720, 270, 0, 0, 1];
const T = [1, 0, 0, 0.5, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const joint = (x: number, y: number) => ({ xy: [x, y] as [number, number], visibility: 0.9 });

const instant = (overrides: Record<string, unknown> = {}) => ({
  t: 0,
  d: -5,
  T_AB: T,
  K_A: K,
  K_B: K,
  room: [[0, 0, 0], [1, 0, 0], [0, 1, 0]],
  joints_A: [joint(100, 200), joint(110, 210), joint(120, 220)],
  joints_B: [joint(300, 200), joint(310, 210), joint(320, 220)],
  residuals_px: [3.2, 82, null],
  ...overrides,
});

const valid = () => ({
  format: "mv-bundle-1",
  units: { world: "m", image: "px" },
  take_A: "T2A",
  take_B: "T2B",
  fps: 30,
  joint_names: ["left_hip", "right_hip", "neck"],
  instants: [instant(), instant({ t: 1 / 30 })],
});

const refused = (raw: unknown, field: string, ...named: string[]) => {
  assert.throws(
    () => checkMvBundle(raw),
    (e: unknown) =>
      e instanceof MvBundleError &&
      e.field === field &&
      named.every((n) => e.message.includes(n)),
    `expected a refusal naming ${field}${named.length ? ` and ${named.join(", ")}` : ""}`,
  );
};

let failed = 0;
const ok = (name: string, fn: () => void) => {
  try {
    fn();
    console.log(`ok ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`not ok ${name}`);
    console.error(`  ${e instanceof Error ? e.message : String(e)}`);
  }
};

ok("valid fixture loads", () => {
  const bundle = checkMvBundle(valid());
  assert.equal(bundle.instants.length, 2);
  assert.equal(bundle.units.world, "m");
});

ok("missing format is refused and named", () => {
  const raw: Record<string, unknown> = valid();
  delete raw.format;
  refused(raw, "format");
});

ok("unit-less bundle is refused and names units", () => {
  const raw: Record<string, unknown> = valid();
  delete raw.units;
  refused(raw, "units");
});

ok("wrong image unit is refused and names units.image", () => {
  const raw = valid();
  raw.units = { world: "m", image: "mm" } as never;
  refused(raw, "units.image");
});

ok("instant 7 with 32 joints in A and 25 in B is refused, both counts named", () => {
  const raw = valid();
  raw.instants = Array.from({ length: 8 }, (_, i) =>
    i === 7
      ? instant({
          joints_A: Array.from({ length: 32 }, (_, j) => joint(j, j)),
          joints_B: Array.from({ length: 25 }, (_, j) => joint(j, j)),
          residuals_px: Array.from({ length: 32 }, () => 1),
        })
      : instant({ t: i / 30 }),
  ) as never;
  refused(raw, "instants[7].joints_B", "32", "25");
});

ok("a residual row of the wrong length is refused", () => {
  refused(validWith({ residuals_px: [1, 2] }), "instants[0].residuals_px");
});

ok("joints above the gate are flagged, passing and missed joints are not", () => {
  const [first] = checkMvBundle(valid()).instants;
  assert.deepEqual(failingJoints(first), [1]);
  assert.equal(MV_GATE_PX, 25);
  assert.equal(medianResidual(first), 42.6);
});

ok("an unpaired instant has no median", () => {
  const [only] = checkMvBundle(validWith({ residuals_px: [null, null, null] })).instants;
  assert.equal(medianResidual(only), null);
  assert.deepEqual(failingJoints(only), []);
});

function validWith(overrides: Record<string, unknown>) {
  const raw = valid();
  raw.instants = [instant(overrides) as never, instant({ t: 1 / 30 }) as never];
  return raw;
}

if (failed > 0) {
  console.error(`\n${failed} check(s) failed`);
  process.exit(1);
}
console.log("\nmultiview check: all passed");
