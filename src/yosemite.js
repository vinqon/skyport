import * as T from "three";
import { readTiles } from "./city-tile-cache.js";
import groups from "../data/yosemite-imagery.json";
import center from "../data/yosemite-center.bin";
import fresno from "../data/yosemite-fresno.bin";
import merced from "../data/yosemite-merced.bin";
import yosemite from "../data/yosemite-yosemite.bin";
import valley from "../data/yosemite-valley.bin";
import stadium from "../data/yosemite-stadium.bin";
const packed = { center, yosemite, merced, valley, fresno, stadium };
const areas = groups.map(([name, L, left, top, cols, rows, x, z, X, Z]) => ({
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
export const centralLocations = areas.slice(2, 5);

// The coast and the high Sierra are separated by more than a hundred km.
// Retain both images on disk but only use these two existing texture slots.
export function southernRange(uniforms) {
  const [inland, highCountry, , , , downtown] = areas.map((area) => ({
    ...area,
  }));
  const gate = uniforms.gate.value,
    financial = uniforms.financial.value;
  const mode = (uniforms.southMode = { value: 0 });
  for (const item of [inland, highCountry, downtown]) {
    uniforms[item.name + "Frame"] = {
      value: new T.Vector4(item.left, item.top, item.cols, item.rows),
    };
  }
  return (camera) => {
    const p = camera.position;
    const on = p.x > 108000 && p.z > -111000;
    const close = p.z > 68000 && p.x > 194000;
    if (on)
      for (const area of [inland, close ? downtown : highCountry]) {
        if (!area.loading)
          area.loading = readTiles(area, area.source)
            .then((value) => {
              area.value = value;
            })
            .catch((error) => console.warn("Cannot read local imagery", error));
      }
    const n =
      on && inland.value
        ? close && downtown.value
          ? 3
          : highCountry.value
            ? 2
            : 1
        : 0;
    if (n === mode.value) return;
    mode.value = n;
    uniforms.gate.value = n > 0 ? inland.value : gate;
    uniforms.financial.value =
      n === 3 ? downtown.value : n === 2 ? highCountry.value : financial;
  };
}
export const valleyShader = `
uniform float southMode;
uniform vec4 centerFrame,yosemiteFrame,stadiumFrame;
vec3 inlandPhoto(vec3 c,vec2 p){
 if(southMode<.5)return c;
 vec2 uv=mercator(p);
 vec2 local=(uv*1024.-centerFrame.xy)/centerFrame.zw;
 vec3 base=photo(c,gate,local);
 c=mix(c,base,smoothstep(134000.,174000.,p.x)*smoothstep(-56000.,-24000.,p.y));
 if(southMode>1.&&southMode<2.5)c=photo(c,financial,(uv*8192.-yosemiteFrame.xy)/yosemiteFrame.zw);
 return c;
}
`;
