import {
  evening,
  darkness,
  sunVector,
  eveningSky,
  eveningLand,
} from "./time-of-day.js";
import { pacificPixels } from "./pacific.js";
import { skyPass, cloudRead } from "./cumulus.js";
import { towns } from "./sierra-towns.js";
import { emeraldBay } from "./sierra-island.js";
import { trees } from "./sierra-trees.js";
import { mappedWater, shoreShader, lakeHeight } from "./hydrology.js";
import { addFieldPhotos } from "./field-imagery.js";
import {
  regionHeight,
  heightShader,
  regionImages,
  westTexture,
} from "./city-region.js";
import fieldPlans from "../data/field-plans.json";
import { regional, levelAirport, gradingShader } from "./fields.js";
import { atmosphere, reflections, aerial } from "./daylight.js";
import * as T from "three";
import { unzlibSync } from "fflate";
import { clamp, runways, fleet } from "./flight.js";
import { V } from "./mesh.js";
import data from "../data/bay.json";

import close from "../data/terrain10.bin";
import relief from "../data/city-relief.bin";
import { aerialLayers, terrainSurface } from "./city-surface.js";
import far from "../data/terrain7.bin";
export const strips = [
    ...runways(data.runways),
    ...regional.flatMap((field) => field.strips),
  ],
  destinations = [
    strips[8],
    strips[4],
    strips[16],
    ...regional.map((field) => field.r),
  ];
export { data };
const decode = (s) =>
  new Int16Array(
    unzlibSync(Uint8Array.from(atob(s), (c) => c.charCodeAt(0))).buffer,
  );
const local = decode(close),
  region = decode(far),
  hills = decode(relief);
function inside(x, z, pts) {
  let yes = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [X, Z] = pts[i],
      [a, b] = pts[j];
    if (Z > z != b > z && x < ((a - X) * (z - Z)) / (b - Z) + X) yes = !yes;
  }
  return yes;
}
const buildings = new Map();
function key(x, z) {
  return Math.floor(x / 256) + Math.floor(z / 256) * 10000;
}
export function obstacle(x, z, w, d, top, p, bottom = 0) {
  const b = { x, z, w: w / 2, d: d / 2, top, p, bottom };
  for (
    let X = Math.floor((x - b.w) / 256);
    X <= Math.floor((x + b.w) / 256);
    X++
  )
    for (
      let Z = Math.floor((z - b.d) / 256);
      Z <= Math.floor((z + b.d) / 256);
      Z++
    ) {
      let n = X + Z * 10000;
      if (!buildings.has(n)) buildings.set(n, []);
      buildings.get(n).push(b);
    }
}
export function blocked(x, z, y) {
  return buildings
    .get(key(x, z))
    ?.some(
      (b) =>
        y < b.top &&
        y >= b.bottom &&
        Math.abs(x - b.x) < b.w &&
        Math.abs(z - b.z) < b.d &&
        (!b.p || inside(x, z, b.p)),
    );
}
function runway(x, z, margin = 0) {
  return strips.find((r, i) => {
    if (i % 2) return false;
    const [s, t] = r.local(x, z);
    return (
      s >= -margin && s < r.len + margin && Math.abs(t) < r.width / 2 + margin
    );
  });
}
for (let j = 765; j < 1060; j++)
  for (let i = 770; i < 1145; i++) {
    const x = (i - 800) * 125,
      z = (j - 800) * 125;
    if (z < -4000 && x < 11000) continue;
    const r = runway(x, z, 240);
    if (r || (x < 2000 && z < 2000 && inside(x, z, data.boundary)))
      local[i + j * 1601] = (r?.y || 3) * 2;
  }
for (let j = 688; j < 765; j++)
  for (let i = 880; i < 932; i++) {
    if (runway((i - 800) * 125, (j - 800) * 125, 260)) local[i + j * 1601] = 6;
  }
// Fine central terrain follows the same metric grid as the 125 m outer mesh.
// Flatten runways and shoulders before uploading the same heights to the GPU.
const fineSize = 1281;
for (let j = 0; j < fineSize; j++) {
  const z = j * 31.25 - 31000;
  if (z < -13000 || z > 2200) continue;
  const low = z < -3500 ? 11000 : -2900,
    high = z < -3500 ? 15900 : 2150;
  for (
    let i = Math.floor((low + 18000) / 31.25);
    i <= (high + 18000) / 31.25;
    i++
  ) {
    const x = i * 31.25 - 18000;
    const field = z > -2350 && x < 1900 && inside(x, z, data.boundary);
    const r = runway(x, z, 115);
    if (field || r) hills[i + j * fineSize] = (r?.y || 3) * 2;
  }
}
// Grade the Ferry Building forecourt in the shared terrain grid. The
// source grid otherwise rises through the paving near the northern planters.
for (let j = 360; j <= 384; j++)
  for (let i = 510; i <= 536; i++) {
    const dx = i * 31.25 - 18000 + 1627,
      dz = j * 31.25 - 31000 + 19484;
    const a = -0.939,
      along = dx * Math.cos(a) - dz * Math.sin(a),
      front = dx * Math.sin(a) + dz * Math.cos(a);
    if (Math.abs(along) < 136 && front > -4 && front < 148) {
      const idx = i + j * fineSize;
      hills[idx] = Math.min(hills[idx], 5);
    }
  }
function sample(d, x, z, n = 1601) {
  x += (n - 1) / 2;
  z += (n - 1) / 2;
  const i = Math.floor(x),
    j = Math.floor(z),
    k = j * n + i;
  x -= i;
  z -= j;
  return (
    ((d[k] * (1 - x) + d[k + 1] * x) * (1 - z) +
      (d[k + n] * (1 - x) + d[k + n + 1] * x) * z) *
    0.5
  );
}
export function height(x, z) {
  const y = levelAirport(x, z, baseHeight(x, z)),
    water = mappedWater(x, z);
  if (water === undefined) return y;
  return water ? lakeHeight(x, z, y) : Math.max(0.6, y);
}
function baseHeight(x, z) {
  const r = Math.max(Math.abs(x), Math.abs(z));
  if (r > 799000) return 0;
  if (r > 99000)
    return Math.max(0, regionHeight(x, z, sample(region, x / 1000, z / 1000)));
  const t = clamp((r - 94000) / 5000, 0, 1);
  const fine = Math.max(Math.abs(x - 2000), Math.abs(z + 11000));
  if (fine <= 19000)
    return Math.max(
      0,
      sample(hills, (x - 2000) / 31.25, (z + 11000) / 31.25, 1281),
    );
  let v = sample(local, x / 125, z / 125);
  if (t > 0) v = v * (1 - t) + t * sample(region, x / 1000, z / 1000);
  v = regionHeight(x, z, v);
  if (fine < 20000) {
    const k = (20000 - fine) / 1000;
    v =
      v * (1 - k) +
      k * sample(hills, (x - 2000) / 31.25, (z + 11000) / 31.25, 1281);
  }
  return Math.max(0, v);
}
const pavement = new Set();
function keyP(x, z) {
  return Math.floor(x / 5) + 400000 * Math.floor(z / 5);
}
for (const path of [
  ...data.taxiway,
  ...Object.values(fieldPlans).flatMap((p) => p.ways.map((a) => a[1])),
]) {
  for (let j = 1; j < path.length; j++) {
    const [x, z] = path[j - 1],
      [X, Z] = path[j];
    const count = Math.ceil(Math.hypot(X - x, Z - z) / 4);
    for (let i = 0; i < count; i++) {
      const centre = keyP(x + ((X - x) * i) / count, z + ((Z - z) * i) / count);
      for (let u = -3; u <= 3; u++)
        for (let v = -3; v <= 3; v++) pavement.add(centre + u + v * 400000);
    }
  }
}
for (const p of [
  ...data.apron,
  ...Object.values(fieldPlans).flatMap((p) => p.aprons),
]) {
  const xs = p.map((a) => a[0]),
    zs = p.map((a) => a[1]);
  const X = Math.max(...xs),
    Z = Math.max(...zs);
  for (let x = Math.min(...xs); x < X; x += 5)
    for (let z = Math.min(...zs); z < Z; z += 5)
      if (inside(x, z, p)) pavement.add(keyP(x, z));
}
export const env = {
  height,
  runway,
  water: mappedWater,
  // The special north apron exits join mapped taxiways at C. Grass and
  // overrun ground do not provide normal rolling friction.
  rough(x, z) {
    if (runway(x, z, 7)) return false;
    if (x >= -763 && x <= -266 && z >= -890 && z <= -460) return false;
    if (
      Math.abs(x) < 2600 &&
      Math.abs(z) < 2200 &&
      !inside(x, z, data.boundary)
    )
      return true;
    return !pavement.has(keyP(x, z));
  },
  hit(f) {
    if (f.y > 4100 || f.agl > 620) return false;
    const { a, x, z, y, h, bank } = f;
    const c = Math.cos(h),
      s = Math.sin(h);
    for (const [u, v, w] of [
      [0, 0, 1],
      [0, a.len * 0.46, a.deck],
      [-a.span * 0.46, -a.len * 0.12, a.deck],
      [a.span * 0.46, -a.len * 0.12, a.deck],
      [0, -a.len * 0.4, a.deck],
    ]) {
      const X = x + c * u + s * v,
        Z = z + s * u - c * v,
        Y = y + w - u * Math.sin(bank) + v * Math.sin(f.pitch);
      if (blocked(X, Z, Y)) return true;
      if (
        Y < 29 &&
        Math.abs(Z + 830) < 44 &&
        fleet.some(
          (b) =>
            b.i !== a.i &&
            Y < 3 + b.height &&
            Math.abs(Z - b.z) < b.len / 2 &&
            Math.abs(X - b.x) <
              (Math.abs(Z - b.z) < 4 ? b.span * 0.47 : b.dia * 0.49),
        )
      )
        return true;
    }
    return false;
  },
};
// The inner and outer 1601-square grids use separate channels, saving
// a sampler on devices limited to sixteen active texture bindings.
function heightMap(raw, n = 1601, m = n, second = null) {
  let data;
  if (second) {
    data = new Uint16Array(raw.length * 2);
    for (let i = 0; i < raw.length; i++) {
      data[i * 2] = T.DataUtils.toHalfFloat(raw[i] * 0.5);
      data[i * 2 + 1] = T.DataUtils.toHalfFloat(second[i] * 0.5);
    }
  }
  const tex = new T.DataTexture(
    data || Uint16Array.from(raw, (v) => T.DataUtils.toHalfFloat(v * 0.5)),
    n,
    m,
    second ? T.RGFormat : T.RedFormat,
    T.HalfFloatType,
  );
  tex.magFilter = tex.minFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
const glsl = `
uniform sampler2D noiseTex;
uniform vec3 sun;
uniform float evening,darkness;
uniform float time;
float noise2(vec2 p){return texture2D(noiseTex,(mod(p,256.)+3800.)/4096.).r;}
float cloud(vec2 p){return noise2(p)*.53+noise2(p*2.04)*.26+noise2(p*4.13)*.135+noise2(p*8.28)*.075;}
${eveningSky}
${aerial}
${cloudRead}
`;
export function world(scene, renderer) {
  const noiseTex = new T.DataTexture(pacificPixels(), 4096, 4096, T.RGBAFormat);
  noiseTex.wrapS = noiseTex.wrapT = T.RepeatWrapping;
  noiseTex.minFilter = noiseTex.magFilter = T.LinearFilter;
  noiseTex.needsUpdate = true;
  const uniforms = {
    ...aerialLayers(),
    activeStrip: { value: new T.Vector4() },
    activeWidth: { value: new T.Vector4(0, 0, 0, 0) },
    airframe: { value: new T.Vector4(0, 0, 0, 0) },
    orientation: { value: new T.Vector4(0, 0, 0, 0) },
    westHeights: { value: westTexture(heightMap) },
    fineMap: { value: heightMap(hills, 1281) },
    noiseTex: { value: noiseTex },
    sun: sunVector,
    evening,
    darkness,
    time: { value: 0 },
    nearMap: { value: heightMap(local, 1601, 1601, region) },
  };
  towns(scene, height, obstacle);
  emeraldBay(scene, height, obstacle);
  const forest = trees(scene, uniforms);
  const updateRegion = regionImages(uniforms);
  const updateAirfields = addFieldPhotos(uniforms);
  reflections(scene);
  const sky = new T.Mesh(
    new T.SphereGeometry(360000, 36, 20),
    new T.ShaderMaterial({
      uniforms,
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 dir;
 void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.999;}`,
      fragmentShader: glsl + atmosphere,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -100;
  scene.add(sky);
  const geo = new T.PlaneGeometry(2, 2, 424, 424);
  const ground = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms,
      side: T.DoubleSide,
      vertexShader: `
 #include <common>
 #include <logdepthbuf_pars_vertex>
 #define PACIFIC
 uniform sampler2D nearMap,fineMap,westHeights,shadeAtlas,noiseTex;
 ${shoreShader}
 varying vec3 v;
 varying float el;
 void main(){
 vec2 ij=position.xy*212.;
 vec2 off=ij*31.25+sign(ij)*(pow(max(vec2(0.),abs(ij)-107.),vec2(2.))*1.04+pow(max(vec2(0.),abs(ij)-156.),vec2(2.7))*4.5);
 vec2 p=off+floor(cameraPosition.xz/31.25+.5)*31.25;
 // Subdivide close terrain in Yosemite. Blend back to the normal outer
 // rings before the original long-distance falloff begins.
 bool bixby=cameraPosition.x>39100.&&cameraPosition.x<45100.&&abs(cameraPosition.z-138600.)<2600.;
 bool morro=distance(cameraPosition.xz,vec2(133030.,249840.))<2250.;
 if(morro||bixby||(cameraPosition.x>230000.&&cameraPosition.x<258000.&&abs(cameraPosition.z+14600.)<9000.)){
    vec2 t=abs(ij);
    float cellStep=morro?4.6875:9.375;
    vec2 localStep=sign(ij)*(t*cellStep+pow(max(t-vec2(79.),vec2(0.)),vec2(2.))*.604);
    vec2 anchor=morro?vec2(131650.,249150.):bixby?vec2(39600.,136400.):vec2(231500.,-21000.);
    vec2 focus=anchor+floor((cameraPosition.xz-anchor)/cellStep+.5)*cellStep;
    p=mix(focus+localStep,p,smoothstep(vec2(90.),vec2(154.),t));
    off=p-cameraPosition.xz;
 }
 float r=max(abs(p.x),abs(p.y));
 vec2 fp=p-vec2(2000.,-11000.);
 float fd=max(abs(fp.x),abs(fp.y));
 el=mix(texture2D(nearMap,.5+p/(125.*1601.)).r,texture2D(nearMap,.5+p/(1000.*1601.)).g,clamp((r-94000.)/5000.,0.,1.));
 ${heightShader}
 el=mix(el,texture2D(fineMap,.5+fp/(31.25*1281.)).r,clamp((20000.-fd)/1000.,0.,1.));
 ${gradingShader}
 float land=landAt(p,el);
 el=lakeLevel(p,el,land);
 if(land>=.5)el=max(.6,el);
 v=vec3(p.x,max(0.,el)-dot(off,off)/12742000.,p.y);
 gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
 #include <logdepthbuf_vertex>
 }`,
      fragmentShader:
        glsl +
        `
 #include <logdepthbuf_pars_fragment>
 varying vec3 v;
 varying float el;
 #define PACIFIC
 ${eveningLand}
 ${terrainSurface}`,
    }),
  );
  ground.frustumCulled = false;
  scene.add(ground);
  const drawWeather = skyPass(renderer, uniforms);
  return (camera, time, f) => {
    if (f && f.agl < 250) {
      uniforms.airframe.value.set(f.x, f.z, f.y + f.a.deck, f.a.len);
      uniforms.orientation.value.set(
        Math.sin(f.h),
        -Math.cos(f.h),
        f.a.span * 0.5,
        Math.cos(f.bank),
      );
    } else uniforms.airframe.value.w = 0;
    const eye = camera.position;
    let nearest,
      range = 10000;
    for (const r of destinations) {
      if (r.code === "KSFO") continue;
      const dist = Math.hypot(eye.x - r.x, eye.z - r.z);
      if (dist < range) {
        nearest = r;
        range = dist;
      }
    }
    if (nearest) {
      const r = nearest;
      uniforms.activeStrip.value.set(r.x, r.z, r.dx, r.dz);
      uniforms.activeWidth.value.set(
        r.len,
        r.width * 0.5,
        ["KFAT", "KMER", "KMOD", "KSMX", "KSCK"].includes(r.code) ? 0.35 : 0.05,
        0,
      );
    } else uniforms.activeWidth.value.x = 0;
    forest(camera);
    updateRegion(camera);
    updateAirfields(camera);
    sky.position.copy(camera.position);
    uniforms.time.value = time;
    drawWeather(camera);
  };
}
