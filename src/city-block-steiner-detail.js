import * as T from "three";
import { group, box, cyl, face, rod, rng } from "./mesh.js";

const PI = Math.PI;
const paint = 0xf1ead9,
  ink = 0x293034,
  bronze = 0x72594a;
const rand = rng(409902);
const hue = (h, s, l) => new T.Color().setHSL(h, s, l);

export function steinerDetails(root, pos) {
  // Clusters of irregular, two-sided sprays break the round canopy outline.
  // A single vertex-coloured batch covers the street trees and hedge foliage.
  const leaves = [],
    pigment = [];
  function tuft(x, y, z, rx, ry, rz, N, leaf, base) {
    const clusters = [];
    for (let i = 0; i < 32; i++) {
      const t = i * 2.399963,
        h = 1 - (2 * i + 1) / 32,
        d = Math.sqrt(1 - h * h) * (0.55 + 0.31 * rand());
      clusters.push([
        Math.cos(t) * d,
        h * 0.78,
        Math.sin(t) * d,
        0.7 + rand() * 0.58,
      ]);
    }
    for (let n = 0; n < N; n++) {
      const [cx, cy, cz, f] = clusters[n % 32];
      const t = rand() * PI * 2,
        h = rand() * 2 - 1,
        d = Math.sqrt(1 - h * h);
      const q = 0.135 + rand() * 0.221;
      const A = cx + Math.cos(t) * d * q,
        B = cy + h * q,
        C = cz + Math.sin(t) * d * q;
      const p = new T.Vector3(x + A * rx, y + B * ry, z + C * rz);
      const a = leaf * (0.57 + 0.78 * rand());
      const b = rand() * PI * 2;
      const U = new T.Vector3(
        a * Math.sin(b),
        a * (rand() - 0.51),
        a * Math.cos(b),
      );
      const V = new T.Vector3(
        -a * 0.61 * Math.cos(b),
        a * (rand() - 0.37),
        a * 0.61 * Math.sin(b),
      );
      const colour = hue(
        0.19 + rand() * 0.092,
        0.29 + rand() * 0.29,
        base * (1 + 0.324 * B) * f * (0.64 + 0.68 * rand()),
      );
      for (const [i, j] of [
        [-1, 0],
        [0, -1],
        [1, 0],
        [1, 0],
        [0, 1],
        [-1, 0],
      ]) {
        leaves.push(
          p.x + i * U.x + j * V.x,
          p.y + i * U.y + j * V.y,
          p.z + i * U.z + j * V.z,
        );
        pigment.push(colour.r, colour.g, colour.b);
      }
    }
  }
  for (let j = 0; j < 4; j++) {
    const t = 21.6 - j * 14.03,
      [x, y, z] = pos(t, -6.275, 0.37);
    const center = group(root, x, y, z);
    center.rotation.y = -PI * 0.45;
    box(center, 0x5b4b38, 0, 0.018, 0, 1.6, 0.052, 1.05);
    for (let k of [-1, 1])
      box(center, ink, 0, 0.044, k * 0.534, 1.73, 0.067, 0.074);
    cyl(center, 0x635043, 0, 1.21, 0, 0.122, 0.196, 2.52, 11);
    for (let k = 0; k < 10; k++) {
      const a = PI * 0.2 * k;
      rod(
        center,
        0x604739,
        [0.042, 1.64 + rand() * 0.42, 0.042],
        [0.95 * Math.sin(a), 2.74 + rand() * 0.56, 0.927 * Math.cos(a)],
        0.058,
        6,
      );
    }
    const r = 1.525 + j * 0.042;
    tuft(x, y + 3.06, z, r, r * 0.837, r, 2900, 0.17, 0.153);
  }
  for (let j = 0; j < 7; j++) {
    const t = 19.56 - 7.19 * j;
    for (let k = 0; k < 5; k++) {
      const [x, y, z] = pos(t + k * 0.547 - 0.53, -10.22, 0.55);
      tuft(x, y + 0.183, z, 0.491, 0.466, 0.539, 123, 0.113, 0.123);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(leaves, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(pigment, 3));
  geometry.computeVertexNormals();
  const trees = new T.Mesh(
    geometry,
    new T.MeshLambertMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      flatShading: true,
    }),
  );
  trees.castShadow = trees.receiveShadow = true;
  root.add(trees);
}

export function steinerCar(car, color) {
  const side = [
    [-2.17, 0.402],
    [-2.13, 0.755],
    [-1.942, 0.829],
    [-1.53, 0.924],
    [-0.982, 1.379],
    [-0.633, 1.456],
    [0.418, 1.445],
    [0.673, 1.36],
    [1.245, 0.981],
    [1.99, 0.795],
    [2.161, 0.69],
    [2.19, 0.389],
    [1.987, 0.24],
    [-1.863, 0.218],
  ];
  const sideAt = (k, i) => [
    side[i][0],
    side[i][1],
    k * (side[i][1] > 1.21 ? 0.726 : i > 0 && i < 11 ? 0.873 : 0.787),
  ];
  for (let i = 0; i < side.length; i++) {
    const j = (i + 1) % side.length;
    face(car, [3, 7].includes(i) ? 0x223442 : color, [
      sideAt(-1, i),
      sideAt(-1, j),
      sideAt(1, j),
      sideAt(1, i),
    ]);
  }
  for (const k of [-1, 1]) {
    face(
      car,
      color,
      side.map((_, i) => sideAt(k, i)),
    );
    for (const q of [
      [
        [-1.406, 0.948],
        [-0.957, 1.325],
        [-0.228, 1.355],
        [-0.228, 0.955],
      ],
      [
        [-0.143, 0.955],
        [-0.143, 1.36],
        [0.512, 1.338],
        [1.13, 0.955],
      ],
    ])
      face(
        car,
        0x2f4759,
        q.map(([x, y]) => [x, y, k * (0.898 - 0.32 * (y - 0.93))]),
      );
    box(car, 0x26303a, -0.17, 1.126, k * 0.877, 0.061, 0.391, 0.026);
    for (let x of [-1.025, 0.126])
      box(car, 0x9ca4aa, x, 0.842, k * 0.89, 0.147, 0.039, 0.042);
    box(car, 0x23262b, -0.01, 0.347, k * 0.865, 2.38, 0.073, 0.045);
    box(car, 0x22282e, 0.993, 0.964, k * 0.944, 0.202, 0.105, 0.22);
    for (let j of [-1, 1]) {
      cyl(
        car,
        0x1f2023,
        j * 1.38,
        0.324,
        k * 0.809,
        0.35,
        0.35,
        0.258,
        24,
      ).rotation.x = PI / 2;
      cyl(
        car,
        0xb3b8b9,
        j * 1.38,
        0.324,
        k * 0.95,
        0.21,
        0.21,
        0.034,
        18,
      ).rotation.x = PI / 2;
      for (let n = 0; n < 7; n++)
        cyl(
          car,
          0x354047,
          j * 1.38 + 0.135 * Math.sin((n * PI * 2) / 7),
          0.324 + 0.135 * Math.cos((n * PI * 2) / 7),
          k * 0.972,
          0.041,
          0.041,
          0.015,
          6,
        ).rotation.x = PI / 2;
      box(
        car,
        j === 1 ? 0xd6d9d8 : 0xa53531,
        j * 2.121,
        0.635,
        k * 0.578,
        0.091,
        0.121,
        0.381,
      );
    }
    box(car, 0x1a1c1f, k * 2.155, 0.449, 0, 0.102, 0.117, 1.347);
    box(car, 0xd4d2c8, k * 2.21, 0.502, 0, 0.02, 0.144, 0.327);
  }
}
export function joinery(g, w, peak, eave, d, trim, i) {
  // Rain leaders, ridge flashing, stack courses and spindle brackets.
  box(g, 0x554a43, 0, peak + 0.098, -d * 0.5, 0.183, 0.133, d + 1.24);
  for (let j = 0; j < 13; j++) {
    const z = -0.6 - (j * (d - 1.2)) / 12;
    box(g, 0x382f2c, 0, peak + 0.172, z, 0.19, 0.018, 0.023);
  }
  for (let k of [-1, 1]) {
    rod(
      g,
      0x72685f,
      [k * (w + 0.17), eave - 0.071, 0.494],
      [k * (w + 0.17), eave - 0.071, -d],
      0.087,
      9,
    );
    rod(
      g,
      paint,
      [k * (w - 0.245), 0.152, 0.314],
      [k * (w - 0.245), eave - 0.34, 0.314],
      0.047,
      8,
    );
    for (let q of [1, 3.58, 5.61, 7.341])
      box(g, trim, k * (w - 0.245), q, 0.315, 0.135, 0.057, 0.125);
    for (let a = 0; a < 10; a++) {
      const u = 0.1 + a * 0.079;
      const x = k * u * w,
        h = peak - 0.489 - u * (peak - eave);
      rod(g, paint, [x, h, 0.512], [x, h - 0.203, 0.512], 0.027, 6);
      box(g, trim, x, h - 0.207, 0.512, 0.079, 0.064, 0.084);
    }
  }
  for (let j = -1; j < 2; j++) {
    const x = j * 0.579;
    box(g, paint, x, eave + 0.022, 0.226, 0.192, 0.201, 0.16);
  }
  for (let k = 0; k < 8; k++)
    box(
      g,
      0x512c24,
      w * 0.61,
      peak - 1.065 + k * 0.197,
      -d * 0.58,
      0.624,
      0.018,
      0.935,
    );
  // Low garden rail, gateposts and a mailbox next to each stair.
  for (let k = 0; k < 16; k++) {
    const x = -0.682 + k * 0.246;
    rod(g, ink, [x, -0.51, 3.26], [x, 1.06, 3.26], 0.016, 5);
    box(g, 0x3b4238, x, 1.073, 3.26, 0.047, 0.068, 0.047);
  }
  for (const y of [0.574, 0.966])
    rod(g, ink, [-0.72, y, 3.26], [3.053, y, 3.26], 0.026, 6);
  for (const x of [-0.757, 3.071]) {
    box(g, paint, x, 0.601, 3.264, 0.131, 1.234, 0.131);
    box(g, trim, x, 1.243, 3.264, 0.165, 0.072, 0.17);
  }
  box(g, bronze, -0.757, 1.064, 3.319, 0.316, 0.222, 0.261);
  box(g, 0x33251c, -0.757, 1.106, 3.465, 0.243, 0.046, 0.025);
  if (i === 1 || i === 4) return;
  const sky = group(
    g,
    0.579 * w,
    peak - 0.579 * (peak - eave) + 0.091,
    -d * (0.185 + 0.086 * (i % 4)),
  );
  sky.rotation.z = -Math.PI * 0.25;
  box(sky, 0x564d43, 0, 0, 0, 0.973, 0.094, 1.381);
  box(sky, 0x557183, 0, 0.057, 0, 0.812, 0.084, 1.183);
}
export function weathering(merged) {
  const { geometry, material } = merged;
  const colors = geometry.attributes.color;
  const tags = new Map();
  for (let [kind, values] of [
    [1, [0x44454a, 0x874739]],
    [2, [0x585960]],
    [3, [0xb9b3a4, 0xc2bfb3]],
    [4, [0x365469, 0x829aa6, 0x57748a, 0x2f4759]],
    [5, [0x92aeb7, 0xe1c698, 0xaaccc1, 0xd6a16c, 0x9aadb3, 0xf0d8af, 0x9db9b0]],
    [6, [0x94563f]],
    [7, [0x798c46]],
  ])
    for (const hex of values) tags.set(hex, kind);
  const attr = new Float32Array(colors.count);
  const color = new T.Color();
  for (let i = 0; i < attr.length; i++)
    attr[i] = tags.get(color.fromBufferAttribute(colors, i).getHex()) || 0;
  geometry.setAttribute("finish", new T.BufferAttribute(attr, 1));
  material.onBeforeCompile = (shader) => {
    const vars = "varying float grade; varying vec3 street;\n";
    shader.vertexShader =
      vars +
      "attribute float finish;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
 #include <begin_vertex>
 grade=finish;
 vec3 p=position+vec3(5116.11,-65.,17343.);
 street=vec3(dot(p.xz,vec2(.156434,.987688)),p.y,dot(p.xz,vec2(-.987688,.156434)));
 `,
      );
    shader.fragmentShader =
      vars +
      `
 float jitter(vec2 q){
 vec3 a=fract(q.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
 }
 float seam(float x,float width){
 float aa=max(.001,fwidth(x)*.66);
 return (1.-smoothstep(max(0.,width-aa),width+aa,abs(fract(x+.5)-.5)))*min(1.,width/aa);
 }
 ` +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
 #include <color_fragment>
 float y=street.y-.061*street.x;
 vec2 uv=street.xz;
 float grain=(jitter(floor(uv*37.+street.y*13.))-.5)*(1.-smoothstep(.05,.19,length(fwidth(uv))));
 float fine=1.-smoothstep(.075,.43,max(fwidth(uv.x),fwidth(uv.y)));
 if(grade==1.){
 vec2 tile=uv*vec2(5.,2.54);
 tile.y+=.5*mod(floor(tile.x),2.);
 float edge=seam(tile.x,.058)+.46*seam(tile.y,.038);
 diffuseColor.rgb*=.825+.35*jitter(floor(tile))-.415*edge+.153*grain;
 }else if(grade==2.||grade==3.){
 float tracks=abs(abs(uv.y)-2.);
 float wear=seam(uv.x*.49+sin(uv.y*2.46)*.017+jitter(floor(uv*4.))*.009,.009);
 diffuseColor.rgb*=.854+.139*jitter(floor(uv*1.314))+grain*.217-.246*wear;
 if(grade==2.){
 diffuseColor.rgb*=.861-.14*exp(-tracks*tracks*3.);
 float gap=length(uv-vec2(5.37,1.42));
 diffuseColor.rgb*=1.-.68*(1.-smoothstep(.338,.386,gap));
 float dx=min(min(abs(uv.x+3.),abs(uv.x-17.)),min(abs(uv.x+24.),abs(uv.x-25.)));
 diffuseColor.rgb*=1.-.47*(1.-smoothstep(1.88,2.66,dx))*(1.-smoothstep(.86,1.26,abs(uv.y-4.17)));
 }else diffuseColor.rgb*=1.-.196*seam(uv.y/1.02,.012);
 }else if(grade==5.){
 float ridge=seam(street.y*5.27,.036);
 diffuseColor.rgb*=.892+.064*grain+.14*jitter(floor(vec2(street.y*5.27,uv.x/4.)))-.31*ridge;
 }else if(grade==6.){
 vec2 uvBrick=vec2(uv.x+uv.y,street.y)*vec2(4.1,8.7);
 uvBrick.x+=.5*mod(floor(uvBrick.y),2.);
 diffuseColor.rgb+=.074*(seam(uvBrick.x,.038)+seam(uvBrick.y,.084));
 }else if(grade==7.){
   float lawn=.84+.08*sin(uv.x*2.08+sin(uv.y*.33))+.054*sin(uv.y*1.31+uv.x*.73);
   float sod=.58*grain+.19*(jitter(floor(uv*9.))-.5);
   diffuseColor.rgb*=lawn+sod;
   diffuseColor.rgb+=vec3(.073,.033,.009)*exp(-abs(uv.y-9.2)*1.85);
 }else diffuseColor.rgb*=.983+.049*grain*fine;
 `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
 if(grade==4.){
 vec3 R=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
 float fresnel=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);
 vec3 sky=mix(vec3(.027,.048,.063),vec3(.23,.362,.518),smoothstep(-.09,.287,R.y));
 vec3 glassLight=sky*(.55+.24*fresnel);
 float tree=smoothstep(.02,.071,jitter(floor(R.xz*21.))*.081-R.y);
 float pane=jitter(floor(vec2(street.x*.71,y*.313)));
 float blinds=seam(street.y*11.,.21)*step(.65,pane)*step(street.z,-8.);
 outgoingLight=outgoingLight*(.32+pane*.41)+glassLight*(1.-.48*tree)+vec3(.095,.082,.062)*blinds;

 }
 #include <opaque_fragment>
 `,
        );
  };
}
