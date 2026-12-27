import { packedBytes } from "./packed.js";
import { sanDiegoBay } from "./diego-bay.js";
import diego from "../data/diego-towns.bin";
import { districts } from "./angeles-streets.js";
import {
  angelesHighlights,
  specialSite,
  urbanMaterial,
} from "./angeles-towers.js";
import urban from "../data/angeles-urban.bin";
import ventura from "../data/angeles-county.bin";
import { coastLandmarks } from "./coast-landmarks.js";
import coastal from "../data/coast-towns.bin";
import { cascades, diamond } from "./yosemite-sites.js";
import fresno from "../data/yosemite-landmarks.json";
import * as T from "three";
import { unzlibSync } from "fflate";
import additional from "../data/yosemite-towns.bin";
import raw from "../data/sierra-towns.bin";
import places from "../data/sierra-landmarks.json";
import { group, bake, slab, box, cyl, sphere, rng } from "./mesh.js";
import { regional } from "./fields.js";
import { mappedWater } from "./hydrology.js";

function clear(x, z) {
  for (const { r, w, offset, strips } of regional) {
    if (Math.abs(x - r.x) > 5400 || Math.abs(z - r.z) > 5400) continue;
    const [s, t] = r.local(x, z);
    if (s >= -400 && s <= r.len + 400 && Math.abs(t - offset) < w + 200)
      return false;
    for (const a of strips) {
      const [u, v] = a.local(x, z);
      if (u >= -230 && u <= a.len + 230 && Math.abs(v) < 290) return false;
    }
  }
  return !mappedWater(x, z);
}
function townMaterial() {
  const m = new T.MeshLambertMaterial();
  m.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying vec3 wall;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `
    #include <begin_vertex>
    vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    wall=vec3(abs(normal.x)>.5?position.z*size.z:position.x*size.x,(.5-position.y)*size.y,normal.y);
    vec2 d=instanceMatrix[3].xz-cameraPosition.xz;
    transformed.y-=dot(d,d)/(12742000.*size.y);
   `,
      );
    s.fragmentShader =
      "varying vec3 wall;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `
    #include <color_fragment>
    if(wall.z<.1){
      vec2 uv=wall.xy/vec2(3.4,3.1);
      vec2 t=abs(fract(uv)-.5);
      float mask=(1.-smoothstep(.19,.31,max(t.x,t.y)))*(1.-smoothstep(.4,.9,fwidth(uv.y)));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.038,.069,.081),mask*.87);
    }else diffuseColor.rgb*=.54;
   `,
      );
  };
  return m;
}
function blocks(scene, height, obstacle, raw) {
  const southern = raw === urban || raw === ventura || raw === diego;
  const data = unzlibSync(packedBytes(raw));
  const reader = new DataView(data.buffer, data.byteOffset, data.length);
  const cube = new T.BoxGeometry(),
    material = southern ? urbanMaterial() : townMaterial(),
    matrix = new T.Matrix4(),
    swatch = new T.Color(),
    random = rng(675);
  const colors = [
    0x847661, 0x9a856f, 0xafb2b2, 0xa9937a, 0x756e66, 0x9f8466, 0xc5ae90,
    0xb1a69a,
  ];
  for (let off = 0; off < data.length;) {
    const ix = data[off],
      iz = data[off + 1],
      baseX =
        (raw === diego
          ? 360000
          : southern
            ? 180000
            : raw === coastal
              ? 30000
              : 98000) +
        4000 * ix,
      baseZ =
        (raw === diego
          ? 390000
          : southern
            ? 280000
            : raw === coastal
              ? 120000
              : -234000) +
        4000 * iz;
    let end = off + 10;
    while (end < data.length && data[end] === ix && data[end + 1] === iz)
      end += 10;
    const mesh = new T.InstancedMesh(cube, material, (end - off) / 10);
    let n = 0;
    for (; off < end; off += 10) {
      const x = baseX + reader.getUint16(off + 2, true),
        z = baseZ + reader.getUint16(off + 4, true);
      if (southern && specialSite(x, z)) continue;
      if (!clear(x, z) || Math.hypot(x - 228101, z - 98569) < 114) continue;
      const h = data[off + 8],
        w = data[off + 6],
        d = data[off + 7],
        yaw = (data[off + 9] * Math.PI) / 180;
      const y = height(x, z);
      if (y < 2 || (Math.abs(x - 225915) < 190 && Math.abs(z + 212000) < 190))
        continue;
      matrix.makeRotationY(-yaw);
      matrix.scale({ x: w, y: h + 5, z: d });
      matrix.setPosition(x, y + (h - 5) * 0.5, z);
      mesh.setMatrixAt(n, matrix);
      mesh.setColorAt(
        n++,
        swatch.setHex(colors[Math.floor(random() * colors.length)]),
      );
      obstacle(x, z, w, d, y + h);
    }
    mesh.count = n;
    mesh.boundingSphere = new T.Sphere(
      new T.Vector3(baseX + 2000, 1730, baseZ + 2000),
      3400,
    );
    mesh.onBeforeRender = (_r, _s, camera) => {
      const dist = mesh.boundingSphere.center.distanceTo(camera.position);
      mesh.count = Math.round(
        n * Math.min(1, Math.max(0, (13000 - dist) / 6800)),
      );
    };
    if (n) scene.add(mesh);
  }
}
function center(scene, height, obstacle, places, original) {
  const reno = group(scene);
  for (const [h, p] of places.parts) {
    const [xx, zz] = [p.map((v) => v[0]), p.map((v) => v[1])];
    const x = (Math.max(...xx) + Math.min(...xx)) * 0.5,
      z = (Math.max(...zz) + Math.min(...zz)) * 0.5;
    const y = height(x, z);
    if (!clear(x, z) || Math.hypot(x - 228101, z - 98569) < 114) continue;
    const w = Math.max(...xx) - Math.min(...xx),
      d = Math.max(...zz) - Math.min(...zz);
    obstacle(x, z, w, d, y + h, p);
    slab(
      reno,
      h >= 95 ? 0x567986 : h >= 40 ? 0xb5ae9c : 0x928676,
      p.slice(0, -1),
      y - 4,
      h + 4,
    );
    for (let j = 1; j < p.length; j++) {
      const [a, b] = p[j - 1],
        [c, e] = p[j],
        length = Math.hypot(a - c, b - e);
      if (length < 5 || h < 32) continue;
      const side = group(reno, (a + c) * 0.5, y, (b + e) * 0.5);
      side.rotation.y = -Math.atan2(e - b, c - a);
      for (let k = h - 5; k > 8; k -= 4.2)
        box(side, h > 105 ? 0xabc3cb : 0x506573, 0, k, 0, length, 1.52, 0.48);
    }
  }
  for (const [w, pts] of places.roads)
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = pts[i - 1],
        [c, d] = pts[i],
        x = (a + c) * 0.5,
        z = (b + d) * 0.5;
      const len = Math.hypot(a - c, b - d);
      if (len > 230 || len < 1 || !clear(x, z)) continue;
      const road = box(reno, 0x575756, x, height(x, z) + 0.1, z, len, 0.24, w);
      road.rotation.order = "YXZ";
      road.rotation.y = -Math.atan2(d - b, c - a);
      road.rotation.z = Math.atan2(height(c, d) - height(a, b), len);
    }
  if (original)
    sphere(
      reno,
      0x748b90,
      225873,
      height(225873, -211991) + 24,
      -211991,
      30,
      30,
      30,
    );
  bake(reno, false);
}
export function towns(scene, height, obstacle) {
  blocks(scene, height, obstacle, raw);
  blocks(scene, height, obstacle, additional);
  blocks(scene, height, obstacle, coastal);
  blocks(scene, height, obstacle, urban);
  blocks(scene, height, obstacle, ventura);
  blocks(scene, height, obstacle, diego);
  center(scene, height, obstacle, places, true);
  center(scene, height, obstacle, fresno, false);
  cascades(scene, height);
  diamond(scene, height, obstacle);
  coastLandmarks(scene, height, obstacle);
  angelesHighlights(scene, height, obstacle);
  districts(scene, height, obstacle, clear);
  sanDiegoBay(scene, height, obstacle, center);
}
