// Headless checks for the contact summary: the wider per-joint set decides,
// and the four limb rows are a view over it. Run:
// bun apps/studio/scripts/contacts.check.ts
import { contactCells, jointContacts } from "../src/engine/contacts";

let checks = 0;
function check(name: string, ok: boolean) {
  checks++;
  if (!ok) throw new Error(`FAIL ${name}`);
  console.log(`ok ${name}`);
}

const joints = ["l_knee", "l_hand", "l_heel", "r_hand", "r_toe"];
// One frame, everything 800 mm up except the left knee on the deck and the
// left hand 20 mm up.
const kp = [
  [
    [0, 0, 0],
    [0, 0, 20],
    [0, 0, 800],
    [0, 0, 800],
    [0, 0, 800],
  ],
];

const set = jointContacts(kp, joints)[0];
check("knee at the deck is a contact", set.has(0));
check("a joint 20 mm up is not", !set.has(1));

// Radius moves the test: a 12 mm hand surface at 20 mm is 8 mm up.
const wide = jointContacts(kp, joints, { radius: { l_hand: 12 } })[0];
check("radius brings the hand in", wide.has(1));

// Rows summarise the set: the knee has no row, the hand does.
const plain = contactCells(kp, joints);
check("knee makes no limb row", !plain.some((c) => c.row === 2 && c.f === 0) && plain.length === 0);
const cells = contactCells(kp, joints, { radius: { l_hand: 12 } });
check("hand row from the wider set", cells.length === 1 && cells[0].row === 0 && cells[0].f === 0);
check("alpha fades with surface height", Math.abs(cells[0].alpha - (1 - 8 / 24)) < 1e-9);
check("no skate on a still plant", !cells[0].skate);

// A plant that slides 5 mm in one frame is flagged.
const slide = [
  [
    [0, 0, 800],
    [0, 0, 0],
    [0, 0, 800],
    [0, 0, 800],
    [0, 0, 800],
  ],
  [
    [0, 0, 800],
    [5, 0, 0],
    [0, 0, 800],
    [0, 0, 800],
    [0, 0, 800],
  ],
];
check("a sliding plant is flagged", contactCells(slide, joints)[0].skate);

console.log(`${checks}/${checks} checks passed`);
