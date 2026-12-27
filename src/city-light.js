import { landByte, highByte, lakeByte, shoreShader } from "./hydrology.js";
import * as T from "three";
import { unzlibSync } from "fflate";
import depthBuffer from "../data/region-shadows.bin";
import zones from "../data/shadow-zones.json";
let depth;
export function shadowSheet() {
  if (!depth) {
    const heights = unzlibSync(
      Uint8Array.from(atob(depthBuffer), (c) => c.charCodeAt(0)),
    );
    const map = new Uint8Array(heights.length * 4);
    for (let i = 0; i < heights.length; i++) {
      map[4 * i] = heights[i];
      map[4 * i + 1] = landByte(i);
      map[4 * i + 2] = highByte(i);
      map[4 * i + 3] = lakeByte(i);
    }
    depth = new T.DataTexture(map, 4096, 4096, T.RGBAFormat);
    depth.magFilter = depth.minFilter = T.LinearFilter;
    depth.needsUpdate = true;
  }
  return depth;
}
// Parallel projection into the static depth cascade used by the buildings,
// streets and terrain. Keep margins clear of neighbouring atlas cells.
const num = (v) => v.toFixed(5);
const sample = zones
  .map(
    ([, x, z, w, col, row, n]) => `{
 vec2 a=abs(ground-vec2(${num(x)},${num(z)}));
 if(max(a.x,a.y)<${num(w / 2)}){
   vec2 uv=(ground-vec2(${num(x)},${num(z)}))/${num(w)}+.5;
   return queryShade(uv,vec2(${num(col)},${num(row)}),${num(n)},point.y);
 }
}`,
  )
  .join("\n");
export const cityShadow = `
uniform sampler2D shadeAtlas;
${shoreShader}
float queryShade(vec2 coord,vec2 offset,float size,float y){
 vec2 e=min(coord,1.-coord);
 vec2 p=(offset+clamp(coord,vec2(.003),vec2(.997))*size)/4096.;
 float avg=0.;
 for(int k=0;k<4;k++){
  vec2 tap=vec2(k==0||k==1?-.38:.38,k==0||k==2?-.38:.38);
  float height=texture2D(shadeAtlas,p+tap/4096.).r*382.5;
  avg+=smoothstep(1.6,7.3,height-y);
 }
 return 1.-avg*.25*smoothstep(.002,.035,min(e.x,e.y));
}
float visibility(vec3 point){
 vec2 ground=point.xz-point.y*vec2(1.01785714,.75);
 ${sample}
 return 1.;
}
`;
