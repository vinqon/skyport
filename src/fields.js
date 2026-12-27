import base from "../data/bay.json" with { type: "json" };
import fields from "../data/fields.json" with { type: "json" };
import { runways, clamp } from "./flight.js";

export const regional = fields.map((field) => {
  const strips = runways(field.runways);
  for (const runway of strips) runway.y = field.y;
  return { ...field, strips, r: strips[0] };
});
// Apply exactly the same graded areas in the CPU height query and terrain vertex shader.
const primary = runways(base.runways);
const pads = regional.flatMap(({ r, strips, w, offset }) => [
  [r, w, offset, 215],
  ...strips.filter((s, i) => i > 0 && i % 2 === 0).map((s) => [s, 132, 0, 110]),
]);
pads.push([primary[4], 674, 515, 105], [primary[16], 617, -113, 161]);
export function levelAirport(x, z, y) {
  for (const [r, w, offset, end] of pads) {
    if (Math.abs(r.x - x) > 5400 || Math.abs(r.z - z) > 5400) continue;
    const [a, b] = r.local(x, z);
    const d = Math.max(-a - end, a - r.len - end, Math.abs(b - offset) - w);
    const t = clamp(d / 310, 0, 1);
    if (t < 1) y = r.y + (y - r.y) * t * t * (3 - 2 * t);
  }
  return y;
}
const v = (x) => x.toFixed(7);
export const gradingShader = pads
  .map(
    ([r, w, offset, end]) => `{
 vec2 diff=p-vec2(${v(r.x)},${v(r.z)});
 vec2 axis=vec2(${v(r.dx)},${v(r.dz)});
 float a=dot(diff,axis),b=dot(diff,vec2(-axis.y,axis.x));
 float gap=max(max(-a-${v(end)},a-${v(r.len + end)}),abs(b-(${v(offset)}))-${v(w)});
 el=mix(${v(r.y)},el,smoothstep(0.,310.,gap));
}`,
  )
  .join("\n");
