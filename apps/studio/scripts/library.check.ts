// Headless checks for the licence chip: short label for the pill, full text
// kept for the title. Run: bun apps/studio/scripts/library.check.ts
import { battleGroups, battleOf, danceMetaOf, detailIdOf, filterRecords, licenseLabel, licenseOf, provenanceOf, regimeLabel, regimeOf, titleOf } from "../src/engine/library";
import { addTag, loadTags, parseTags, removeTag, saveTags, tagCounts, tagsOf } from "../src/engine/tags";

let checks = 0;
function check(name: string, ok: boolean) {
  checks++;
  if (!ok) throw new Error(`FAIL ${name}`);
  console.log(`ok ${name}`);
}

const cmu = { license: "CMU Graphics Lab Motion Capture Database: free with attribution (mocap.cs.cmu.edu)" };
check("cmu label", licenseLabel(cmu) === "CMU attribution");
check("cmu full text kept", licenseOf(cmu).startsWith("CMU Graphics Lab"));
check("aist label", licenseLabel({ license: "AIST++ research licence" }) === "AIST research-only");
check("smpl provenance", provenanceOf({ source: "smpl" }) === "AIST++ mocap");
check("lafan label", licenseLabel({ license: "LAFAN1 (Ubisoft): CC BY-NC-ND 4.0" }) === "LAFAN1 non-commercial");
check("lafan provenance", provenanceOf({ source: "lafan1-bvh" }) === "LAFAN1 mocap");
check("cc-by label", licenseLabel({ license: "CC-BY-4.0" }) === "CC BY");
check("mit label", licenseLabel({ license: "MIT" }) === "MIT");
check("missing licence", licenseLabel({}) === "no licence");
check("missing licence text", licenseOf({}) === "no licence declared");
check("blank licence", licenseLabel({ license: "   " }) === "no licence");
check("unknown licence", licenseLabel({ license: "Some custom terms" }) === "see licence");

// The AIST++ name is the database row: every field parses out of it.
const clip = { id: "gBR_sBM_cAll_d04_mBR0_ch01", name: "break male d04" };
const meta = danceMetaOf(clip);
check("meta parses", meta !== null);
check("meta genre", meta?.genre === "BR" && meta?.genreLabel === "Break");
check("meta sex", meta?.sex === "BM");
check("meta camera", meta?.camera === "All");
check("meta dancer", meta?.dancer === "d04");
check("meta music", meta?.music === "mBR0");
check("meta round", meta?.round === "ch01");
check("meta rejects non-aist", danceMetaOf({ id: "cmu-85-01" }) === null);
check("battle key", battleOf(clip)?.key === "gBR:mBR0");
check("battle label", battleOf(clip)?.label === "Break · mBR0");

// The row headline reads as coaching language; the dataset row stays muted
// below it for copying, and a non-AIST record keeps its own name.
check("title reads coaching", titleOf(clip) === "Break · Track mBR0 · Take ch01 · Dancer d04");
check("raw row kept", detailIdOf(clip) === "gBR_sBM_cAll_d04_mBR0_ch01");
check("non-aist keeps its name", titleOf({ id: "cmu-85-01", name: "CMU 85_01" }) === "CMU 85_01");
check("non-aist has no raw line", detailIdOf({ id: "cmu-85-01", name: "CMU 85_01" }) === null);

const clips = [
  { id: "gBR_sBM_cAll_d05_mBR0_ch02" },
  { id: "gBR_sBM_cAll_d04_mBR0_ch10" },
  { id: "gBR_sBM_cAll_d04_mBR0_ch02" },
  { id: "gBR_sBM_cAll_d06_mBR1_ch01" },
  { id: "cmu-85-01" },
];
const battles = battleGroups(clips);
check("battles group by track", battles.length === 2);
check("battle clips only aist", battles[0].clips.length === 3);
check("battle rounds deduped", battles[0].rounds.join(",") === "ch02,ch10");
check("battle dancers sorted", battles[0].dancers.join(",") === "d04,d05");
check("battle round natural order", battles[0].clips.map((c) => c.id).join(" ") === "gBR_sBM_cAll_d04_mBR0_ch02 gBR_sBM_cAll_d05_mBR0_ch02 gBR_sBM_cAll_d04_mBR0_ch10");
check("battle track order", battles[0].music === "mBR0" && battles[1].music === "mBR1");

// Tags: normalized once, stored per id, and tolerant of junk in storage.
let tags = addTag({}, "a", "  #Fast Spin ");
check("tag normalized", tagsOf(tags, "a").join(",") === "fast spin");
tags = addTag(tags, "a", "fast spin");
check("tag deduped", tagsOf(tags, "a").length === 1);
tags = addTag(tags, "b", "footwork");
check("tag counts", tagCounts(tags).map((t) => `${t.tag}:${t.count}`).join(",") === "fast spin:1,footwork:1");
tags = removeTag(tags, "a", "fast spin");
check("tag removed", tagsOf(tags, "a").length === 0 && !("a" in tags));
check("parse rejects junk", Object.keys(parseTags({ a: "x", b: [1, "OK", "ok"], c: [] })).join(",") === "b");
check("parse normalizes", parseTags({ b: [" OK "] }).b.join(",") === "ok");

const mem = new Map<string, string>();
const storage = {
  get length() { return mem.size; },
  clear: () => mem.clear(),
  getItem: (k: string) => mem.get(k) ?? null,
  key: (i: number) => [...mem.keys()][i] ?? null,
  removeItem: (k: string) => { mem.delete(k); },
  setItem: (k: string, v: string) => { mem.set(k, v); },
} satisfies Storage;
check("tags round-trip", saveTags(tags, storage) && Object.keys(loadTags(storage)).length === Object.keys(tags).length);
check("tags absent storage", loadTags(null) && saveTags(tags, null) === false);
storage.setItem("breakfloor.tags", "{not json");
check("tags corrupt storage", Object.keys(loadTags(storage)).length === 0);

// Fault tolerance: blocked reads and a full quota are ordinary browser
// states, and the prototype id must never turn into phantom tags.
const broken = {
  getItem: () => { throw new Error("blocked"); },
  setItem: () => { throw new Error("quota"); },
} as unknown as Storage;
check("tags survive blocked reads", Object.keys(loadTags(broken)).length === 0);
check("tags report a refused save", saveTags(tags, broken) === false);
check("tags ignore the prototype id", Object.keys(parseTags(JSON.parse('{"__proto__":["x"],"a":["y"]}'))).join(",") === "a" && tagsOf(parseTags(JSON.parse('{"__proto__":["x"]}')), "__proto__").length === 0);

// Regime: the tags decide, the pose can veto, and an unmarked never-inverting
// move reads upright instead of the old everything-is-down default.
check("upright tag", regimeOf({ tags: ["upright"] }) === "up");
check("floor tag", regimeOf({ tags: ["floor", "hand-plant"] }) === "down");
check("powermove tag", regimeOf({ tags: ["powermove", "rotation"] }) === "down");
check("untagged stays up", regimeOf({}) === "up");
const uprightPose = [[[0, 0, 900], [0, 0, 1200], [0, 0, 1280], [0, 0, 1540], [0, 0, 1650]]];
const invertedPose = [[[0, 0, 900], [0, 0, 600], [0, 0, 500], [0, 0, 300], [0, 0, 100]]];
check("upright pose", regimeOf({ keypoints: uprightPose }) === "up");
check("inverted pose", regimeOf({ keypoints: invertedPose }) === "down");
check("freeze reads its pose", regimeOf({ tags: ["freeze"], keypoints: invertedPose }) === "down");
check("regime label", regimeLabel({ tags: ["floor"] }) === "downward / inverted" && regimeLabel({ tags: ["upright"] }) === "upward groove");
check("regime filter", filterRecords([{ tags: ["upright"] }, { tags: ["floor"] }], "down").length === 1);

console.log(`${checks}/${checks} checks passed`);
