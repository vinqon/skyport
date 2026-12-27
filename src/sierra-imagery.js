import * as T from "three";
import { readTiles } from "./city-tile-cache.js";
import groups from "../data/sierra-imagery.json";
import range from "../data/sierra-range.bin";
import tahoe from "../data/sierra-tahoe.bin";
import reno from "../data/sierra-reno.bin";
import truckee from "../data/sierra-truckee.bin";
import north from "../data/sierra-north.bin";
import south from "../data/sierra-south.bin";

const packed = { range, tahoe, reno, truckee, north, south };
function sheet([name, L, left, top, cols, rows, x, z, X, Z]) {
  return {
    name,
    L,
    left,
    top,
    cols,
    rows,
    x,
    z,
    w: X - x,
    h: Z - z,
    source: packed[name],
  };
}
export const mountainLocations = groups
  .slice(2)
  .filter((g) => packed[g[0]])
  .map(sheet);

// Keep exactly the same number of texture units as the Bay rendering.
// Swap only when the previous high resolution Bay tiles are well behind
// the horizon. The California base map remains active for the overlap.
export function sierraBackground(uniforms) {
  const bay = uniforms.bay.value,
    pen = uniforms.peninsula.value;
  const [foothills, lake] = groups.slice(0, 2).map(sheet);
  for (const item of [foothills, lake]) {
    uniforms[item.name + "Bounds"] = {
      value: new T.Vector4(item.left, item.top, item.cols, item.rows),
    };
  }
  const flag = (uniforms.sierraMode = { value: 0 });
  return (camera) => {
    const p = camera.position;
    const active = p.x > 109000 || p.z < -98000;
    if (active) {
      for (const item of [foothills, lake]) {
        if (!item.loading)
          item.loading = readTiles(item, item.source)
            .then((tex) => {
              item.tex = tex;
            })
            .catch((error) =>
              console.warn("Local mountain map unavailable", error),
            );
      }
    }
    const level = !active || !foothills.tex ? 0 : lake.tex ? 2 : 1;
    if (level === flag.value) return;
    flag.value = level;
    uniforms.bay.value = level ? foothills.tex : bay;
    uniforms.peninsula.value = level === 2 ? lake.tex : pen;
  };
}

export const mountainMapShader = `
uniform float sierraMode;
uniform vec4 rangeBounds,tahoeBounds;
vec2 mercator(vec2 p){
 float phi=radians(37.62-p.y/111000.);
 return vec2((p.x/88250.+57.625)/360.,.5-log(tan(.7853981634+phi*.5))*.1591549431);
}
vec3 mountainImage(vec3 c,vec2 p){
 vec2 uv=mercator(p);
 if(sierraMode>0.){
   vec3 mountain=photo(c,bay,(uv*1024.-rangeBounds.xy)/rangeBounds.zw);
   vec2 blend=smoothstep(vec2(0.),vec2(1.),vec2((p.x-112000.)/53000.,(-p.y-111000.)/34000.));
   c=mix(c,mountain,max(blend.x,blend.y));
 }else c=photo(c,bay,(p+vec2(28000.,42000.))/88000.);
 if(sierraMode>1.)c=photo(c,peninsula,(uv*4096.-tahoeBounds.xy)/tahoeBounds.zw);
 else c=photo(c,peninsula,(p+vec2(15000.,24000.))/18000.);
 return c;
}
`;
