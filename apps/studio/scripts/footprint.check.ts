// Headless checks for the neutral footprint: the projection decides the plate,
// a rest pose wins over frame 0, and nothing non-finite leaks into the numbers.
// Run: bun apps/studio/scripts/footprint.check.ts
import { FOOTPRINT_MARGIN_MM, neutralFootprint } from "../src/engine/footprint";

let checks = 0;
function check(name: string, ok: boolean) {
  checks++;
  if (!ok) throw new Error(`FAIL ${name}`);
  console.log(`ok ${name}`);
}

// A 100 x 60 rectangle: two joints are enough to bound the projection.
const kp = [
  [
    [0, 0, 950],
    [100, 60, 820],
    [50, 30, 400],
  ],
];
const fp = neutralFootprint(kp)!;
check("source is frame 0", fp.source === "frame0");
check("min is the projection's", fp.min[0] === 0 && fp.min[1] === 0);
check("max is the projection's", fp.max[0] === 100 && fp.max[1] === 60);
check("spans", fp.spanMm[0] === 100 && fp.spanMm[1] === 60);
check("center", fp.centerMm[0] === 50 && fp.centerMm[1] === 30);
check("square side covers the longer span with the margin", fp.sideMm === 100 + 2 * FOOTPRINT_MARGIN_MM);

// A declared rest pose is the neutral stance when a record carries one.
const rest = neutralFootprint(kp, { rest: [[-20, -10, 0], [20, 10, 0]] })!;
check("rest wins", rest.source === "rest");
check("rest span", rest.spanMm[0] === 40 && rest.spanMm[1] === 20);
check("rest side", rest.sideMm === 40 + 2 * FOOTPRINT_MARGIN_MM);

// z never enters: a pose high above the deck projects the same as one on it.
const high = neutralFootprint([[[0, 0, 1500], [100, 60, 1500]]])!;
check("z is ignored", high.spanMm[0] === 100 && high.spanMm[1] === 60);

// Non-finite joints are skipped, not propagated.
const nan = neutralFootprint([[[NaN, 5, 0], [0, 0, 0], [80, 40, 0]]])!;
check("nan skipped", nan.spanMm[0] === 80 && nan.spanMm[1] === 40);

check("no pose is null", neutralFootprint(undefined) === null);
check("empty frame is null", neutralFootprint([[]]) === null);

console.log(`${checks}/${checks} checks passed`);
