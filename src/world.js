import * as T from "three";
import { unzlibSync } from "fflate";
import { clamp, runways, fleet } from "./flight.js";
import { V, rng, texture } from "./mesh.js";
import data from "../data/bay.json";
import roads from "../data/streets.png";
import close from "../data/terrain10.bin";
import far from "../data/terrain7.bin";
export const strips = runways(data.runways),
  destinations = [strips[8], strips[4], strips[16]];
export { data };
const decode = (s) =>
  new Int16Array(
    unzlibSync(Uint8Array.from(atob(s), (c) => c.charCodeAt(0))).buffer,
  );
const local = decode(close),
  region = decode(far);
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
export function obstacle(x, z, w, d, top, p) {
  const b = { x, z, w: w / 2, d: d / 2, top, p };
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
function sample(d, x, z) {
  x += 800;
  z += 800;
  const i = Math.floor(x),
    j = Math.floor(z),
    n = j * 1601 + i;
  x -= i;
  z -= j;
  return (
    ((d[n] * (1 - x) + d[n + 1] * x) * (1 - z) +
      (d[n + 1601] * (1 - x) + d[n + 1602] * x) * z) *
    0.5
  );
}
export function height(x, z) {
  const v = Math.max(Math.abs(x), Math.abs(z));
  if (v > 799000) return 0;
  if (v < 94000) return Math.max(0, sample(local, x / 125, z / 125));
  const t = clamp((v - 94000) / 5000, 0, 1);
  return Math.max(
    0,
    sample(region, x / 1000, z / 1000) * t +
      (1 - t) * (t < 1 ? sample(local, x / 125, z / 125) : 0),
  );
}
export const env = {
  height,
  runway,
  rough: (x, z) => !runway(x, z, 7) && !inside(x, z, data.boundary),
  hit(f) {
    if (f.y > 1600) return false;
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
function heightMap(raw) {
  const tex = new T.DataTexture(
    Uint16Array.from(raw, (v) => T.DataUtils.toHalfFloat(v * 0.5)),
    1601,
    1601,
    T.RedFormat,
    T.HalfFloatType,
  );
  tex.magFilter = tex.minFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
const glsl = `
uniform sampler2D noiseTex;
uniform vec3 sun;
uniform float time;
float noise2(vec2 p){return texture2D(noiseTex,p/256.).r;}
float cloud(vec2 p){return noise2(p)*.53+noise2(p*2.04)*.26+noise2(p*4.13)*.135+noise2(p*8.28)*.075;}
vec3 horizon(vec3 dir){
 return mix(vec3(.78,.862,.906),vec3(1.,.895,.72),pow(max(0.,dot(dir,sun)),4.));
}
`;
export function world(scene) {
  const random = rng(9),
    noiseTex = new T.DataTexture(
      Uint8Array.from({ length: 65536 }, () => random() * 256),
      256,
      256,
      T.RedFormat,
    );
  noiseTex.wrapS = noiseTex.wrapT = T.RepeatWrapping;
  noiseTex.minFilter = noiseTex.magFilter = T.LinearFilter;
  noiseTex.needsUpdate = true;
  const uniforms = {
    noiseTex: { value: noiseTex },
    sun: { value: V(0.67, 0.57, 0.42).normalize() },
    time: { value: 0 },
    nearMap: { value: heightMap(local) },
    farMap: { value: heightMap(region) },
    streets: { value: new T.TextureLoader().load(roads) },
  };
  const sky = new T.Mesh(
    new T.SphereGeometry(360000, 36, 20),
    new T.ShaderMaterial({
      uniforms,
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 dir;
 void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.999;}`,
      fragmentShader:
        glsl +
        `
 varying vec3 dir;
 void main(){
 vec3 d=normalize(dir);
 float a=max(0.,dot(d,sun));
 float h=max(0.,d.y+.00031*sqrt(max(0.,cameraPosition.y)));
 vec3 c=mix(horizon(d),mix(vec3(.24,.55,.812),vec3(.052,.246,.511),min(1.,h)),1.-exp(-h*5.8));
 c*=exp(-max(0.,cameraPosition.y)*.000064*h);
 c+=vec3(1.,.85,.59)*(.41*pow(a,19.)+1.5*pow(a,650.)+smoothstep(.99991,.99998,a));
 if(d.y>.018){
 vec2 p=d.xz/(.032+d.y)*3.+cameraPosition.xz*.0002+time*.002;
 float k=cloud(p*2.5);
 c=mix(c,vec3(.99,.97,.96),smoothstep(.48,.76,k)*.48*smoothstep(.02,.14,d.y));
 }
 gl_FragColor=vec4(c,1.);
 }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -100;
  scene.add(sky);
  const geo = new T.PlaneGeometry(2, 2, 416, 416);
  const ground = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms,
      side: T.DoubleSide,
      vertexShader: `
 #include <common>
 #include <logdepthbuf_pars_vertex>
 uniform sampler2D nearMap,farMap;
 varying vec3 v;
 varying float el;
 void main(){
 vec2 ij=position.xy*208.;
 vec2 off=ij*125.+sign(ij)*pow(max(vec2(0.),abs(ij)-92.),vec2(2.5))*1.92;
 vec2 p=off+floor(cameraPosition.xz/125.+.5)*125.;
 float r=max(abs(p.x),abs(p.y));
 el=mix(texture2D(nearMap,.5+p/(125.*1601.)).r,texture2D(farMap,.5+p/(1000.*1601.)).r,smoothstep(94000.,99000.,r));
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
 uniform sampler2D streets;
 void main(){
 #include <logdepthbuf_fragment>
 vec3 d=normalize(v-cameraPosition);
 float dist=length(v-cameraPosition);
 vec2 p=v.xz;
 vec3 c;
 if(el<.17){
 float ripple=noise2(p*vec2(.038,.2)+time*.12)+noise2(p*vec2(.015,.034)-time*.08);
 float glint=pow(max(dot(reflect(d,normalize(vec3(.06*(ripple-1.),1.,.08*(ripple-1.)))),sun),0.),92.);
 c=mix(vec3(.069,.322,.43),vec3(.34,.611,.703),.12+ripple*.105+pow(1.-abs(d.y),4.)*.61)+vec3(1.,.86,.52)*glint;
 }else{
 float n=cloud(p*.0025);
 vec3 nor=normalize(cross(dFdx(v),dFdy(v)));if(nor.y<0.)nor=-nor;
 c=mix(vec3(.236,.327,.226),vec3(.719,.632,.397),smoothstep(.23,.81,n));
 c*=.55+.68*max(0.,dot(nor,sun));
 vec2 uv=(p+vec2(15000.,35000.))/vec2(20480.,40960.);
 if(min(uv.x,uv.y)>0. && max(uv.x,uv.y)<1.){
 float road=texture2D(streets,vec2(uv.x,1.-uv.y)).r;
 c=mix(c,vec3(.61,.575,.555)-.32*road+noise2(p*.012)*.135,smoothstep(.018,.42,road));
 }
 c+=.052*(noise2(p*.22)-.5);
 }
 float haze=1.-exp(-dist/(35000.+cameraPosition.y*3.2));
 gl_FragColor=vec4(mix(c,horizon(d),haze),1.);
 }`,
    }),
  );
  ground.frustumCulled = false;
  scene.add(ground);
  const cloudtex = texture(256, 256, (c) => {
    const grad = c.createRadialGradient(128, 128, 0, 128, 128, 126);
    for (const [k, a] of [
      [0, 1],
      [0.46, 0.93],
      [0.74, 0.56],
      [1, 0],
    ])
      grad.addColorStop(k, "rgba(255,255,255," + a + ")");
    c.fillStyle = grad;
    c.fillRect(0, 0, 256, 256);
  });
  const clouds = groupClouds(scene, cloudtex, random);
  return (camera, time) => {
    sky.position.copy(camera.position);
    uniforms.time.value = time;
    clouds.position.set(
      Math.round(camera.position.x / 80000) * 80000,
      0,
      Math.round(camera.position.z / 80000) * 80000,
    );
  };
}
function groupClouds(scene, map, random) {
  const clouds = new T.Group();
  scene.add(clouds);
  const m = new T.SpriteMaterial({
    map,
    opacity: 0.61,
    depthWrite: false,
    color: 0xfffcf6,
  });
  for (let i = 0; i < 37; i++) {
    let x = random() * 106000 - 53000,
      z = random() * 106000 - 53000,
      y = 1500 + random() * 2300;
    for (let j = 0; j < 15; j++) {
      const o = new T.Sprite(m);
      clouds.add(o);
      const s = 680 + random() * 1750;
      o.scale.set(s * 1.43, s * 0.65, 1);
      o.position.set(
        x + random() * 5500,
        y + random() * 720,
        z + random() * 2250,
      );
    }
  }
  return clouds;
}
