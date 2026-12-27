import { plaza, curtain } from "./lax-plaza.js";
import { group, bake } from "./mesh.js";
import survey from "../data/lax-survey.json";
import { themeBuilding, controlTower } from "./lax-landmarks.js";
import { buildCentral } from "./lax-central.js";
const [X, Z] = survey.origin;
function center(p) {
  const x = p.map((q) => q[0]),
    z = p.map((q) => q[1]);
  return [
    (Math.max(...x) + Math.min(...x)) / 2,
    (Math.max(...z) + Math.min(...z)) / 2,
  ];
}
const replacements = [
  ...survey.terminal.map((s) => center(s[1])),
  ...survey.structures.map((s) => center(s[3])),
  [0, 0],
  [-108.5, 13.5],
  [-117.5, 16],
];
export function replaceLaxBlock(x, z, kind) {
  return replacements.some(([a, b]) => Math.hypot(a + X - x, b + Z - z) < 4.2);
}
export function buildLax(root, surfaces, r, plan, detailZone) {
  const local = (range) => group(detailZone(root, X, Z, range), X, r.y, Z);
  const bodies = local(19800),
    detail = local(3350);
  plaza(bodies, detail);
  themeBuilding(bodies, detail, r.y);
  controlTower(bodies, detail, r.y);
  for (const parent of [bodies, detail]) {
    const merged = bake(parent, true);
    curtain(merged.material);
  }
  buildCentral(local, surfaces, r.y, survey);
}
