import * as T from "three";
import { unzlibSync } from "fflate";
import packed from "../data/city.bin";
import { height, obstacle } from "./world.js";
import { rng } from "./mesh.js";

// Metre-based UVs keep bay widths and floor levels consistent on buildings
// with different dimensions. Fade narrow mullions past their pixel footprint.
function facadeMaterial() {
  const mat = new T.MeshLambertMaterial();
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec4 facade; varying vec2 roof;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
   #include <begin_vertex>
   vec3 extent=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
   bool side=abs(normal.x)>.5;
   facade=vec4((side ? position.z*extent.z : position.x*extent.x), (0.5-position.y)*extent.y,normal.y,extent.y-7.);
   roof=position.xz;
   vec2 delta=instanceMatrix[3].xz-cameraPosition.xz;
   transformed.y-=dot(delta,delta)/12742000./extent.y;
  `,
      );
    shader.fragmentShader =
      "varying vec4 facade; varying vec2 roof;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
   #include <color_fragment>
   vec2 uv=facade.xy/vec2(2.85,3.42);
   vec2 f=abs(fract(uv)-.5);
   vec2 aa=clamp(fwidth(uv)*.5,.002,.36);
   vec2 pane=1.-smoothstep(vec2(.39,.31)-aa,vec2(.39,.31)+aa,f);
   float detail=1.-smoothstep(.55,1.8,fwidth(uv.y));
   float glass=mix(.48,pane.x*pane.y,detail);
   float vignette=1.-.36*smoothstep(0.,1.,facade.y/max(facade.w,2.));
   vec3 cladding=diffuseColor.rgb;
   float highrise=smoothstep(40.,130.,facade.w);
   float sky=pow(clamp(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),0.,1.),2.);
   vec3 shade=mix(vec3(.096,.165,.212),vec3(.24,.345,.416),1.-vignette);
   shade=mix(shade,vec3(.35,.47,.58),sky*highrise);
   glass=mix(glass,.85*glass+.14,highrise);
   float trim=1.-smoothstep(.01,.085,abs(fract(uv.y/7.)-.03));
   cladding*=1.-.15*trim*highrise;

   if(facade.z>.5){
     vec3 top=mix(cladding,vec3(.54,.51,.46),.43);
     float edge=smoothstep(.435,.48,max(abs(roof.x),abs(roof.y)));
     float hvac=1.-smoothstep(.155,.18,max(abs(roof.x+.15),abs(roof.y-.13)));
     diffuseColor.rgb=top*(.84+edge*.21-hvac*.21);
   }else{
     diffuseColor.rgb=mix(cladding,shade,glass*.83)*vignette;
   }
  `,
      );
  };
  return mat;
}
const palette = [
  0xe6d8bd, 0xc8c4bb, 0xa48b7b, 0xeae2d3, 0xd4b8a9, 0xbdb5a1, 0xc4c2b7,
  0x97796b, 0xe1e0d7, 0xddd2be,
];
const glass = [
  0x80a5bb, 0x515b68, 0x8b9fa8, 0xb0bcc1, 0x7796a8, 0x989589, 0x6995ae,
];
const exclusions = [
  [-1934, -18845, 33],
  [-2452, -19443, 32],
  [-1796, -18844, 27],
  [-2721, -20244, 16],
  [-2534, -19105, 35],
  [-1870, -18915, 30],
  [-1626, -19485, 70],
  [-1096, -16416, 86],
  [-6476, -20304, 32],
  [-1930, -18772, 36],
  [-4174, -22894, 8],
  [-1264, -17588, 93],
];
export function neighborhoods(scene) {
  const bytes = unzlibSync(
    Uint8Array.from(atob(packed), (c) => c.charCodeAt(0)),
  );
  const input = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const random = rng(463),
    mat = facadeMaterial(),
    geo = new T.BoxGeometry(),
    matrix = new T.Matrix4(),
    color = new T.Color();
  // Store the tall buildings at the head of each spatial batch. Smaller homes
  // are only rendered near the aircraft, but retain their collision volumes.
  const tiles = new Map(),
    details = [],
    r = rng(88);
  for (let off = 0; off < input.byteLength; off += 8) {
    const flags = bytes[off + 7],
      south = flags >> 7;
    const x = input.getInt16(off, true) + 41000 * south,
      z = input.getInt16(off + 2, true) - 15000 + 45000 * south;
    const h = bytes[off + 6],
      w = bytes[off + 4],
      d = bytes[off + 5],
      angle = ((flags & 127) * Math.PI) / 180;
    if (
      !h ||
      (!south &&
        exclusions.some(([u, v, r]) => (x - u) ** 2 + (z - v) ** 2 < r * r))
    )
      continue;
    const y = height(x, z);
    if (y < 0.25) continue;
    const ix = Math.floor(x / 3400),
      iz = Math.floor(z / 3400),
      tile = ix + iz * 1000;
    if (!tiles.has(tile))
      tiles.set(tile, {
        x: (ix + 0.5) * 3400,
        z: (iz + 0.5) * 3400,
        rows: [],
        tall: 0,
        medium: 0,
      });
    const t = tiles.get(tile);
    const high = h > 34 && w > 14 && d > 14;
    const setback = high ? Math.min(14, h * 0.055) : 0;
    t.rows.push([x, y, z, w, d, h - setback, angle]);
    if (high) {
      details.push([
        x,
        y + h - setback * 0.55,
        z,
        w * (0.4 + r() * 0.4),
        setback * 0.9,
        d * (0.32 + r() * 0.45),
        angle,
        0x8f928e,
      ]);
      const acW = Math.max(1.4, w * 0.13),
        acD = Math.max(1.4, d * 0.12);
      for (let k of [-1, 0, 1])
        details.push([
          x + Math.cos(angle) * k * acW * 1.2,
          y + h - 0.05 * setback,
          z + Math.sin(angle) * k * acW * 1.2,
          acW,
          setback * 0.1,
          acD,
          angle,
          k ? 0xb5b3ad : 0x656a70,
        ]);
      if (h > 110 && r() > 0.55)
        details.push([x, y + h - 3, z, 0.7, 6, 0.7, 0, 0x778188]);
    }

    if (h >= 30) t.tall++;
    if (h >= 13) t.medium++;
    const c = Math.cos(angle),
      s = Math.sin(angle);
    const polygon =
      w > 30 || d > 30
        ? [
            [1, 1],
            [1, -1],
            [-1, -1],
            [-1, 1],
          ].map(([u, v]) => [
            x + (c * w * u - s * d * v) / 2,
            z + (s * w * u + c * d * v) / 2,
          ])
        : undefined;
    obstacle(x, z, c * w + s * d, c * d + s * w, y + h, polygon);
  }
  const rooftop = new T.InstancedMesh(
    geo,
    new T.MeshLambertMaterial(),
    details.length,
  );
  let index = 0;
  for (const [x, y, z, w, h, d, angle, shade] of details) {
    matrix.makeRotationY(-angle);
    matrix.scale({ x: w, y: h, z: d });
    matrix.setPosition(x, y, z);
    rooftop.setMatrixAt(index, matrix);
    rooftop.setColorAt(index++, color.setHex(shade));
  }
  scene.add(rooftop);
  for (const { rows, x: X, z: Z, tall, medium } of tiles.values()) {
    const tile = new T.InstancedMesh(geo, mat, rows.length);
    let i = 0;
    for (const [x, y, z, w, d, h, angle] of rows) {
      matrix.makeRotationY(-angle);
      matrix.scale({ x: w, y: h + 7, z: d });
      matrix.setPosition(x, y + (h - 7) / 2, z);
      tile.setMatrixAt(i, matrix);
      const colors = h > 48 && random() > 0.27 ? glass : palette;
      color.setHex(colors[Math.floor(random() * colors.length)]);
      color.multiplyScalar(0.78 + random() * 0.22);
      tile.setColorAt(i++, color);
    }
    scene.add(tile);
    tile.boundingSphere = new T.Sphere(new T.Vector3(X, 130, Z), 2540);
    const all = tile.count;
    tile.onBeforeRender = (_renderer, _scene, camera) => {
      const dist = Math.hypot(
        camera.position.x - X,
        camera.position.z - Z,
        camera.position.y,
      );
      const fade = Math.min(1, Math.max(0, (dist - 4500) / 4100));
      const small = Math.round((all - medium) * (1 - fade));
      const mid = Math.round(
        (medium - tall) * Math.min(1, Math.max(0, (16500 - dist) / 8000)),
      );
      tile.count = dist > 34000 ? 0 : small + mid + tall;
    };
  }
}
