// Headless checks for the combo queue: pure list edits (move, duplicate) and
// the joined build rebasing keys by cumulative frames.
// Run: bun apps/studio/scripts/combo.check.ts
import type { RecordItem } from "../../../packages/contracts/src/index";
import { buildCombo, duplicatePick, movePick, type ComboPick } from "../src/engine/combo";

let checks = 0;
function check(name: string, ok: boolean) {
  checks++;
  if (!ok) throw new Error(`FAIL ${name}`);
  console.log(`ok ${name}`);
}

const q = ["a", "b", "c"];
check("move up swaps", JSON.stringify(movePick(q, 1, -1)) === JSON.stringify(["b", "a", "c"]));
check("move down swaps", JSON.stringify(movePick(q, 1, 1)) === JSON.stringify(["a", "c", "b"]));
check("first up is a no-op", JSON.stringify(movePick(q, 0, -1)) === JSON.stringify(q));
check("last down is a no-op", JSON.stringify(movePick(q, 2, 1)) === JSON.stringify(q));
check("out of range is a no-op", JSON.stringify(movePick(q, 9, 1)) === JSON.stringify(q));
check("the source array is never mutated", JSON.stringify(q) === JSON.stringify(["a", "b", "c"]));
check("duplicate inserts after", JSON.stringify(duplicatePick(q, 1)) === JSON.stringify(["a", "b", "b", "c"]));
check("duplicate of a miss is a no-op", JSON.stringify(duplicatePick(q, 7)) === JSON.stringify(q));

const frame = () => [[[0, 0, 0], [0, 0, 0], [0, 0, 0]]];
const pick = (id: string, n: number): ComboPick => ({
  rec: { id, fps: 30, keypoints: Array.from({ length: n }, frame), tags: [] } as unknown as RecordItem,
  keys: [{ frame: 0, pose: frame()[0] }],
  curves: [],
});

const one = buildCombo([pick("a", 2)]);
check("one pick is refused", "error" in one);
const joined = buildCombo([pick("a", 2), pick("b", 3)]);
check("two picks join", !("error" in joined) && joined.frames === 5);
check("keys rebase onto the joined timeline", !("error" in joined) && joined.keys.map((k) => k.frame).join(",") === "0,2");
check("the id names the order", !("error" in joined) && joined.id.includes("a → b"));

console.log(`${checks}/${checks} checks passed`);
