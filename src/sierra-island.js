import { grove } from "./sierra-grove.js";
import * as T from "three";
import { mesh, box, group, bake, face, rng, cyl, slab } from "./mesh.js";
import survey from "../data/sierra-landmarks.json";

export function emeraldBay(scene, height, obstacle) {
  const needles = grove(scene);
  const shore = survey["Fannette Island"].slice(0, -1);
  const core = group(scene),
    rand = rng(1931);
  const x = 200718,
    z = -148092,
    top = 1938;
  const rocks = [0x656055, 0x716c60, 0x807667, 0x7c796a, 0x666157];
  const crag = new T.IcosahedronGeometry(1, 1);
  // Weathered granite surfaces with fractured planes.
  const vertex = crag.attributes.position;
  for (let i = 0; i < vertex.count; i++) {
    const a = vertex.getX(i),
      b = vertex.getY(i),
      c = vertex.getZ(i);
    const t =
      1 +
      0.15 * Math.sin(5 * a + 6 * b + 2 * c) +
      0.088 * Math.cos(4 * b - 3 * c);
    vertex.setXYZ(
      i,
      a * t,
      Math.max(-0.62, Math.min(0.68, b * t)) + 0.16 * a,
      c * t,
    );
  }
  crag.computeVertexNormals();
  const rock = () => rocks[Math.floor(rand() * rocks.length)];
  function pine(X, Y, Z, h) {
    const t = group(core, X, Y - 1, Z);
    cyl(t, 0x50392b, 0, h * 0.34, 0, 0.115, h * 0.022, h * 0.71, 5);
    needles.pine(X, Y - 1, Z, h);
    obstacle(X, Z, 3, 3, Y + h);
  }
  let row;
  for (let level = 0; level <= 6; level++) {
    const t = level / 6;
    const h = 1893 + 44.74 * Math.pow(t, 1.14),
      radius = 1.111 - 0.985 * t;
    const next = shore.map(([u, v]) => {
      const scale = radius * (1 + rand() * 0.085);
      return [
        x + scale * (u - x),
        h + rand() * (level === 6 ? 0.28 : 2.1),
        z + scale * (v - z),
      ];
    });
    if (row)
      for (let i = 0; i < row.length; i++) {
        const j = (i + 1) % row.length;
        face(core, rock(), [row[i], row[j], next[j]]);
        face(core, rock(), [row[i], next[j], next[i]]);
        if (level >= 2 && level <= 5 && rand() < 0.24)
          pine(...next[i], 5 + rand() * 14);
        if (level < 6 && rand() < 0.95) {
          const a = next[i];
          const b = mesh(core, crag, rock(), a[0], a[1] - 0.95, a[2]);
          b.scale.set(2 + rand() * 4, 1 + rand() * 2.35, 1.9 + rand() * 4);
          needles.shadow(a[0] - 0.9, a[2] - 0.7, 5, 105);
          b.rotation.set(rand() * 0.58, rand() * 3, rand() * 0.58);
        }
      }
    row = next;
  }
  pine(200745, 1919, -148075, 12);
  pine(200739, 1925, -148085, 8);
  pine(200728, 1929, -148096, 13);
  pine(200726, 1927, -148106, 11);
  slab(
    core,
    0x756f61,
    row.map((p) => [p[0], p[2]]),
    top - 2.7,
    2.9,
  );
  cyl(core, 0x7d796c, x, top - 0.45, z, 5, 7.7, 1.34, 11);
  obstacle(200706, -148066, 144, 128, 1916, shore);
  obstacle(x, z, 56, 53, 1939);
  const walls = survey["Fannette Island Tea House"];
  for (let i = 1; i < walls.length; i++) {
    const [X, Z] = walls[i - 1],
      [U, V] = walls[i];
    const L = Math.hypot(X - U, Z - V);
    const wall = group(core, (X + U) / 2, top + 0.15, (Z + V) / 2);
    wall.rotation.y = -Math.atan2(V - Z, U - X);
    for (let j = 0; j < 7; j++)
      for (let k = 0; k < Math.ceil(L / 0.59); k++) {
        const X = (k + 0.5) * 0.59 - L * 0.5;
        if ((i === 1 || j >= 2) && j <= 5 && Math.abs(X) < 0.69) continue;
        if (j === 6 && rand() < 0.33) continue;
        box(
          wall,
          rand() > 0.46 ? 0x655a4a : 0x483f35,
          X,
          j * 0.43 + 0.204,
          0,
          0.58,
          0.412,
          0.54,
        );
      }
  }
  obstacle(x, z, 8, 8, 1941);
  const lodge = survey["Vikingsholm Castle;Vikingsholm"];
  const y = height(200152, -147881);
  slab(core, 0xbba791, lodge.slice(0, -1), y - 5, 13);
  slab(core, 0x564939, lodge.slice(0, -1), y + 8, 1);
  obstacle(200154, -147880, 44, 35, y + 9);
  // Scree and shoreline rubble follow the map footprint rather than
  // extending the trees to an artificial flat rim at the waterline.
  for (let i = 0; i < shore.length; i++) {
    const [a, b] = shore[i],
      [c, d] = shore[(i + 1) % shore.length];
    for (let k = 0; k < 12; k++) {
      const s = k / 12,
        t = 1.033 + rand() * 0.102;
      const X = x + (a + s * (c - a) - x) * t,
        Z = z + (b + s * (d - b) - z) * t;
      const size = 0.38 + rand() ** 2 * 2.42;
      const block = mesh(core, crag, rock(), X, 1896.96 + rand() * 0.56, Z);
      block.scale.set(size * (0.7 + rand()), size * 0.69, size);
      block.rotation.set(rand() * 0.62, rand() * 6, rand() * 0.8);
    }
  }
  const canopy = needles.finish();
  const island = bake(core, false);
  island.material.onBeforeCompile = (s) => {
    s.uniforms.groveShade = { value: canopy };
    s.vertexShader =
      "varying vec3 rockP;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nrockP=position-vec3(200718.,1897.,-148092.);",
      );
    s.fragmentShader =
      `
      varying vec3 rockP;
      uniform sampler2D groveShade;
      float stoneHash(vec3 v){
        vec3 d=fract(v*.1031);
        d+=dot(d,d.zyx+31.71);
        return fract((d.x+d.z)*d.y);
      }
      float stratum(vec3 v){
        vec3 i=floor(v),t=fract(v);
        t=t*t*(3.-2.*t);
        return mix(
         mix(mix(stoneHash(i),stoneHash(i+vec3(1,0,0)),t.x),
             mix(stoneHash(i+vec3(0,1,0)),stoneHash(i+vec3(1,1,0)),t.x),t.y),
         mix(mix(stoneHash(i+vec3(0,0,1)),stoneHash(i+vec3(1,0,1)),t.x),
             mix(stoneHash(i+vec3(0,1,1)),stoneHash(i+vec3(1,1,1)),t.x),t.y),t.z);
      }
      ` +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `
    #include <color_fragment>
    vec3 point=rockP;
    point.y-=rockP.x*.3+rockP.z*.21;
    float spots=stratum(point*.43)*.55+stratum(point*.13)*.31+stratum(point*1.52)*.14;
    float grain=stoneHash(floor(point*7.2));
    float strata=abs(sin(2.8*point.y+spots*5.));
    float seam=.34*smoothstep(.83,1.,strata)*(1.-smoothstep(.22,.62,spots));
    vec3 base=mix(vec3(.113,.098,.07),vec3(.397,.391,.327),smoothstep(.28,.75,spots));
    if(rockP.y<40.&&diffuseColor.r>diffuseColor.g*.86){
     diffuseColor.rgb=mix(diffuseColor.rgb,base,.53)*(.72+.33*grain-seam);
     diffuseColor.rgb*=mix(vec3(.34,.33,.29),vec3(1.),smoothstep(-.3,1.8,rockP.y+spots*.54));
     float fleck=smoothstep(.43,.66,spots)*smoothstep(.3,.95,grain);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.14,.163,.074),fleck*.43);
    }
    vec2 st=(rockP.xz+vec2(108.,68.))*1.3/256.;
    if(abs(rockP.x)<113.)diffuseColor.rgb*=1.-texture2D(groveShade,st).r*.79;

   `,
      );
  };
}
