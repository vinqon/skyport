import { diegoPhotos, diegoCities } from "./diego-imagery.js";
import diegoGrids from "../data/diego-grids.json";
import diegoRelief from "../data/diego-relief.bin";
import { angelesPhotos, southernCities } from "./angeles-imagery.js";
import southGrids from "../data/angeles-grids.json";
import southRelief from "../data/angeles-relief.bin";
import { coastalPhotos, coastalCities } from "./coast.js";
import coastGrids from "../data/coast-grids.json";
import coastRelief from "../data/coast-relief.bin";
import { centralLocations, southernRange } from "./yosemite.js";
import valleyAtlas from "../data/yosemite-relief.bin";
import valleyGrids from "../data/yosemite-grids.json";
import { mountainLocations, sierraBackground } from "./sierra-imagery.js";
import { tiled, readTiles } from "./city-tile-cache.js";
import * as T from "three";
import { unzlibSync } from "fflate";
import patches from "../data/city-west-heights.json";
import mountainAtlas from "../data/sierra-relief.bin";
import mountainGrids from "../data/sierra-grids.json";
import atlas from "../data/city-west-heights.bin";
import cali from "../data/city-cali.jpg";
import smf from "../data/city-smf.jpg";
import sts from "../data/city-santarosa.jpg";

// 320 x 320 km regional grid + local detail patches. The first patch
// supplements the old 200 km square. The remaining patches supersede it.
const oldSide = 2052,
  eastSide = 1538;
const side = oldSide + eastSide;
const rows = 4096;
function parseElevations(url) {
  return new Int16Array(
    unzlibSync(Uint8Array.from(atob(url), (ch) => ch.charCodeAt(0))).buffer,
  );
}
// Keep four vertex sampler units. The Sierra height tiles occupy rows
// 2052..4095 in the same atlas as the Central Valley and coastal terrain.
function unpack() {
  const field = new Int16Array(side * rows);
  const western = parseElevations(atlas);
  for (let j = 0; j < oldSide; j++)
    field.set(western.subarray(j * oldSide, (j + 1) * oldSide), j * side);
  for (const [source, width, x0, y0] of [
    [mountainAtlas, oldSide, 0, oldSide],
    [valleyAtlas, eastSide, oldSide, 0],
  ]) {
    const mountain = parseElevations(source);
    for (let j = 0; j < mountain.length; j += width) {
      let h = 0;
      for (let i = 0; i < width; i++) {
        h += mountain[i + j];
        field[(y0 + j / width) * side + i + x0] = h * 2;
      }
    }
  }
  return field;
}
const samples = unpack();
// The coastal atlas shares the existing westHeights texture's green channel.
function unpackCoast() {
  const heights = parseElevations(coastRelief);
  const out = new Int16Array(side * rows);
  for (let i = 0; i < heights.length; i += 1538) {
    let y = 0;
    for (let j = 0; j < 1538; j++) {
      y += heights[i + j];
      out[(i / 1538) * side + j] = Math.max(-30, y * 2);
    }
  }
  // Unused columns 1538..3589 in the green channel hold Southern California.
  const south = parseElevations(southRelief);
  for (let i = 0; i < south.length; i += 2052) {
    let h = 0;
    for (let j = 0; j < 2052; j++) {
      h += south[i + j];
      out[(i / 2052) * side + 1538 + j] = Math.max(-30, h * 2);
    }
  }
  const diego = parseElevations(diegoRelief);
  for (let row = 0; row < diego.length; row += 2052) {
    let h = 0;
    for (let col = 0; col < 2052; col++) {
      h += diego[row + col];
      out[(2916 + row / 2052) * side + 1538 + col] = Math.max(-30, h * 2);
    }
  }
  return out;
}
const coastSamples = unpackCoast();
const regions = patches.map(([name, x, z, step, n, i, j]) => ({
  name,
  x,
  z,
  step,
  rx: step * (n - 1) * 0.5,
  rz: step * (n - 1) * 0.5,
  a: i + (n - 1) * 0.5,
  b: j + (n - 1) * 0.5,
  blend: n === 1025 ? 12000 : 1200,
}));
// Existing airfield-specific tiles override the broader crossing mesh.
regions.splice(
  1,
  0,
  ...mountainGrids.map(([name, west, north, step, n, m, i, j], id) => {
    const rx = step * (n - 1) * 0.5,
      rz = step * (m - 1) * 0.5;
    return {
      name,
      x: west + rx,
      z: north + rz,
      step,
      rx,
      rz,
      a: i + (n - 1) * 0.5,
      b: oldSide + j + (m - 1) * 0.5,
      blend: id === 0 ? 10000 : 1500,
    };
  }),
);
// Finer canyon cells supersede regional patches. Field-specific California
// grading is still applied afterwards in world.js.
regions.splice(
  1 + mountainGrids.length,
  0,
  ...[...valleyGrids]
    .sort((a, b) => b[3] - a[3])
    .map(([name, west, north, step, n, m, i, j]) => {
      const rx = step * (n - 1) * 0.5,
        rz = step * (m - 1) * 0.5;
      return {
        name,
        x: west + rx,
        z: north + rz,
        step,
        rx,
        rz,
        a: oldSide + i + (n - 1) * 0.5,
        b: j + (m - 1) * 0.5,
        blend: step > 100 ? 12000 : step < 20 ? 700 : 1800,
      };
    }),
);
const southern = [...southGrids]
  .sort((a, b) => b[3] - a[3])
  .map(([name, x, z, step, n, m, i, j]) => {
    const rx = (n - 1) * 0.5 * step,
      rz = (m - 1) * 0.5 * step;
    return {
      name,
      x: x + rx,
      z: z + rz,
      step,
      rx,
      rz,
      a: 1538 + i + (n - 1) * 0.5,
      b: j + (m - 1) * 0.5,
      blend: step > 100 ? 10500 : step > 40 ? 1600 : 800,
      centralCoast: true,
    };
  });
const border = [...diegoGrids]
  .sort((a, b) => b[3] - a[3])
  .map(([name, x, z, step, n, m, i, j]) => {
    const rx = step * (n - 1) * 0.5,
      rz = step * (m - 1) * 0.5;
    return {
      name,
      x: x + rx,
      z: z + rz,
      step,
      rx,
      rz,
      a: 1538 + i + (n - 1) * 0.5,
      b: 2916 + j + (m - 1) * 0.5,
      blend: step > 100 ? 9000 : step > 40 ? 1600 : 750,
      centralCoast: true,
    };
  });
const coastal = [...coastGrids]
  .sort((a, b) => b[3] - a[3])
  .map(([name, x, z, d, n, m, i, j]) => {
    const rx = (n - 1) * 0.5 * d,
      rz = (m - 1) * 0.5 * d;
    return {
      name,
      x: x + rx,
      z: z + rz,
      step: d,
      rx,
      rz,
      a: i + (n - 1) * 0.5,
      b: j + (m - 1) * 0.5,
      blend: d > 100 ? 11500 : d > 50 ? 2200 : d < 12 ? 260 : 850,
      centralCoast: true,
    };
  });
// Monterey's existing 31.25 m grid takes priority in the overlap.
regions.splice(
  regions.findIndex((item) => item.name === "East Bay"),
  0,
  ...southern,
  ...coastal,
  ...border,
);
function at(x, z, samples) {
  const i = Math.floor(x),
    j = Math.floor(z),
    k = i + j * side;
  x -= i;
  z -= j;
  return (
    ((samples[k] * (1 - x) + samples[k + 1] * x) * (1 - z) +
      (samples[k + side] * (1 - x) + samples[k + side + 1] * x) * z) *
    0.5
  );
}
export function regionHeight(x, z, y) {
  const d = Math.max(Math.abs(x), Math.abs(z));
  for (let i = 0; i < regions.length; i++) {
    const p = regions[i],
      u = x - p.x,
      v = z - p.z;
    const edge = Math.min(p.rx - Math.abs(u), p.rz - Math.abs(v));
    if (edge <= 0 || (!i && d <= 94000)) continue;
    const weight = Math.min(1, edge / p.blend, i ? 1 : (d - 94000) / 5000);
    y +=
      (at(
        p.a + u / p.step,
        p.b + v / p.step,
        p.centralCoast ? coastSamples : samples,
      ) -
        y) *
      weight;
  }
  return y;
}
const num = (v) => Number(v).toFixed(4);
export const heightShader = regions
  .map(
    ({ x, z, step, rx, rz, a, b, blend, centralCoast }, i) => `{
 vec2 offset=p-vec2(${num(x)},${num(z)});
 float insideTile=min(${num(rx)}-abs(offset.x),${num(rz)}-abs(offset.y));
 if(insideTile>0.){
 vec2 uv=(vec2(${num(a + 0.5)},${num(b + 0.5)})+offset/${num(step)})/vec2(3590.,4096.);
 float blendWeight=min(1.,insideTile/${num(blend)})${i ? "" : "*clamp((r-94000.)/5000.,0.,1.)"};
 el=mix(el,texture2D(westHeights,uv).${centralCoast ? "g" : "r"},blendWeight);
 }
}`,
  )
  .join("\n");
export function westTexture(heightMap) {
  return heightMap(samples, side, rows, coastSamples);
}

// Only one local image is resident on the GPU, whichever tile is nearest.
// The wider image remains in the second slot for uninterrupted regional coverage.
const photos = [
  [smf, 57000, -128000, 31000],
  [sts, -50000, -109000, 26000],
];
export function regionImages(uniforms) {
  const sanDiego = diegoPhotos(uniforms);
  const coastMap = coastalPhotos(uniforms);
  const centralMap = southernRange(uniforms);
  const mountainMap = sierraBackground(uniforms);
  const loader = new T.TextureLoader();
  const cache = [
    ...photos.map(([src, x, z, w]) => ({
      x,
      z,
      w,
      h: w,
      tex: loader.load(src),
    })),
    ...tiled.map((item) => ({ ...item })),
    ...diegoCities.map((item) => ({ ...item })),
    ...southernCities.map((m) => ({ ...m })),
    ...coastalCities.map((item) => ({ ...item })),
    ...centralLocations.map((item) => ({ ...item })),
    ...mountainLocations.map((item) => ({ ...item })),
  ];
  const broad = loader.load(cali);
  broad.anisotropy = 4;
  uniforms.westPhoto = { value: broad };
  const losAngeles = angelesPhotos(uniforms);
  uniforms.cityDetail = { value: broad };
  uniforms.detailBox = { value: new T.Vector4(-1e7, -1e7, 1, 1) };
  uniforms.detailZoom = { value: 0 };
  let current = null;
  return (camera) => {
    mountainMap(camera);
    centralMap(camera);
    coastMap(camera);
    sanDiego(camera);
    losAngeles(camera);
    const { x, z } = camera.position;
    let best = 24000,
      next = null;
    for (const item of cache) {
      const dx = x - item.x - item.w * 0.5,
        dz = z - item.z - item.h * 0.5;
      let d = Math.max(
        Math.abs(dx) - item.w * 0.5,
        Math.abs(dz) - item.h * 0.5,
      );
      if (item === current) d -= 500;
      if (d < best) {
        next = item;
        best = d;
      }
    }
    if (!next || next === current) return;
    if (!next.tex && next.L && !next.loading) {
      const target = next;
      target.loading = readTiles(target, target.source)
        .then((tex) => {
          target.tex = tex;
        })
        .catch((e) =>
          console.warn("Local aerial texture unavailable", target.name, e),
        );
    }
    if (!next.tex?.image) return;
    if (current) current.tex.dispose();
    current = next;
    next.tex.anisotropy = 4;
    uniforms.cityDetail.value = next.tex;
    uniforms.detailZoom.value = next.L ? 2 ** next.L : 0;
    const box = uniforms.detailBox.value;
    if (next.L) box.set(next.left, next.top, next.cols, next.rows);
    else box.set(next.x, next.z, next.w, next.h);
  };
}
