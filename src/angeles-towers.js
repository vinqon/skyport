import * as T from "three";
import skyline from "../data/angeles-towers.json";
import { group, box, bake, rod, cyl, sphere, face, rng } from "./mesh.js";
const pale = 0xddd9cb,
  metal = 0xa6adb0,
  glass = 0x4c677c,
  slate = 0x2a3948,
  copper = 0x62796f;
const random = rng(244);

export function specialSite(x, z) {
  if (Math.abs(x - 359586) < 54 && Math.abs(z - 388698) < 48) return true;
  if (Math.abs(x - 357708) < 94 && Math.abs(z - 386935) < 26) return true;
  if (Math.abs(x - 364916) < 134 && Math.abs(z - 393648) < 124) return true;
  if (Math.abs(x - 363500) > 1580 || Math.abs(z - 396500) > 1350) return false;
  return skyline.some(
    ([h, X, Z, w, d]) =>
      (x - X) ** 2 + (z - Z) ** 2 < Math.max(22, Math.max(w, d) * 0.52) ** 2,
  );
}

function bank(g) {
  const main = 0xbeb9aa;
  cyl(g, main, 0, 56, 0, 30, 30, 125, 32);
  cyl(g, main, 0, 173, 0, 25, 27, 117, 32);
  cyl(g, main, 0, 248, 0, 23, 24, 67, 32);
  for (let j = 0; j < 8; j++) {
    const side = group(g);
    side.rotation.y = (j * Math.PI) / 4 + 0.2;
    const h = [266, 244, 207, 150][j % 4];
    box(side, main, 0, h / 2, 22, 15, h, 11);
    box(side, pale, 0, h, 22, 15.5, 2, 11.5);
    box(side, 0x476073, 0, h - 1, 22, 14.7, 1, 10);
  }
  for (let j = 0; j < 68; j++) {
    const y = 10 + j * 4,
      r = y < 116 ? 30.3 : y < 208 ? 28.5 : y < 244 ? 27.6 : 24.2;
    cyl(g, 0x4a6274, 0, y, 0, r, r, 1.97, 36);
  }
  cyl(g, glass, 0, 283, 0, 22, 23, 16, 28);
  cyl(g, pale, 0, 297, 0, 22.2, 22.2, 15, 28);
  for (let j = 0; j < 20; j++) {
    const k = group(g);
    k.rotation.y = (j * Math.PI) / 10;
    box(k, metal, 0, 298, 22, 1.2, 23, 1.5);
  }
  cyl(g, pale, 0, 307, 0, 21, 21, 3, 32);
  cyl(g, slate, 0, 309, 0, 18, 18, 1, 32);
}
function wilshire(g) {
  box(g, 0x888c8c, 0, 10, 0, 76, 27, 60);
  const shell = group(g, 9, 0, 0);
  for (let j = 0; j < 21; j++) {
    const w = 28 - j * 0.24,
      y = 21 + j * 12.4;
    cyl(shell, 0x577589, 0, y, 0, w - 0.24, w, 12.5, 22).scale.z = 0.71;
    for (let k = -1; k <= 1; k++)
      cyl(
        shell,
        0xb7c4cd,
        0,
        y + 4.05 * k,
        0,
        w + 0.12,
        w + 0.12,
        0.35,
        22,
      ).scale.z = 0.71;
  }
  box(shell, 0x44647a, -4, 142, -8, 29, 269, 20);
  box(shell, metal, -16.5, 143, 0, 3.3, 268, 26);
  for (let j = 0; j < 24; j++) {
    const u = j / 24,
      v = (j + 1) / 24;
    const roof = (t) => [
      22 - 44 * t,
      267 + 24 * Math.sqrt(t),
      5 - 8 * Math.sin(t * Math.PI),
    ];
    const p = roof(u),
      q = roof(v);
    face(shell, 0x83b3c6, [[p[0], 263, p[2]], p, q, [q[0], 263, q[2]]]);
    rod(shell, pale, p, q, 0.48);
  }
  rod(shell, pale, [-22, 258, 5], [-22, 335, 5], 0.91);
  rod(shell, metal, [-22, 287, 5], [-8, 269, 4], 0.73);
}
function downtown(parent, height, obstacle) {
  const g = group(parent);
  const tones = [
    0x486577, 0x7792a7, 0x445865, 0x775f55, 0x6c7e90, 0x677975, 0x395376,
  ];
  for (const [h, x, z, W, D, a] of skyline) {
    const y = height(x, z),
      tower = group(g, x, y, z);
    tower.rotation.y = (-a * Math.PI) / 180;
    const w = Math.min(69, W),
      d = Math.min(64, D);
    obstacle(x, z, w, d, y + h);
    if (h === 310) {
      bank(tower);
      continue;
    }
    if (h === 335) {
      wilshire(tower);
      continue;
    }
    const tone =
      h === 263 ? 0x383834 : tones[Math.floor(random() * tones.length)];
    const setback = random() > 0.4 ? 11 : 2;
    box(tower, tone, 0, (h - setback - 7) / 2, 0, w, h - setback + 7, d);
    box(tower, metal, 0, h - setback * 0.52, 0, w * 0.72, setback, d * 0.79);
    box(tower, 0x565a5b, 0, h - 0.65, 0, w * 0.54, 1.14, d * 0.52);
    const jamb = h === 263 ? 0xa6a49f : 0x9da8ac;
    for (let k of [-1, 1]) {
      for (let m of [-1, 1])
        box(
          tower,
          jamb,
          w * 0.5 * k,
          h * 0.49,
          d * 0.5 * m,
          1.58,
          h * 0.98,
          1.58,
        );
      for (let t = 0; t < 5; t++)
        box(
          tower,
          jamb,
          k * w * 0.5,
          (h - setback) * 0.5,
          (-0.39 + t * 0.195) * d,
          0.37,
          h - setback,
          0.29,
        );
    }
  }
  const skin = bake(g, false);
  skin.material.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying vec3 block;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nblock=position;",
      );
    s.fragmentShader =
      "varying vec3 block;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `
   #include <color_fragment>
   vec3 r=inverseTransformDirection(reflect(-normalize(vViewPosition),normalize(vNormal)),viewMatrix);
   float gain=smoothstep(88.,355.,block.y);
   float depth=abs(fract(block.y/4.)-.5);
   float pane=smoothstep(.13,.22,depth);
   float random=fract(sin(dot(floor(block/vec3(3.7,4.,3.7)),vec3(.331,2.9,4.38)))*857.5);
   float sunGlint=pow(max(0.,dot(r,vec3(.68,.61,.404))),44.);
   vec3 reflectance=mix(vec3(.09,.152,.20),vec3(.36,.49,.62),.6*gain+.4*smoothstep(-.3,.3,r.y));
   if(diffuseColor.r<.36 && block.y<359.)diffuseColor.rgb=mix(diffuseColor.rgb*.68,reflectance*(.57+.47*random),pane*.8);
   diffuseColor.rgb*=.66+.36*gain;
   diffuseColor.rgb+=.49*sunGlint;
  `,
      );
  };
}
function observatory(parent, height, obstacle) {
  const x = 359586,
    z = 388698,
    y = height(x, z);
  const g = group(parent, x, y, z);
  obstacle(x, z, 90, 70, y + 37);
  box(g, pale, 0, 3, 0, 91, 19, 58);
  box(g, metal, 0, 14, 0, 87, 2, 54);
  for (let k of [-1, 1]) {
    cyl(g, pale, k * 35, 12, 14, 11.5, 12.5, 22, 22);
    cyl(g, copper, k * 35, 23, 14, 12, 12, 2, 22);
    sphere(g, copper, k * 35, 24, 14, 11.65, 10.2, 11.65);
    for (let j = 0; j < 14; j++) {
      const side = group(g, k * 35, 14, 14);
      side.rotation.y = (j * Math.PI) / 7;
      box(side, glass, 0, 1, 11.74, 1.4, 9, 0.34);
    }
    box(g, glass, 0, 8.7, k * 29.1, 52, 7, 0.42);
    for (let i = -5; i <= 5; i++)
      box(g, pale, i * 4, 9, k * 29.4, 1.57, 9, 0.68);
  }
  cyl(g, pale, 0, 18, -3, 17, 17, 12, 28);
  cyl(g, copper, 0, 24, -3, 17.8, 17.8, 2, 28);
  sphere(g, copper, 0, 24, -3, 17.3, 14.2, 17.3);
  cyl(g, 0x798a7e, 0, 38, -3, 1.95, 2.51, 1.2);
  box(g, pale, 0, 14, -27, 19, 14, 11);
  bake(g, false);
}
function hillside(parent, height, obstacle) {
  const g = group(parent);
  const strokes = {
    H: [
      [-5, 0, -5, 14],
      [5, 0, 5, 14],
      [-5, 7, 5, 7],
    ],
    O: [
      [-5, 2, -5, 12],
      [-4, 13, 4, 13],
      [5, 12, 5, 2],
      [4, 1, -4, 1],
      [-5, 12, -4, 13],
      [4, 13, 5, 12],
      [5, 2, 4, 1],
      [-4, 1, -5, 2],
    ],
    L: [
      [-4, 0, -4, 14],
      [-4, 1, 5, 1],
    ],
    Y: [
      [-5, 14, 0, 7],
      [5, 14, 0, 7],
      [0, 7, 0, 0],
    ],
    W: [
      [-6, 14, -3, 0],
      [-3, 0, 0, 10],
      [0, 10, 3, 0],
      [3, 0, 6, 14],
    ],
    D: [
      [-5, 0, -5, 14],
      [-5, 13, 2, 13],
      [2, 13, 5, 10],
      [5, 10, 5, 4],
      [5, 4, 2, 1],
      [2, 1, -5, 1],
    ],
  };
  for (const [i, ch] of [..."HOLLYWOOD"].entries()) {
    const x = 357708 + (i - 4) * 14.25,
      z = 386935 + (i - 4) * 1.9;
    const y = height(x, z);
    const s = group(g, x, y + 1, z);
    s.rotation.y = -0.134 + random() * 0.038;
    for (const [u, v, p, q] of strokes[ch]) {
      const t = box(
        s,
        0xfff8dc,
        (u + p) * 0.5,
        (v + q) * 0.5,
        0,
        Math.hypot(u - p, v - q) + 0.7,
        2.25,
        0.48,
      );
      t.rotation.z = Math.atan2(q - v, p - u);
    }
    for (let k of [-1, 1])
      rod(s, 0x434d4c, [k * 4, -2, -6], [k * 4, 12, 0], 0.19);
    obstacle(x, z, 13, 2.5, y + 15);
  }
  for (let j = 0; j < 3; j++) {
    const X = 357640 + j * 43,
      Z = 386830 - 14 * j,
      Y = height(X, Z);
    const top = Y + 41 + j * 18;
    for (let k = 0; k < 3; k++)
      rod(
        g,
        0x655954,
        [X + Math.cos(2.09 * k) * 3, Y - 5, Z + Math.sin(2.09 * k) * 3],
        [X, top, Z],
        0.23,
      );
    for (let i = Y; i < top; i += 6)
      cyl(g, 0x9e9b97, X, i, Z, 1.75, 1.75, 0.37, 6);
    obstacle(X, Z, 5, 5, top);
  }
  bake(g, false);
}
export function angelesHighlights(scene, height, obstacle) {
  downtown(scene, height, obstacle);
  observatory(scene, height, obstacle);
  hillside(scene, height, obstacle);
}

export function urbanMaterial() {
  const mat = new T.MeshLambertMaterial();
  mat.onBeforeCompile = (s) => {
    const header =
      "varying vec4 facade; varying vec3 townP; varying vec2 lid; varying float seed;\n";
    s.vertexShader =
      header +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `
  #include <begin_vertex>
  vec3 extent=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
  lid=position.xz;
  townP=(instanceMatrix*vec4(position,1.)).xyz;
  seed=fract(sin(dot(floor(instanceMatrix[3].xz),vec2(.0431,.0671)))*997.56);
  facade=vec4(abs(normal.x)>.5?position.z*extent.z:position.x*extent.x,(.5-position.y)*extent.y,normal.y,extent.y-5.);
  vec2 d=townP.xz-cameraPosition.xz;
  transformed.y-=dot(d,d)/(12742000.*extent.y);
  `,
      );
    s.fragmentShader =
      header +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `
  #include <color_fragment>
  vec2 uv=facade.xy/vec2(2.+seed*1.55,3.15+.53*seed);
  vec2 pane=abs(fract(uv)-.5);
  float detail=1.-smoothstep(.45,1.4,fwidth(uv.y));
  float high=smoothstep(24.,80.,facade.w);
  float height=1.-clamp(facade.y/max(1.,facade.w),0.,1.);
  if(facade.z<.5){
    float unit=fract(sin(dot(floor(uv),vec2(27.34,3.86)))*121.43);
    float glazing=mix(.31+.49*high,1.-smoothstep(.22+.15*high,.32+.15*high,max(pane.x,pane.y)),detail);
    vec3 wall=mix(diffuseColor.rgb,vec3(.51,.55,.59),high*.46);
    vec3 glass=mix(vec3(.055,.083,.105),vec3(.24,.31,.40),height*high);
    glass*=1.+.52*detail*(unit-.45);
    diffuseColor.rgb=mix(wall,glass,glazing*.79)*(.59+.37*height);
  }else{
    float rim=smoothstep(.41,.48,max(abs(lid.x),abs(lid.y)));
    vec2 roof=abs(fract(lid*(3.+floor(seed*6.)))-.5);
    float vent=1.-smoothstep(.075,.15,max(roof.x,roof.y));
    vec3 c=mix(diffuseColor.rgb,vec3(.45,.42,.405),.63);
    diffuseColor.rgb=c*(.58+seed*.43+rim*.19-vent*.22);
  }`,
      );
  };
  return mat;
}
