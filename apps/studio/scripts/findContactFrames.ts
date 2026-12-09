// Pick a record and two frames for the contact-gate probe: one with the wider
// set touching, one with nothing touching. Run:
// bun apps/studio/scripts/findContactFrames.ts
import { readFileSync } from "node:fs";
import { jointContacts } from "../src/engine/contacts";
import { JOINT_R } from "../src/engine/stage";

// The rig the Studio serves: its joint order is the one the browser indexes
// poses by, so a local copy could silently disagree.
const rig = (await (await fetch("http://127.0.0.1:8788/api/rig")).json()) as { joints: string[] };
const joints = rig.joints;
const web = new URL("../../web/", import.meta.url);

function report(id: string, kp: number[][][]) {
  if (!kp?.length) return;
  const sets = jointContacts(kp, joints, { radius: JOINT_R });
  const on = sets.map((s, f) => (s.size ? f : -1)).filter((f) => f >= 0);
  const off = sets.map((s, f) => (s.size ? -1 : f)).filter((f) => f >= 0);
  if (on.length && off.length) console.log(id, "contact", on[0], "airborne", off[0]);
}

const bundle = JSON.parse(readFileSync(new URL("records.json", web), "utf8"));
for (const r of bundle.records) report(r.id, r.keypoints);

for (const f of ["cmu-85-05", "cmu-85-06", "cmu-85-08", "cmu-85-10", "cmu-85-14"]) {
  const m = JSON.parse(readFileSync(new URL(`${f}.json`, web), "utf8"));
  report(m.id ?? f, m.keypoints);
}
