import { detailedZone, addBlocks } from "./city-blocks.js";
import * as T from "three";
import { unzlibSync } from "fflate";
import { cityShadow, shadowSheet } from "./city-light.js";
import { regional } from "./fields.js";
import east from "../data/city-east.bin";
import inland from "../data/city-inland.bin";
import origins from "../data/city-origins.json";
import packed from "../data/city.bin";
import { height, obstacle } from "./world.js";
import { rng } from "./mesh.js";

// Metre-based UVs keep bay widths and floor levels consistent on buildings
// with different dimensions. Fade narrow mullions past their pixel footprint.
function facadeMaterial() {
  const mat = new T.MeshLambertMaterial();
  mat.onBeforeCompile = (shader) => {
    const varyings =
      "varying vec4 facade; varying vec2 roof; varying vec4 pointStyle;\n";
    shader.uniforms.shadeAtlas = { value: shadowSheet() };
    shader.vertexShader =
      varyings +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
   #include <begin_vertex>
   vec3 extent=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
   bool side=abs(normal.x)>.5;
   facade=vec4((side ? position.z*extent.z : position.x*extent.x), (0.5-position.y)*extent.y,normal.y,extent.y-7.);
   roof=position.xz;
   float id=fract(sin(dot(floor(instanceMatrix[3].xz),vec2(7.19,2.02)))*141.91);
   pointStyle=vec4((instanceMatrix*vec4(position,1.)).xyz,id);
   vec2 delta=instanceMatrix[3].xz-cameraPosition.xz;
   transformed.y-=dot(delta,delta)/12742000./extent.y;
  `,
      );
    shader.fragmentShader =
      varyings +
      cityShadow +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
   #include <color_fragment>
   float id=pointStyle.w;
   bool tower=facade.w>45.;
   float clipHeight=clamp(facade.y/max(facade.w,2.),0.,1.);
   vec2 uv=facade.xy/vec2((tower?1.62:2.5)+id*1.45,3.+.9*fract(id*59.));
   vec2 f=abs(fract(uv)-.5);
   vec2 aa=clamp(fwidth(uv)*.45,.003,.45);
   float steel=step(.48,id)*smoothstep(26.,75.,facade.w);
   vec2 win=mix(vec2(.215+id*.13,.24),vec2(.47,.38),steel);
   vec2 pane=1.-smoothstep(win-aa,win+aa,f);
   float detail=1.-smoothstep(.43,1.04,max(fwidth(uv.y),fwidth(uv.x)*.44));
   float glass=mix(.27+.49*steel,pane.x*pane.y,detail);
   float vis=visibility(pointStyle.xyz);
   vec3 cladding=diffuseColor.rgb;
   vec3 viewRay=normalize(vViewPosition);
   float sky=pow(clamp(1.-abs(dot(normalize(vNormal),viewRay)),0.,1.),2.);
   vec3 refl=inverseTransformDirection(reflect(-viewRay,normalize(vNormal)),viewMatrix);
   vec3 shade=mix(vec3(.034,.067,.1),vec3(.19,.31,.45),.92-.83*clipHeight);

   float suite=fract(sin(dot(floor(uv),vec2(2.91,89.71))+id*9.02)*849.7);
   float blinds=step(.75,suite)*detail;
   shade*=1.+detail*(suite-.5)*.44;
   shade=mix(shade,vec3(.48,.45,.4),blinds*(.23+.24*id));
   float glint=pow(max(dot(refl,vec3(.69,.62,.36)),0.),88.);
   float highline=smoothstep(-.33,.04,refl.y);
   shade=mix(shade,vec3(.4,.59,.73),.24*steel*highline+.24*sky);
   shade+=glint*.45;
   float divider=smoothstep(.40,.49,f.y)*detail;
   float trim=1.-smoothstep(.01,.066,abs(fract(uv.y/(4.+floor(id*7.)))-.03));
   cladding*=1.-.22*trim*detail-.23*divider;
   if(facade.z>.5){
    vec2 tile=abs(fract(roof*(3.+floor(id*5.)))-.5);
    float hatch=1.-smoothstep(.1,.25,max(tile.x,tile.y));
    float edge=smoothstep(.451,.48,max(abs(roof.x),abs(roof.y)));
    float grit=fract(sin(dot(floor(pointStyle.xz*.72),vec2(4.8,2.89)))*68.);
    vec3 top=mix(diffuseColor.rgb,vec3(.35,.352,.35),.54);
    if(!tower&&id<.3)top=mix(top,vec3(.26,.165,.11),.4);
    diffuseColor.rgb=top*(.38+.53*fract(id*71.)+edge*.25+grit*.065*detail-hatch*.12*detail);
   }else{
    diffuseColor.rgb=mix(cladding,shade,glass*.89)*(.94-.37*clipHeight);
   }
   diffuseColor.rgb*=mix(vec3(.49,.55,.63),vec3(1.),vis);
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
  [42558, 112708, 95],
  [42785, 112735, 91],
  [42477, 112207, 25],
  [31300, 73223, 90],
  [77761, -106153, 81],
  [77265, -106579, 86],
  [95232, -37298, 67],
  [95080, -37188, 81],
  [9039, -20569, 30],
  [10340, -27978, 7],
  [15185, -14461, 70],
  [15401, -14616, 140],
  [10966, -27861, 112],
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
// Do not duplicate terminals, hangars or objects in the graded runway areas.
export function insideField(x, z, margin) {
  if (x > 10750 && x < 15700 && z < -8640 && z > -14000) return true;
  if (x > 36900 && x < 42000 && z > 25400 && z < 31600) {
    const s = (x - 39400) * 0.625 + (z - 28450) * 0.781,
      t = (x - 39400) * 0.781 - (z - 28450) * 0.625;
    if (Math.abs(s) < 2380 + margin && Math.abs(t) < 825 + margin) return true;
  }
  for (const { r, w, offset } of regional) {
    if (Math.abs(x - r.x) > 5500 || Math.abs(z - r.z) > 5500) continue;
    const [s, t] = r.local(x, z);
    if (
      s >= -420 - margin &&
      s <= r.len + 420 + margin &&
      Math.abs(t - offset) < w + 190 + margin
    )
      return true;
  }
  return false;
}
export function neighborhoods(scene) {
  addBlocks(
    scene,
    (x, z) =>
      insideField(x, z, 40) ||
      exclusions.some(([a, b, r]) => (x - a) ** 2 + (z - b) ** 2 < r * r),
  );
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
  for (const source of [packed, east, inland]) {
    const bytes = unzlibSync(
      Uint8Array.from(atob(source), (c) => c.charCodeAt(0)),
    );
    const input = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
    const legacy = source === packed;
    const stride = legacy ? 8 : 9;
    for (let off = legacy ? 0 : 1; off + 8 <= input.byteLength; off += stride) {
      const flags = bytes[off + 7],
        south = flags >> 7;
      const origin = legacy ? null : origins[bytes[off - 1]];
      const x =
        input.getInt16(off, true) + (origin ? origin[1] : 41000 * south);
      const z =
        input.getInt16(off + 2, true) +
        (origin ? origin[2] : -15000 + 45000 * south);
      const h = bytes[off + 6],
        w = bytes[off + 4],
        d = bytes[off + 5],
        angle = ((flags & 127) * Math.PI) / 180;
      if (
        !h ||
        detailedZone(x, z) ||
        insideField(x, z, Math.max(w, d) * 0.5) ||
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
        // Roof plant and service cores of different sizes, grouped to leave a
        // continuous path around each perimeter for roof access.
        const sourceColour = r() > 0.5 ? 0x685e58 : 0x879298;
        const size = 0.27 + r() * 0.48;

        details.push([
          x,
          y + h - setback * 0.55,
          z,
          w * size,
          setback * 0.9,
          d * (0.26 + r() * 0.45),
          angle,
          sourceColour,
        ]);
        const acW = Math.max(1.4, w * Math.min(0.14, size * 0.28)),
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
        if (w > 25 && d > 20 && size < 0.6) {
          for (let side of [-1, 1]) {
            const nx = side * w * 0.359;
            details.push([
              x + Math.cos(angle) * nx,
              y + h - setback * 0.79,
              z + Math.sin(angle) * nx,
              w * 0.088,
              setback * 0.42,
              d * (0.23 + r() * 0.31),
              angle,
              r() > 0.6 ? 0x8a8980 : 0x4b5358,
            ]);
          }
        }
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
    rows.sort((a, b) => b[5] - a[5]);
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
