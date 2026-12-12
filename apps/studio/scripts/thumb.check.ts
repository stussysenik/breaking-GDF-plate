// Headless checks for the library row preview (engine/thumb.ts).
// Run: bun apps/studio/scripts/thumb.check.ts
import { thumbFrameCount, thumbPose, thumbSourceFrame } from "../src/engine/thumb";

let checks = 0;
function check(name: string, ok: boolean) {
  checks++;
  if (!ok) throw new Error(`FAIL ${name}`);
  console.log(`ok ${name}`);
}

// A 2D COCO pose with n joints placed, the rest missing as a zero row.
const coco = (n: number) => Array.from({ length: 17 }, (_, i) => (i < n ? [10 + i * 2, 20 + i * 5] : [0, 0]));

check("no keypoints is no preview", thumbPose(undefined) === null && thumbPose([]) === null);
check("all-missing frame is no preview", thumbPose([[[0, 0], [0, 0, 0]]]) === null);

const t2d = thumbPose([coco(6), coco(12)], { space: "2d" });
check("2d picks the fullest frame", t2d?.frame === 1);
check("2d skips missing joints", t2d?.dots.length === 12);
check("2d draws coco bones", (t2d?.segs.length ?? 0) > 0);
check(
  "2d fits the box",
  !!t2d && [...t2d.dots, ...t2d.segs.flat()].every(([x, y]) => x >= 0 && x <= 64 && y >= 0 && y <= 48),
);

// A tie keeps the earliest frame: the preview never jumps between equal frames.
check("tie keeps the earliest frame", thumbPose([coco(5), coco(5)], { space: "2d" })?.frame === 0);

// 2D pixels are y-down; the drawing flips them so the feet sit at the bottom.
const flip = thumbPose([[[10, 10], [10, 100]]], { space: "2d" });
check("2d flips y", !!flip && flip.dots[1][1] > flip.dots[0][1]);

// 3D is z-up: z carries the height and y is ignored when z has the spread.
const zUp = thumbPose([[[1, 0, 1], [10, 50, 100]]], { space: "3d" });
check("3d reads z as up", !!zUp && zUp.dots[1][1] < zUp.dots[0][1]);

// Flat data with no z spread still reads as a figure, using y instead.
const flat = thumbPose([[[1, 0, 0], [10, 400, 0]]], { space: "3d" });
check("flat z falls back to y", !!flat && flat.dots[1][0] > flat.dots[0][0]);

// Bones are indexes into the record's own joint order; missing ends drop a line.
const boned = thumbPose([[[1, 1], [10, 10], [20, 1]]], { space: "3d", bones: [[0, 1], [1, 2], [0, 5]] });
check("bones draw only joined ends", boned?.segs.length === 2);

// Sampling: the fullest frame of a long clip is still found among the sampled
// ones (400 frames read every 7th), so the preview stays cheap and stable.
const long = Array.from({ length: 400 }, (_, i) => coco(i === 175 ? 17 : 3));
check("long clip samples and finds the fullest frame", thumbPose(long, { space: "2d" })?.frame === 175);

// Playback: an explicit frame wins over the fullest-frame search and clamps.
check("explicit frame draws that frame", thumbPose([coco(6), coco(12)], { space: "2d", frame: 1 })?.dots.length === 12);
check("explicit frame clamps high", thumbPose([coco(6), coco(12)], { space: "2d", frame: 99 })?.frame === 1);
check("explicit frame clamps low", thumbPose([coco(6), coco(12)], { space: "2d", frame: -3 })?.frame === 0);

// The playback sample count caps long clips and keeps short ones whole.
check("frame count caps", thumbFrameCount(Array.from({ length: 400 }, () => [])) === 48);
check("frame count keeps short clips", thumbFrameCount([[], []]) === 2);
check("frame count of nothing", thumbFrameCount(undefined) === 0);

// Playback position maps onto the clip's own frames, ends included.
check("source frame starts at 0", thumbSourceFrame(0, 48, 400) === 0);
check("source frame ends at the last", thumbSourceFrame(47, 48, 400) === 399);
check("source frame spans evenly", thumbSourceFrame(1, 5, 9) === 2 && thumbSourceFrame(3, 5, 9) === 6);
check("single-sample playback stays at 0", thumbSourceFrame(0, 1, 400) === 0);

// Every playback position of a real-length clip draws a pose: the animation
// never blinks to an empty frame.
const clip = Array.from({ length: 120 }, (_, i) => coco(17 - (i % 3)));
const count = thumbFrameCount(clip);
const poses = Array.from({ length: count }, (_, i) => thumbPose(clip, { space: "2d", frame: thumbSourceFrame(i, count, clip.length) }));
check("every playback frame draws", poses.every((p) => p !== null && p.dots.length > 0));

console.log(`\n${checks} checks passed`);
