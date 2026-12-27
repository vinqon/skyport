import * as T from "three";
import { readTiles } from "./city-tile-cache.js";
import groups from "../data/angeles-imagery.json";
import southland from "../data/angeles-southland.bin";
import basin from "../data/angeles-basin.bin";
import downtown from "../data/angeles-downtown.bin";
import sba from "../data/angeles-sba.bin";
import harbour from "../data/angeles-harbour.bin";
import ventura from "../data/angeles-ventura.bin";
import hollywood from "../data/angeles-hollywood.bin";
const packed = { southland, basin, downtown, sba, harbour, ventura, hollywood };
const maps = groups.map(([name, L, left, top, cols, rows, x, z, X, Z]) => ({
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
}));
export const southernCities = maps.slice(2);
// Reuse Northern California and downtown SF textures when out of view.
export function angelesPhotos(uniforms) {
  const oldBroad = uniforms.westPhoto.value,
    oldCore = uniforms.roadDetail.value;
  const [base, core] = maps.map((m) => ({ ...m }));
  uniforms.angelesBase = {
    value: new T.Vector4(base.left, base.top, base.cols, base.rows),
  };
  uniforms.angelesCore = {
    value: new T.Vector4(core.left, core.top, core.cols, core.rows),
  };
  const mode = (uniforms.angelesMode = { value: 0 });
  return (camera) => {
    const { x, z } = camera.position;
    if (z > 236000 && !base.loading)
      base.loading = readTiles(base, base.source)
        .then((t) => {
          base.tex = t;
        })
        .catch((e) => console.warn("Southern California layer", e));
    if (z > 295000 && x > 240000 && !core.loading)
      core.loading = readTiles(core, core.source)
        .then((t) => {
          core.tex = t;
        })
        .catch((e) => console.warn("LA detail layer", e));
    const level = z < 236000 || !base.tex ? 0 : core.tex && x > 240000 ? 2 : 1;
    if (level === mode.value) return;
    uniforms.westPhoto.value = level ? base.tex : oldBroad;
    uniforms.roadDetail.value = level === 2 ? core.tex : oldCore;
    mode.value = level;
  };
}
export const angelesShader = `
uniform float angelesMode;
uniform vec4 angelesBase,angelesCore;
vec3 southlandPhoto(vec3 c,vec2 p){
 if(angelesMode<.5)return c;
 vec2 uv=mercator(p);
 vec3 raw=photo(c,westPhoto,(uv*1024.-angelesBase.xy)/angelesBase.zw);
 float join=smoothstep(285000.,329000.,p.y);
 c=mix(c,raw,max(join,smoothstep(201000.,235000.,p.x)));
 if(angelesMode>1.5)c=photo(c,roadDetail,(uv*4096.-angelesCore.xy)/angelesCore.zw);
 return c;
}
`;
