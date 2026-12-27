import { pacificWater, coastalShader } from "./pacific.js";
import bay from "../data/water-regions.json" with { type: "json" };
import mountain from "../data/mountain-regions.json" with { type: "json" };
import packed from "../data/water-mask.bin";
import packedMountain from "../data/mountain-mask.bin";
import southern from "../data/southern-regions.json" with { type: "json" };
import packedSouth from "../data/southern-mask.bin";
import packedTahoe from "../data/tahoe-mask.bin";
import { unzlibSync } from "fflate";
const [land, high, lake] = [packed, packedMountain, packedTahoe].map((a) =>
  unzlibSync(Uint8Array.from(atob(a), (c) => c.charCodeAt(0))),
);
// Southern regions occupy the unused portion of the lake flag channel.
const south = unzlibSync(
  Uint8Array.from(atob(packedSouth), (c) => c.charCodeAt(0)),
);
for (let i = 0; i < lake.length; i++) {
  const x = (i * 8) % 4096,
    y = i >> 9;
  if (x < 3072 || y >= 2048) lake[i] = south[i];
}
function bit(src, i) {
  return ((src[i >>> 3] >>> (7 - (i & 7))) & 1) * 255;
}
export const landByte = (i) => bit(land, i);
export const highByte = (i) => bit(high, i);
export const lakeByte = (i) => bit(lake, i);
const zones = [
  ...southern
    .slice()
    .reverse()
    .map((a) => [...a, "a"]),
  ...bay
    .slice()
    .reverse()
    .map((a) => [...a, "g"]),
  ...mountain
    .slice()
    .reverse()
    .map((a) => [...a, "b"]),
];
function index(p, x, z) {
  const u = Math.floor((x - p[0]) / p[2]),
    v = Math.floor((z - p[1]) / p[2]);
  return u < 0 || v < 0 || u >= p[5] || v >= p[6]
    ? -1
    : ((v + p[4]) << 12) + u + p[3];
}
export function mappedWater(x, z) {
  if (z >= 116000) {
    const pac = pacificWater(x, z);
    if (pac !== undefined) return pac;
  }
  for (const zone of zones) {
    const i = index(zone, x, z);
    if (i >= 0)
      return zone[7] === "g"
        ? !landByte(i)
        : zone[7] === "a"
          ? !lakeByte(i)
          : !highByte(i);
  }
}
const tahoe = mountain[1];
export function lakeHeight(x, z, y) {
  if (z >= 116000 && y < 27) return 0;
  const i = index(tahoe, x, z);
  return i >= 0 && lakeByte(i) ? 1897 : y < 5 ? 0 : y;
}
export const shoreShader = `
#ifdef PACIFIC
${coastalShader}
#endif
float landAt(vec2 ground,float base){
#ifdef PACIFIC
 if(ground.y>=116000.){
  float metres=beachDistance(ground);
  if(metres<4095.)return smoothstep(-2.,2.,metres);
 }
#endif
${zones
  .map(
    ([west, north, d, u, v, w, h, channel]) => `{
 vec2 uv=(ground-vec2(${west}.,${north}.))/${d}.;
 if(uv.x>=0.&&uv.y>=0.&&uv.x<${w}.&&uv.y<${h}.){
  vec2 cell=clamp(uv,vec2(.5),vec2(${w}.5,${h}.5)-1.);
  return texture2D(shadeAtlas,(cell+vec2(${u}.,${v}.))/4096.).${channel};
 }
}`,
  )
  .join("\n")}
 return step(.17,base);
}
float lakeLevel(vec2 p,float el,float land){
 if(land>=.5)return el;
 vec2 cell=(p-vec2(${tahoe[0]}.,${tahoe[1]}.))/${tahoe[2]}.;
 if(cell.x>=0.&&cell.y>=0.&&cell.x<${tahoe[5]}.&&cell.y<${tahoe[6]}.){
   if(texture2D(shadeAtlas,(floor(cell)+vec2(${tahoe[3]}.5,${tahoe[4]}.5))/4096.).a>.5)return 1897.;
 }
 return el<(p.y>=116000.?27.:5.)?min(0.,el):el;
}
`;
