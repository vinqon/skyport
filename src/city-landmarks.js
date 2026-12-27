import { cityShadow, shadowSheet } from "./city-light.js";
import { height, obstacle } from "./world.js";
import { box, group, bake, cyl, rod, face, rng, sphere } from "./mesh.js";
const pale = 0xe0dacf,
  silver = 0xb7cad0,
  glass = 0x587f96,
  bronze = 0x867468,
  slate = 0x344d60,
  orange = 0xdd4d2c;
const random = rng(1979);
function base(root, x, z, w, d, h, angle = 0) {
  const y = Math.max(0, height(x, z));
  obstacle(x, z, w, d, h + y);
  const g = group(root, x, y, z);
  g.rotation.y = angle;
  return g;
}
function downtown(root) {
  // Rounded-rectangle silhouette, tapering from a steel plinth to a perforated crown.
  const sales = base(root, -1934, -18845, 53, 53, 326, 0.78);
  box(sales, slate, 0, 3, 0, 52, 18, 52);
  const radius = (h) => 29.4 - 7.1 * (h / 326) ** 1.67;
  for (let j = 0; j < 76; j++) {
    const y = 10 + 4.1 * j,
      b = radius(y),
      a = radius(y + 4.1);
    const skin = cyl(
      sales,
      j >= 68 ? 0x9bb5c4 : j % 9 === 0 ? 0x52788b : 0x6a96a9,
      0,
      y + 2.05,
      0,
      a,
      b,
      4.1,
      28,
    );
    skin.scale.z = 0.945;
    cyl(
      sales,
      j > 67 ? pale : silver,
      0,
      y + 3.86,
      0,
      a + 0.5,
      a + 0.5,
      0.55,
      28,
    ).scale.z = 0.945;
  }
  for (let j = 0; j < 4; j++)
    cyl(sales, silver, 0, 322 + j, 0, 21.7, 21.8, 0.5, 28).scale.z = 0.945;
  cyl(sales, slate, 0, 320, 0, 19, 19, 0.6);
  for (let a = 0; a < Math.PI * 2 - 0.01; a += Math.PI / 14) {
    const edge = (y) => [
      radius(y) * Math.cos(a),
      y,
      0.945 * radius(y) * Math.sin(a),
    ];
    for (let j = 0; j < 4; j++)
      rod(sales, 0xa6bcc6, edge(11 + j * 78), edge(89 + j * 78), 0.24, 4);
  }
  const pyramid = base(root, -2452, -19443, 53, 53, 260, 0.17);
  box(pyramid, slate, 0, 5, 0, 37, 22, 37);
  const wid = (y) => Math.max(1, (52 * (260 - y)) / 249);
  for (let i = 0; i < 47; i++) {
    const y = 12 + i * 4.2,
      w = wid(y);
    box(pyramid, pale, 0, y + 2.1, 0, w, 4.21, w);
    for (let k = 0; k < 4; k++) {
      const wall = group(pyramid);
      wall.rotation.y = k * Math.PI * 0.5;
      box(wall, 0x546776, 0, y + 2.16, w * 0.5, w - 0.83, 2.48, 0.17);
      for (let x = 1; x < w - 1; x += 3.2)
        box(wall, pale, x - w * 0.5, y + 2.13, w * 0.5, 0.67, 2.8, 0.24);
    }
  }
  for (let i = 0; i < 4; i++) {
    const side = group(pyramid);
    side.rotation.y = i * Math.PI * 0.5;
    for (let k = -2; k <= 2; k++)
      for (let j of [-1, 1])
        rod(side, pale, [k * 10, -3, 24], [k * 10 + j * 5, 12, 24], 1.25, 6);
    face(side, pale, [
      [-5.5, 208, 5.5],
      [5.5, 208, 5.5],
      [0.3, 260, 0.3],
      [-0.3, 260, 0.3],
    ]);
  }
  for (let k of [-1, 1]) {
    box(pyramid, pale, k * 10.2, 163, 0, 7.4, 82, 9.4);
    box(pyramid, 0x8b948e, k * 13.6, 180, 0, 0.8, 46, 3);
  }
  // Exposed diagonal braces and offset taper on 181 Fremont.
  const frem = base(root, -1796, -18844, 37, 36, 244, 0.77);
  for (let j = 0; j < 4; j++) {
    const side = group(frem);
    side.rotation.y = (j * Math.PI) / 2;
    for (let i = 0; i < 4; i++) {
      const y = i * 55,
        w = 19 - i * 1.6,
        u = w - 1.6;
      face(side, i % 2 === 0 ? glass : 0x405d70, [
        [-w, y, w],
        [w, y, w],
        [u, y + 55, u],
        [-u, y + 55, u],
      ]);
      for (let k of [-1, 1]) {
        rod(side, silver, [k * w, y, w], [k * u, y + 55, u], 0.68);
        rod(side, pale, [k * w, y, w], [-k * u, y + 55, u], 0.71);
        rod(side, slate, [k * w, y, w], [k * u, y + 55, u - 1], 0.42);
      }
      for (let t = 0; t < 15; t++) {
        const r = w - (1.6 * t) / 15;
        box(side, 0x7190a2, 0, y + (55 * t) / 15, r, 2 * r, 0.32, 0.29);
      }
    }
  }
  box(frem, slate, 0, 218, 0, 25, 4, 25);
  rod(frem, silver, [11, 216, 11], [11, 244, 11], 0.39);
  const mill = base(root, -1870, -18915, 40, 41, 197, 0.78);
  box(mill, 0x6094a5, 0, 94, 0, 36, 200, 37);
  for (let h = 8; h <= 197; h += 3.6)
    box(mill, 0x97b5c0, 0, h, 0, 36.5, 0.41, 37.5);
  box(mill, glass, -9, 190, -10, 17, 14, 17);
  const bank = base(root, -2534, -19105, 79, 49, 226, 0.17);
  box(bank, 0x5c514d, 0, 107, 0, 77, 231, 42);
  for (let k of [-1, 1]) {
    for (let i = -36; i < 37; i += 3.5)
      box(bank, bronze, i, 111, k * 21, 1.25, 224, 2.2);
    for (let i = -19; i < 20; i += 3.5)
      box(bank, bronze, k * 38.4, 111, i, 2.1, 224, 1.23);
    for (let i = -36; i <= 36; i += 12)
      box(bank, bronze, i, 223, k * 19, 10, 6, 5);
  }
  box(bank, 0x594943, 0, 223, 0, 50, 5, 25);
  // Rooftop garden and perforated passenger hall at the transit centre.
  const park = base(root, -1930, -18772, 280, 280, 31, 0.78);
  box(park, 0x819b9c, 0, 11, 0, 405, 33, 49);
  box(park, pale, 0, 27, 0, 417, 3, 52);
  box(park, 0x578155, 0, 28.8, 0, 407, 0.85, 46);
  for (let k of [-1, 1]) {
    box(park, 0xd5c8ab, 0, 29.4, k * 7, 399, 0.31, 3.5);
    for (let i = -194; i < 192; i += 6) {
      rod(park, silver, [i - 2, 4, k * 24], [i + 2, 27, k * 26], 0.56, 4);
      cyl(
        park,
        random() < 0.5 ? 0x336844 : 0x61905a,
        i,
        32,
        k * (13 + random() * 6),
        2,
        3.4,
        4 + 4 * random(),
        7,
      );
    }
  }
}
// Ballpark at China Basin. The footprint and orientation are taken from
// the OSM pitch, with a stepped horseshoe grandstand open to the bay.
function ballpark(root) {
  const park = base(root, -1264, -17588, 174, 185, 36);
  cyl(park, 0x8f5644, 0, -1.6, 0, 87, 88, 8, 32);
  cyl(park, 0x598447, 0, 2.5, 0, 75, 75, 0.5, 40);
  const field = group(park, -40, 2.84, 4);
  for (const k of [-1, 1])
    rod(field, pale, [0, 0, 0], [74, 0, k * 66], 0.44, 4);
  const diamond = group(field, 21, 0, 0);
  diamond.rotation.y = Math.PI / 4;
  box(diamond, 0xc09060, 0, 0.06, 0, 32, 0.13, 32);
  box(diamond, 0x638653, 0, 0.2, 0, 25, 0.16, 25);
  cyl(diamond, 0xca976c, 0, 0.32, 0, 4, 4, 0.22, 12);
  for (let i = 0; i < 36; i++) {
    const a = (i * Math.PI) / 18,
      side = group(park);
    side.rotation.y = a;
    const levels = Math.cos(a) > 0.25 ? 1 : 3;
    const count = levels * 4;
    for (let n = 0; n < count; n++) {
      box(
        side,
        n % 4 === 3 ? 0xc8b8a5 : 0x365f5e,
        62 + n * 2.1,
        3.9 + n * 2.18,
        0,
        2.4,
        2.6,
        11.25 + n * 0.4,
      );
    }
    const top = count * 2.18;
    box(
      side,
      0x9b5b47,
      63 + count * 2.1,
      top * 0.5,
      0,
      3.8,
      top + 6,
      12.5 + count * 0.35,
    );
    if (levels === 3) box(side, pale, 81, top + 4, 0, 15, 1.2, 15);
    if (i % 6 === 1) {
      rod(side, slate, [84, 0, 0], [84, 45, 0], 0.83);
      box(side, pale, 84, 45, 0, 1.3, 5, 13);
    }
  }
  box(park, slate, 47, 22, -55, 3, 18, 37).rotation.y = 0.84;
}
function waterfront(root) {
  const coit = base(root, -2721, -20244, 23, 23, 64);
  cyl(coit, pale, 0, 25, 0, 8.4, 10.2, 59);
  for (let j = 0; j < 12; j++) {
    const p = group(coit);
    p.rotation.y = (j * Math.PI) / 6;
    box(p, 0xd1c5af, 0, 28, 8.93, 1.94, 53, 1.84);
    box(p, pale, 0, 57.8, 8.65, 1.7, 7.4, 2.14);
  }
  cyl(coit, pale, 0, 54.2, 0, 10, 10, 1.7);
  cyl(coit, pale, 0, 62.1, 0, 10, 10, 2.8);
  const ferry = base(root, -1626, -19485, 137, 171, 75, -0.885);
  box(ferry, pale, 0, 5, 0, 209, 18, 45);
  box(ferry, 0x807872, 0, 15, 0, 211, 2.1, 46);
  for (let i = -100; i <= 100; i += 6)
    for (let k of [-1, 1]) {
      box(ferry, slate, i, 8, k * 22.6, 3.5, 8, 0.4);
      box(ferry, pale, i + 2.6, 6, k * 22.6, 1.1, 15, 2);
    }
  box(ferry, 0xd5cbbf, 0, 31, 15, 13, 42, 12);
  for (let j = 0; j < 4; j++) {
    const clock = group(ferry, 0, 0, 15);
    clock.rotation.y = (j * Math.PI) / 2;
    cyl(clock, 0x393b39, 0, 45, 6.7, 3.66, 3.66, 0.56).rotation.x = Math.PI / 2;
    cyl(clock, pale, 0, 45, 7, 3.29, 3.29, 0.35).rotation.x = Math.PI / 2;
    rod(clock, slate, [0, 45, 7.4], [1.5, 46, 7.4], 0.21);
    rod(clock, slate, [0, 45, 7.4], [-1, 42.5, 7.4], 0.21);
    box(clock, pale, 4.5, 55, 4.5, 2, 9, 2);
  }
  cyl(ferry, 0x677869, 0, 65, 15, 0.36, 10, 15, 4).rotation.y = 0.785;
  rod(ferry, silver, [0, 72, 15], [0, 78, 15], 0.32);
  const chase = base(root, -1096, -16416, 156, 148, 38);
  cyl(chase, glass, 0, 11, 0, 80, 76, 31, 42).scale.z = 0.94;
  for (let j = 0; j < 5; j++)
    cyl(chase, silver, 0, 23 + j * 3, 0, 79 - j, 81 - j, 2.4, 42).scale.z =
      0.94;
  cyl(chase, pale, 0, 35, 0, 74, 76, 3, 42).scale.z = 0.94;
  cyl(chase, 0xbdb9af, 0, 37, 0, 60, 60, 1, 42).scale.z = 0.94;
  const palace = base(root, -6476, -20304, 55, 55, 48);
  for (let i = 0; i < 12; i++) {
    const arch = group(palace);
    arch.rotation.y = (i * Math.PI) / 6;
    cyl(arch, 0xdab47e, 0, 13, 20, 1.95, 2.27, 30, 9);
  }
  cyl(palace, 0xd4ac80, 0, 29, 0, 23, 23, 5, 18);
  sphere(palace, 0x92816d, 0, 31.2, 0, 21, 16.7, 21);
  const alcatraz = base(root, -4174, -22894, 11, 11, 26);
  cyl(alcatraz, pale, 0, 10, 0, 2.3, 3.5, 24);
  cyl(alcatraz, slate, 0, 22, 0, 3.5, 3.5, 1.8);
  cyl(alcatraz, pale, 0, 24, 0, 2.2, 2.2, 3);
  cyl(alcatraz, slate, 0, 26, 0, 0.15, 3, 2);
  for (const [x, z, len, width, angle] of [
    [-1470, -19650, 117, 32, -0.88],
    [-1510, -19788, 175, 35, -0.88],
    [-1730, -20080, 163, 40, -0.81],
    [-2130, -20580, 168, 47, -0.94],
    [-2290, -20720, 216, 63, -1.13],
    [-3090, -21064, 257, 104, -1.3],
  ]) {
    const dock = base(root, x, z, len, width, 6, angle);
    box(dock, 0x95877a, 0, 1, 0, len, 4, width);
    for (let i = -len / 2 + 14; i < len / 2 - 9; i += 22)
      for (let k of [-1, 1])
        box(dock, pale, i, 4.3, k * (width * 0.5 + 4), 11, 2.3, 4);
  }
}
function sutro(root) {
  const g = base(root, -6890, -15070, 45, 45, 298);
  const pt = (i, y) => {
    const r = 9 + Math.abs(y - 139) * 0.13;
    return [
      Math.cos((i * Math.PI * 2) / 3) * r,
      y,
      Math.sin((i * Math.PI * 2) / 3) * r,
    ];
  };
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 12; j++) {
      const h = 18 * j,
        c = Math.floor(j / 2) % 2 === 1 ? orange : pale;
      rod(g, c, pt(i, h), pt(i, h + 18), 1.7);
      rod(g, c, pt(i, h), pt(i + 1, h), 0.9);
      rod(g, c, pt(i, h), pt(i + 1, h + 18), 0.6);
      rod(g, c, pt(i + 1, h), pt(i, h + 18), 0.6);
    }
    const [x, y, z] = pt(i, 216);
    rod(g, orange, [x, y, z], pt(i + 1, y), 1.8);
    for (let j = 0; j < 8; j++)
      cyl(
        g,
        j % 2 ? pale : orange,
        x,
        221 + j * 10,
        z,
        1.6 - 0.12 * j,
        1.7 - 0.12 * j,
        10,
        7,
      );
  }
}
export function landmarks(scene) {
  const core = group(scene);
  downtown(core);
  waterfront(core);
  ballpark(core);
  sutro(core);
  const mass = bake(core, false);
  mass.material.onBeforeCompile = (shader) => {
    shader.uniforms.shadeAtlas = { value: shadowSheet() };
    shader.vertexShader =
      "varying vec3 cityP;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n cityP=position;",
      );
    shader.fragmentShader =
      cityShadow +
      "varying vec3 cityP;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
     #include <color_fragment>
     vec3 N=normalize(vNormal);
     vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),N),viewMatrix);
     vec3 base=diffuseColor.rgb;
     float frame=visibility(cityP);
     if(base.r<base.b*.72&&base.b>.09){
       vec3 skyTint=mix(vec3(.052,.094,.14),vec3(.32,.48,.64),smoothstep(-.48,.3,ray.y));
       float angle=atan(ray.x,ray.z);
       float irregular=fract(sin(dot(floor(cityP/vec3(3.,4.1,3.)),vec3(.917,.328,.806)))*721.1);
       float towers=.4+.2*sin(angle*21.)+.13*sin(angle*46.+.8);
       skyTint*=mix(1.,.56,smoothstep(.53,.57,towers-ray.y));
       diffuseColor.rgb=mix(base,skyTint,.68)*(.74+.27*irregular);
       diffuseColor.rgb+=vec3(.51,.42,.33)*pow(max(0.,dot(ray,vec3(.65,.64,.41))),180.);
     }
     diffuseColor.rgb*=mix(vec3(.51,.63,.71),vec3(1.),frame);
   `,
      );
  };
}
