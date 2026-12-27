import fields from "../data/pacific-regions.json" with { type: "json" };
import packed from "../data/pacific-distance.bin";
import { unzlibSync } from "fflate";
import southernFields from "../data/socal-regions.json" with { type: "json" };
import southernPacked from "../data/socal-distance.bin";
import diegoFields from "../data/southcoast-regions.json" with { type: "json" };
import diegoPacked from "../data/southcoast-distance.bin";
import nightPacked from "../data/night-intensity.bin";
import { rng } from "./mesh.js";
// The encoded value is centred at 128 and proportional to the square root
// of distance. Interpolate it before decoding for sub-cell coastline edges.
const image = unzlibSync(Uint8Array.from(atob(packed), (c) => c.charCodeAt(0)));
const south = unzlibSync(
  Uint8Array.from(atob(southernPacked), (c) => c.charCodeAt(0)),
);
const diego = unzlibSync(
  Uint8Array.from(atob(diegoPacked), (c) => c.charCodeAt(0)),
);
const patches = [
  ...fields.map((a) => [...a, 0]),
  ...southernFields.map((a) => [...a, 1]),
  ...diegoFields.map((a) => [...a, 2]),
].reverse();
export function pacificWater(x, z) {
  if (z < 116000 || x < 5000) return;
  for (const [west, north, step, col, row, w, h, channel] of patches) {
    const u = (x - west) / step,
      v = (z - north) / step;
    if (u < 0 || v < 0 || u >= w || v >= h) continue;
    const i = Math.max(0, Math.min(w - 1, u - 0.5)),
      j = Math.max(0, Math.min(h - 1, v - 0.5));
    const a = Math.floor(i),
      b = Math.floor(j),
      off = (b + row) * 4096 + col + a;
    const right = a < w - 1 ? 1 : 0,
      down = b < h - 1 ? 4096 : 0;
    const sheet = channel === 2 ? diego : channel ? south : image;
    const s = i - a,
      t = j - b;
    return (
      (1 - t) * ((1 - s) * sheet[off] + s * sheet[off + right]) +
        t * ((1 - s) * sheet[off + down] + s * sheet[off + down + right]) <
      128
    );
  }
}
// Preserve the wrapped, linearly filtered noise field at the bottom right
// of the distance atlas. Its one-texel gutter avoids seams at the wrap.
export function pacificPixels() {
  const random = rng(9);
  const noise = Uint8Array.from({ length: 65536 }, () => random() * 256);
  for (let i = -1; i <= 256; i++)
    for (let j = -1; j <= 256; j++)
      image[(3800 + j) * 4096 + 3800 + i] = noise[(j & 255) * 256 + (i & 255)];
  const bytes = new Uint8Array(4 * image.length);
  for (let i = 0; i < image.length; i++) {
    bytes[4 * i] = image[i];
    bytes[4 * i + 1] = south[i];
    bytes[4 * i + 2] = diego[i];
  }
  // Raw Black Marble cells cover 125–116° W and 41–32° N.
  const light = unzlibSync(
    Uint8Array.from(atob(nightPacked), (c) => c.charCodeAt(0)),
  );
  for (let y = 0; y < 2160; y++)
    for (let x = 0; x < 2160; x++)
      bytes[(y * 4096 + x) * 4 + 3] = light[y * 2160 + x];
  return bytes;
}
export const coastalShader = `
float beachDistance(vec2 p){
 if(p.y<116000.||p.x<5000.)return 4096.;
 ${patches
   .map(
     ([west, north, step, col, row, w, h, channel]) => `{
 vec2 uv=(p-vec2(${west}.,${north}.))/${step}.;
 if(uv.x>=0.&&uv.y>=0.&&uv.x<${w}.&&uv.y<${h}.){
   vec2 q=clamp(uv,vec2(.5),vec2(${w}.5,${h}.5)-1.);
   float raw=texture2D(noiseTex,(q+vec2(${col}.,${row}.))/4096.).${channel === 2 ? "b" : channel ? "g" : "r"}*255.-128.;
   return raw*abs(raw)/16.;
 }
}`,
   )
   .join("\n")}
 return 4096.;
}
`;
