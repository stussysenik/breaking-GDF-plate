// Headless checks for the reference time mapping: a capture at another fps is
// matched to the stage by seconds, never by frame index, and is never frozen
// past its own end.
// Run: bun apps/studio/scripts/frames.check.ts
import { referenceFrames, referenceIndex } from "../src/engine/frames";

let checks = 0;
function check(name: string, ok: boolean, detail = "") {
  checks++;
  if (!ok) throw new Error(`FAIL ${name}${detail ? `: ${detail}` : ""}`);
  console.log(`ok ${name}`);
}

check("same fps is the identity", referenceIndex(42, 60, 1000, 60) === 42);
check("half rate reads twice the index", referenceIndex(30, 60, 1000, 120) === 60);
check("index clamps at the capture end", referenceIndex(9999, 60, 100, 120) === 99);
check("missing fps falls back to the stage", referenceIndex(30, 60, 1000, 0) === 30);

const fit = referenceFrames(100, 60, 100, 60, 10);
check("step keeps the grid and keys the end", fit.join(",") === "0,10,20,30,40,50,60,70,80,90,99", fit.join(","));
const half = referenceFrames(600, 60, 120, 120, 10);
check("a slower stage drops frames past the capture", half[half.length - 1] === 59, String(half[half.length - 1]));
check("the dropped tail is not frozen", half.every((f) => f <= 59));
check("empty reference keys nothing", referenceFrames(100, 60, 0, 60, 10).length === 0);
check("step below one is one", referenceFrames(3, 60, 3, 60, 0).join(",") === "0,1,2");

console.log(`${checks}/${checks} checks passed`);
