import * as T from "three";
import { unzlibSync } from "fflate";
import network from "../data/angeles-streets.bin";
import { group, rod, cyl, box, bake, rng } from "./mesh.js";
import { readTiles } from "./city-tile-cache.js";
import groups from "../data/angeles-close.json";
import dome from "../data/angeles-close-dome.bin";
import sign from "../data/angeles-close-sign.bin";
const downloads = { sign, dome };

function detail(scene, height) {
  for (const [name, left, top, cols, rows] of groups) {
    const s = 31.25;
    const x = (i) => Math.floor((((i * 360) / 65536 - 57.625) * 88250) / s) * s;
    const z = (j) =>
      Math.floor(
        ((37.62 -
          (Math.atan(Math.sinh((1 - j / 32768) * Math.PI)) * 180) / Math.PI) *
          111000) /
          s,
      ) * s;
    const w = (x(left + cols) - x(left)) / s + 1,
      d = (z(top + rows) - z(top)) / s + 1;
    const g = new T.PlaneGeometry(s * w, s * d, w, d);
    const { position: p, uv } = g.attributes;
    for (let i = 0; i < p.count; i++) {
      const X = x(left) + (i % (w + 1)) * s,
        Z = z(top) + (d - Math.floor(i / (w + 1))) * s;
      p.setXYZ(i, X, height(X, Z), Z);
      uv.setXY(
        i,
        (((X / 88250 + 57.625) * 65536) / 360 - left) / cols,
        1 -
          ((1 -
            Math.asinh(Math.tan(((37.62 - Z / 111000) * Math.PI) / 180)) /
              Math.PI) *
            32768 -
            top) /
            rows,
      );
    }
    g.computeBoundingSphere();
    const uniforms = { raster: { value: null }, imageOpacity: { value: 0 } };
    const mat = new T.ShaderMaterial({
      side: T.BackSide,
      transparent: true,
      depthWrite: false,
      uniforms,
      vertexShader: `
    #include <common>
    #include <logdepthbuf_pars_vertex>
    varying vec2 u;
    varying float distanceTo;
    void main(){
     u=uv;vec3 p=position;vec2 delta=p.xz-cameraPosition.xz;
     p.y+=.18-dot(delta,delta)/12742000.;
     distanceTo=length(cameraPosition-p);
     gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
     #include <logdepthbuf_vertex>
    }`,
      fragmentShader: `
    #include <logdepthbuf_pars_fragment>
    varying vec2 u;varying float distanceTo;
    uniform sampler2D raster;uniform float imageOpacity;
    void main(){
     #include <logdepthbuf_fragment>
     vec2 a=min(u,1.-u);
     float emphasis=imageOpacity*smoothstep(0.,.09,min(a.x,a.y))*(1.-smoothstep(1550.,2930.,distanceTo));
     gl_FragColor=vec4(texture2D(raster,u).rgb,emphasis*.92);
    }`,
    });
    const m = new T.Mesh(g, mat);
    m.renderOrder = -2;
    scene.add(m);
    let requested = false;
    m.onBeforeRender = (_, s, camera) => {
      if (
        requested ||
        camera.position.distanceTo(g.boundingSphere.center) > 6400
      )
        return;
      requested = true;
      readTiles({ name, cols, rows }, downloads[name])
        .then((t) => {
          uniforms.raster.value = t;
          uniforms.imageOpacity.value = 1;
        })
        .catch((e) => console.warn(name, e));
    };
  }
}
function corridors(scene, district, height, clear) {
  const pos = [],
    colors = [],
    indices = [];
  const random = rng(83943),
    trees = district.trees.slice();
  for (const [width, pts] of district.roads) {
    let prev;
    for (let j = 1; j < pts.length; j++) {
      const [x, z] = pts[j - 1],
        [X, Z] = pts[j],
        L = Math.hypot(x - X, z - Z);
      if (L < 1) continue;
      const u = (((Z - z) / L) * width) / 2,
        v = (((x - X) / L) * width) / 2,
        n = Math.ceil(L / 58);
      for (let k = j === 1 ? 0 : 1; k <= n; k++) {
        const a = x + ((X - x) * k) / n,
          b = z + ((Z - z) * k) / n;
        const h = height(a, b);
        if (h < 1 || !clear(a, b) || Math.hypot(a - 364916, b - 393648) < 136) {
          prev = null;
          continue;
        }
        if (prev) {
          const [p, y, q] = prev;
          const i = pos.length / 3;
          pos.push(
            p - u,
            y,
            q - v,
            p + u,
            y,
            q + v,
            a - u,
            h + 0.28,
            b - v,
            a + u,
            h + 0.28,
            b + v,
          );
          const c = width > 12 ? 0.089 : 0.154;
          for (let m = 0; m < 4; m++) colors.push(c, c * 0.98, c * 0.94);
          indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3);
          if (width >= 10 && width < 16 && random() > 0.55)
            trees.push([a + u * 1.48, b + v * 1.48]);
        }
        prev = [a, h + 0.28, b];
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  const roads = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true }),
  );
  scene.add(roads);
  const palms = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshLambertMaterial(),
    trees.length,
  );
  const M = new T.Matrix4(),
    color = new T.Color();
  let i = 0;
  for (const [x, z] of trees) {
    if (!clear(x, z)) continue;
    const h = height(x, z);
    if (h < 1) continue;
    const r = 2.5 + random() * 3;
    M.makeScale(r, r * 1.3, r);
    M.setPosition(x, h + r, z);
    palms.setMatrixAt(i, M);
    palms.setColorAt(
      i++,
      color.setHSL(0.17 + random() * 0.12, 0.29, 0.16 + random() * 0.15),
    );
  }
  palms.count = i;
  scene.add(palms);
}
function stadium(scene, height, obstacle) {
  const g = group(scene, 364916, height(364916, 393648) + 1, 393648);
  obstacle(364916, 393648, 252, 240, g.position.y + 40);
  g.rotation.y = -0.64;
  cyl(g, 0x67685b, 0, -6, 0, 128, 134, 17, 40);
  cyl(g, 0x457245, 0, 3, 0, 91, 91, 1.4, 36);
  const diamond = group(g, 0, 4, 20);
  diamond.rotation.y = 0.785;
  box(diamond, 0xbb8854, 0, 0, 0, 45, 0.8, 45);
  box(diamond, 0x527337, 0, 0.5, 0, 27, 0.5, 27);
  for (let i = 0; i < 56; i++) {
    const s = group(g);
    s.rotation.y = (i * Math.PI) / 28;
    const count = Math.cos(s.rotation.y) < -0.61 ? 2 : 5;
    for (let j = 0; j < count; j++)
      box(
        s,
        [0xe3b451, 0x6691b3, 0x69a599, 0x639bc4, 0xe6d2a1][j],
        0,
        7 + 6 * j,
        87 + j * 7,
        14,
        5.97,
        7.4,
      );
    box(s, 0xa09b94, 0, count * 3.1, 90 + count * 7, 15, count * 6.4, 6);
    if (i % 7 === 0) {
      rod(s, 0x89898a, [0, 10, 120], [0, 47, 120], 0.81);
      box(s, 0xf4f4e4, 0, 47, 120, 22, 5, 1);
    }
  }
  box(g, 0x405063, 0, 29, -105, 50, 20, 2);
  bake(g, false);
}
export function districts(scene, height, obstacle, clear) {
  const map = JSON.parse(
    new TextDecoder().decode(
      unzlibSync(Uint8Array.from(atob(network), (c) => c.charCodeAt(0))),
    ),
  );
  for (const area of Object.values(map)) corridors(scene, area, height, clear);
  stadium(scene, height, obstacle);
  detail(scene, height);
  const cranes = group(scene);
  for (const [x, z] of map.LosAngeles.cranes) {
    const g = group(cranes, x, 4, z);
    g.rotation.y = (z > 430350 ? 0 : Math.PI) + (x < 365000 ? 1.18 : 0);
    for (const k of [-1, 1]) {
      for (const l of [-1, 1])
        rod(g, 0x758f99, [k * 8, 0, l * 12], [k * 5, 46, l * 10], 1.38, 5);
      rod(g, 0x7698a5, [k * 5, 46, -10], [k * 5, 85, 0], 1.2);
      rod(g, 0x455868, [k * 5, 85, 0], [k * 5, 48, 55], 0.3);
      box(g, 0xa7b6b5, k * 5, 47, 15, 1.5, 2, 88);
    }
    box(g, 0x86959a, 0, 49, -12, 12, 8, 18);
    obstacle(x, z, 18, 28, 89);
  }
  bake(cranes, false);
}
