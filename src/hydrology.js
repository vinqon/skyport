import regions from "../data/water-regions.json" with { type: "json" };
import packed from "../data/water-mask.bin";
import { unzlibSync } from "fflate";
const land = unzlibSync(
  Uint8Array.from(atob(packed), (ch) => ch.charCodeAt(0)),
);
export function landByte(i) {
  return ((land[i >>> 3] >>> (7 - (i & 7))) & 1) * 255;
}
// A nonpositive elevation alone does not distinguish delta farmland from
// open water. Return undefined outside the coverage of the water polygons.
export function mappedWater(x, z) {
  for (let i = regions.length - 1; i >= 0; i--) {
    const [west, north, d, u, v, w, h] = regions[i];
    const col = Math.floor((x - west) / d),
      row = Math.floor((z - north) / d);
    if (col >= 0 && col < w && row >= 0 && row < h)
      return !landByte((row + v) * 4096 + col + u);
  }
}
export const shoreShader = `
float landAt(vec2 ground,float base){
${regions
  .slice()
  .reverse()
  .map(
    ([west, north, d, u, v, w, h]) => `{
 vec2 uv=(ground-vec2(${west}.,${north}.))/${d}.;
 if(uv.x>=0.&&uv.y>=0.&&uv.x<${w}.&&uv.y<${h}.){
  vec2 cell=clamp(uv,vec2(.5),vec2(${w}.5,${h}.5)-1.);
  return texture2D(shadeAtlas,(cell+vec2(${u}.,${v}.))/4096.).g;
 }
}`,
  )
  .join("\n")}
 return step(.17,base);
}
`;
