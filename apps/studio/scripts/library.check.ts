// Headless checks for the licence chip: short label for the pill, full text
// kept for the title. Run: bun apps/studio/scripts/library.check.ts
import { licenseLabel, licenseOf, provenanceOf } from "../src/engine/library";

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

console.log(`${checks}/${checks} checks passed`);
