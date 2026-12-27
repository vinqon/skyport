import { marina } from "./marina.js";
import { height, obstacle } from "./world.js";
import { box, group, rod, cyl, sphere, face, rng, bake } from "./mesh.js";
const limestone = 0xe5dbc4,
  blue = 0x486379,
  gold = 0xb99030,
  stone = 0xb2a99b,
  iron = 0x505764,
  green = 0x748077;
const random = rng(844);
function site(scene, x, z, w, d, h, a = 0) {
  const y = height(x, z);
  obstacle(x, z, w, d, y + h);
  const g = group(scene, x, y, z);
  g.rotation.y = a;
  return g;
}

function statehouse(scene) {
  const g = site(scene, 77761, -106153, 112, 145, 76, -0.362);
  for (let k of [-1, 1]) {
    box(g, limestone, 0, 10, k * 43, 49, 27, 50);
    box(g, stone, 0, 23, k * 43, 52, 2, 52);
    box(g, green, 0, 25, k * 43, 44, 3, 48);
    for (let i = 0; i < 9; i++)
      for (let j = 0; j < 3; j++) {
        box(g, blue, -24.6, 6 + 6.1 * j, k * (23 + i * 5), 0.26, 3.4, 2);
        box(g, limestone, -25.3, 12, k * (25 + i * 5), 1.8, 22, 1.67);
      }
  }
  box(g, stone, -4, 10, 0, 62, 30, 41);
  box(g, limestone, -4, 24, 0, 65, 3.5, 43);
  for (let j = 0; j < 8; j++)
    cyl(g, limestone, -41, 13, 5 * j - 17.5, 1.32, 1.53, 21, 8);
  box(g, limestone, -40, 23, 0, 10, 3, 42);
  for (let j = 0; j < 5; j++)
    box(g, stone, -45 + j * 0.8, j * 0.48, 0, 9, 0.85, 42);
  for (let x of [-45.1, -36])
    face(g, limestone, [
      [x, 24, -21],
      [x, 32, 0],
      [x, 24, 21],
    ]);
  cyl(g, limestone, 0, 33, 0, 14, 14.5, 15, 32);
  for (let i = 0; i < 24; i++) {
    const side = group(g);
    side.rotation.y = (i * Math.PI) / 12;
    box(side, blue, 0, 33, 14, 2.33, 9, 0.4);
    cyl(side, limestone, 1.6, 33, 14.4, 0.8, 0.9, 14, 7);
  }
  cyl(g, limestone, 0, 41, 0, 16, 16, 2, 32);
  cyl(g, stone, 0, 44, 0, 13, 14, 6, 32);
  sphere(g, limestone, 0, 45, 0, 13.7, 17, 13.7);
  cyl(g, stone, 0, 64, 0, 3.5, 4, 8, 12);
  cyl(g, gold, 0, 70, 0, 0.22, 4, 6, 12);
  sphere(g, gold, 0, 74, 0, 1.35);
}
function goldBridge(scene) {
  const g = group(scene, 76460, 0, -106632);
  g.rotation.y = -0.366;
  box(g, iron, 0, 15, 0, 267, 3.3, 21);
  for (let x = -128; x <= 128; x += 15)
    obstacle(76460 + 0.934 * x, -106632 + 0.358 * x, 22, 22, 18, undefined, 12);
  for (let k of [-1, 1]) {
    box(g, gold, 0, 19, k * 10, 266, 1.7, 1.4);
    for (let x = -126; x <= 125; x += 9.1) {
      rod(g, gold, [x, 15, k * 10], [x + 4.55, 19, k * 10], 0.4, 4);
      rod(g, gold, [x + 4.55, 19, k * 10], [x + 9.1, 15, k * 10], 0.4, 4);
    }
    box(g, stone, k * 32, 8, 0, 15, 14, 25);
    for (let j of [-1, 1]) {
      box(g, gold, k * 32, 38, j * 10.5, 7, 51, 5.5);
      for (let t of [-1, 1])
        box(g, 0xe3b644, k * 32 + 3 * t, 39, j * 13.1, 1.4, 52, 1.4);
      box(g, 0xbc751c, k * 32, 40, j * 13.24, 3, 41, 0.31);
      cyl(g, gold, k * 32, 66, j * 10.5, 0.24, 5.1, 6.7, 4).rotation.y = 0.785;
    }
    box(g, gold, k * 32, 58, 0, 8, 8, 21);
    obstacle(76460 + 30 * k, -106632 + 11 * k, 22, 27, 69);
    for (let i = -5; i <= 5; i++)
      box(g, iron, 32 * k, 57, i * 1.75, 8.34, 3.3, 0.87);
  }
}
function venue(scene, x, z, w, d, a) {
  const g = site(scene, x, z, w, d, 38, a);
  box(g, 0x504a4a, 0, 9, 0, w * 0.87, 23, d * 0.82);
  for (let k of [-1, 1]) {
    box(g, blue, 0, 21, k * d * 0.42, w * 0.85, 18, 2.1);
    for (let j = -35; j < 36; j += 5) {
      box(g, stone, (j * w) / 85, 20, k * d * 0.44, 2.2, 18, 3.1);
    }
  }
  const roof = cyl(g, 0xb1b2b0, 0, 32, 0, w * 0.51, w * 0.54, 8, 8);
  roof.scale.z = d / w;
  roof.rotation.y = 0.3927;
  box(g, 0x7f8483, 0, 37, 0, w * 0.63, 2, d * 0.64);
  for (let j = -4; j <= 4; j++)
    box(g, 0x465569, j * w * 0.063, 38.1, 0, w * 0.04, 0.5, d * 0.47);
}
function ballpark(scene) {
  const g = site(scene, 95080, -37188, 172, 158, 27, -0.42);
  cyl(g, 0x597442, 0, 0.53, 0, 84, 85, 2.5, 36);
  const diamond = group(g, 0, 2.34, 18);
  diamond.rotation.y = 0.785;
  box(diamond, 0xb38059, 0, 0, 0, 39, 0.5, 39);
  box(diamond, 0x528154, 0, 0.36, 0, 24, 0.52, 24);
  for (let j = -13; j <= 13; j++) {
    const seg = group(g);
    seg.rotation.y = j * 0.145;
    for (let k = 0; k < 5; k++)
      box(
        seg,
        k === 4 ? stone : blue,
        0,
        3 + k * 2.9,
        63 + k * 4,
        12.1,
        3.7,
        4.4,
      );
    box(seg, 0x9c5641, 0, 7, 81, 12, 16, 4.3);
    if (j % 4 === 0) {
      rod(seg, stone, [0, 15, 81], [0, 30, 81], 0.4);
      box(seg, limestone, 0, 30, 81, 13, 3, 1);
    }
  }
  box(g, iron, 0, 16, -76, 48, 15, 2.1);
}
function pier(scene, x, z, len, heading) {
  const g = group(scene, x, 0, z);
  g.rotation.y = heading;
  box(g, 0x887a65, 0, 6, 0, 18, 2, len);
  for (let s = -len / 2; s < len / 2; s += 15) {
    for (const k of [-1, 1]) cyl(g, 0x654e3a, k * 7, 2.5, s, 0.56, 0.7, 6, 6);
    const h = random() > 0.53 ? 6 + random() * 3 : 0;
    if (h > 0) {
      box(g, 0xcebfa5, 4, 7 + h * 0.5, s, 9, h, 13);
      box(g, random() > 0.5 ? 0x8e6044 : 0x748783, 4, 7 + h, s, 10, 0.7, 14);
    }
    obstacle(
      x + Math.sin(heading) * s,
      z + Math.cos(heading) * s,
      18,
      18,
      7 + h,
    );
  }
}
export function inland(scene) {
  marina(scene);
  const capital = group(scene);
  statehouse(capital);
  goldBridge(capital);
  venue(capital, 77265, -106579, 173, 161, -0.365);
  bake(capital, false);
  const stockton = group(scene);
  ballpark(stockton);
  venue(stockton, 95232, -37298, 145, 108, -0.19);
  bake(stockton, false);
  const santaCruz = group(scene);
  pier(santaCruz, 31279, 73216, 727, 0.822);
  bake(santaCruz, false);
}
