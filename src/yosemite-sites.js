import * as T from "three";
import { box, group, cyl, rod, face, bake, rng } from "./mesh.js";
import data from "../data/yosemite-landmarks.json";

// Endpoints come from the two OSM creek centrelines, with the vertical
// profile sampled from terrain. Advance narrow strands down the cliff.
export function cascades(scene, height) {
  const g = group(scene);
  const clock = { value: 0 };
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { t: clock },
    vertexShader: `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec2 st;
  void main(){
   st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   #include <logdepthbuf_vertex>
  }`,
    fragmentShader: `
  #include <logdepthbuf_pars_fragment>
  varying vec2 st;
  uniform float t;
  void main(){
   #include <logdepthbuf_fragment>
   float yy=st.y*32.-t*1.67;
   float drift=sin(st.y*7.-t*.75)*.084+sin(yy*2.7)*.026;

   float x=st.x+drift*st.y+sin(yy*.53+st.x*1.2)*st.y*.086;
   float vapour=sin(yy*3.21+17.*x+sin(42.*x))*.12+sin(x*107.+yy*2.08)*.074;
   float breakup=clamp(.8+vapour+.11*sin(yy*.56-6.*x),0.,1.);

   float streak=sin(58.*x+.35*yy)*.15+sin(22.*x+yy)*.12;
   float mist=1.-smoothstep(.14,.85,abs(x-.5)*1.53);
   float core=smoothstep(.17,.76,1.-abs(x-.5)*2.+vapour);
   gl_FragColor=vec4(.86,.92,1.,clamp(core*(.58+streak)*breakup+mist*.34,0.,1.)*(1.-.38*st.y));
  }`,
  });
  for (const track of data.streams) {
    const points = [],
      uv = [],
      indices = [];
    for (let i = 1; i < track.length; i++) {
      let [x, z] = track[i - 1],
        [X, Z] = track[i],
        step = Math.ceil(Math.hypot(X - x, Z - z) / 7);
      for (let j = 0; j < step; j++) {
        const a = x + ((X - x) * j) / step,
          b = z + ((Z - z) * j) / step;
        const y = height(a, b);
        const gradient = height(a, b + 8) - height(a, b - 8);
        const run = height(a + 8, b) - height(a - 8, b);
        const magnitude = Math.max(1, Math.hypot(gradient, run));
        const steep = Math.min(1, magnitude / 20);
        const e = 2.15 + steep * 13.5;
        let k = points.length / 3;
        // Offset the stream downhill along the local cliff normal. Keep the
        // ribbon transverse to the fall so it remains visible from the west.
        const lift = 2 + steep * 24;
        const nx = -run / magnitude,
          nz = -gradient / magnitude;
        const dx = track === data.streams[0] ? 0.57 * nx - 0.43 : nx;
        const dz = track === data.streams[0] ? 0.57 * nz - 0.43 : nz;
        for (const side of [-1, 1]) {
          points.push(
            a + lift * dx + side * e * dz,
            y + 6,
            b + lift * dz - side * e * dx,
          );
          uv.push(
            (1 + side) * 0.5,
            Math.max(
              0,
              Math.min(1, (height(track[0][0], track[0][1]) - y) / 560),
            ),
          );
        }
        if (k > 0) indices.push(k - 2, k - 1, k, k, k - 1, k + 1);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(indices);
    const water = new T.Mesh(geo, mat);
    water.onBeforeRender = () => {
      clock.value = performance.now() * 0.001;
    };
    g.add(water);
  }
}

export function diamond(scene, height, obstacle) {
  const [xs, zs] = [data.field.map((p) => p[0]), data.field.map((p) => p[1])];
  const x = (Math.min(...xs) + Math.max(...xs)) * 0.5,
    z = (Math.min(...zs) + Math.max(...zs)) * 0.5,
    y = height(x, z);
  const g = group(scene, x, y, z);
  g.rotation.y = -0.84;
  obstacle(x, z, 210, 180, y + 29);
  cyl(g, 0xb5936a, 0, -0.7, 0, 101, 100, 3.6, 36);
  cyl(g, 0x527643, 0, 1.22, 0, 92, 92, 1, 36);
  const d = group(g, 0, 1.8, 23);
  d.rotation.y = 0.7854;
  box(d, 0xb28257, 0, 0.1, 0, 43, 0.3, 43);
  box(d, 0x5a7942, 0, 0.31, 0, 27, 0.2, 27);
  for (let k of [-1, 1])
    rod(g, 0xe4dfce, [0, 2.35, 53], [k * 76, 2.35, -24], 0.32, 4);
  for (let i = -14; i <= 14; i++) {
    const tier = group(g);
    tier.rotation.y = i * 0.142;
    for (let j = 0; j < 4; j++)
      box(
        tier,
        j === 3 ? 0xc0b39f : 0x386771,
        0,
        4 + 3 * j,
        77 + 4 * j,
        13,
        3.8,
        5,
      );
    box(tier, 0x93584a, 0, 8, 91, 14, 17, 4);
    if (i % 5 === 0) {
      rod(tier, 0x929897, [0, 15, 89], [0, 36, 89], 0.8);
      box(tier, 0xe9e5d7, 0, 36, 89, 16, 5, 1);
    }
  }
  box(g, 0x344149, 0, 16, -85, 51, 23, 4);
  bake(g, false);
}
