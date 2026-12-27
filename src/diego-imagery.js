import * as T from "three";
import { readTiles } from "./city-tile-cache.js";
import groups from "../data/diego-imagery.json";
import corridor from "../data/diego-corridor.bin";
import coast from "../data/diego-coast.bin";
import orange from "../data/diego-orange.bin";
import bay from "../data/diego-bay.bin";
import oceanside from "../data/diego-oceanside.bin";
import laguna from "../data/diego-laguna.bin";
import jolla from "../data/diego-jolla.bin";
const photos = { corridor, coast, orange, bay, oceanside, laguna, jolla };
const tiles = groups.map(([name, L, left, top, cols, rows, x, z, X, Z]) => ({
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
  source: photos[name],
}));
export const diegoCities = tiles.slice(2);
export function diegoPhotos(uniforms) {
  const [main, core] = tiles.map((p) => ({ ...p }));
  for (const t of [main, core])
    uniforms["sd" + t.name] = {
      value: new T.Vector4(t.left, t.top, t.cols, t.rows),
    };
  const mode = (uniforms.sdMode = { value: 0 });
  // Coastal controller restores both slots every frame outside the Central Coast.
  return (camera) => {
    const { x, z } = camera.position;
    const active = x > 300000 && z > 388000;
    if (active)
      for (const t of [main, core]) {
        if (!t.loading)
          t.loading = readTiles(t, t.source)
            .then((tex) => {
              t.map = tex;
            })
            .catch((e) => console.warn("Missing local aerial layer", e));
      }
    mode.value = active && main.map ? (core.map ? 2 : 1) : 0;
    if (mode.value > 0) uniforms.airport.value = main.map;
    if (mode.value > 1) uniforms.valley.value = core.map;
  };
}
export const diegoShader = `
uniform float sdMode;
uniform vec4 sdcorridor,sdcoast;
vec3 diegoPhoto(vec3 ground,vec2 p){
 if(sdMode==0.)return ground;
 vec2 uv=mercator(p);
 vec3 broad=photo(ground,airport,(uv*1024.-sdcorridor.xy)/sdcorridor.zw);
 vec3 c=mix(ground,broad,smoothstep(442000.,473000.,p.y));
 if(sdMode>1.5)c=photo(c,valley,(uv*4096.-sdcoast.xy)/sdcoast.zw);
 return c;
}
`;
