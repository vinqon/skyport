import { lagoon } from "./lagoon.js";
import { finish, foliage, vehicle } from "./heritage-finish.js";
// Original meshes. Footprints and orientation use the local OpenStreetMap
// dataset. Reference photographs inform architectural features only.
import * as T from "three";
import {
  box,
  slab,
  rod,
  face,
  group,
  cyl,
  sphere,
  bake,
  mesh,
  texture,
  sign,
  rng,
} from "./mesh.js";
import { height, obstacle } from "./world.js";
const tau = 2 * Math.PI,
  stone = 0xc3bfb1,
  ash = 0x97968c,
  cornice = 0xe2dcd0,
  slate = 0x424a4a,
  glazing = 0x283b40;
function place(scene, x, z, w, d, h, angle, y = Math.max(1, height(x, z))) {
  const g = group(scene, x, y, z);
  g.rotation.y = angle;
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const footprint = [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ].map(([u, v]) => [
    x + (u * c * w + v * s * d) * 0.5,
    z + (v * c * d - u * s * w) * 0.5,
  ]);
  obstacle(
    x,
    z,
    Math.abs(c * w) + Math.abs(s * d),
    Math.abs(c * d) + Math.abs(s * w),
    y + h,
    footprint,
  );
  return g;
}
function arch(g, x, y, z, r, thick, depth, color, fill = false, n = 12) {
  const point = (i, R, Z) => [
    x + R * Math.cos((i * Math.PI) / n),
    y + R * Math.sin((i * Math.PI) / n),
    z + Z,
  ];
  for (let j = 0; j < n; j++) {
    const a = point(j, r, 0),
      b = point(j + 1, r, 0);
    face(g, color, [a, b, point(j + 1, r + thick, 0), point(j, r + thick, 0)]);
    face(g, ash, [a, point(j, r, -depth), point(j + 1, r, -depth), b]);
    if (fill)
      face(g, glazing, [
        [x, y, z - depth],
        point(j, r, -depth),
        point(j + 1, r, -depth),
      ]);
  }
}
function makeClock() {
  return texture(512, 512, (c) => {
    c.translate(256, 256);
    function disk(r, ink) {
      c.fillStyle = ink;
      c.beginPath();
      c.arc(0, 0, r, 0, tau);
      c.fill();
    }
    disk(255, "#37322b");
    disk(244, "#bcad89");
    disk(237, "#f2e6c9");
    disk(165, "#584e3c");
    disk(159, "#bac4b1");
    c.font = "bold 47px Georgia";
    c.textAlign = "center";
    for (let j = 0; j < 60; j++) {
      c.fillStyle = "#292c27";
      c.fillRect(-1, -235, 3, j % 5 === 0 ? 18 : 9);
      if (j % 5 === 0)
        c.fillText(
          [
            "XII",
            "I",
            "II",
            "III",
            "IV",
            "V",
            "VI",
            "VII",
            "VIII",
            "IX",
            "X",
            "XI",
          ][j / 5],
          0,
          -177,
        );
      c.rotate(tau / 60);
    }
    for (const [a, l] of [
      [-1.26, 123],
      [0.92, 184],
    ]) {
      c.save();
      c.rotate(a);
      c.fillRect(-6, -l, 12, l + 36);
      c.translate(0, -l * 0.75);
      disk(13, "#2f302a");
      c.restore();
    }
    disk(14, "#3f4039");
  });
}
function palm(g, x, z, size, random) {
  const t = group(g, x, 0, z);
  cyl(t, 0x80654d, 0, size * 0.5, 0, 0.24, 0.39, size, 9);
  const detail = rng(Math.round(Math.abs(x * 791 + z * 2783)));
  for (let ring = 0; ring < 12; ring++) {
    cyl(
      t,
      ring % 2 ? 0x6e5037 : 0x846441,
      0,
      size - 0.12 - ring * 0.123,
      0,
      0.33 + ring * 0.012,
      0.38 + ring * 0.008,
      0.135,
      8,
    );
  }
  for (let j = 0; j < 16; j++) {
    const p = group(t, 0, size - 0.48 + j * 0.048, 0);
    p.rotation.y = j * 2.4;
    const L = 2.7 + random() * 2.4,
      h = 0.9 + random() * 2.3;
    const points = [],
      index = [];
    function strip(a, b, c, d) {
      const k = points.length / 3;
      points.push(...a, ...b, ...c, ...d);
      index.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    const stem = (u, w = 0, fall = 0) => [
      u * L,
      Math.sin(u * 2.32) * h - u * u * (2.8 - j * 0.19) - fall,
      w,
    ];
    for (let i = 0; i < 27; i++) {
      const u = i / 27,
        v = (i + 1) / 27;
      strip(stem(u, -0.036), stem(u, 0.036), stem(v, 0.03), stem(v, -0.03));
      for (const sign of [-1, 1]) {
        const len = (0.35 + 0.35 * detail()) * Math.sin(Math.PI * u) ** 0.58;
        const out = u + 0.11 * (1 - u) + 0.06,
          drop = len * (0.17 + detail() * 0.5);
        strip(
          stem(u),
          stem(u + 0.033),
          stem(out + 0.018, sign * len * 0.94, drop),
          stem(out, sign * len, drop + 0.03),
        );
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    mesh(p, geo, j < 4 ? 0x665c39 : j % 2 ? 0x4c6026 : 0x859542);
  }
}
export function ferryBuilding(scene) {
  const random = rng(558731934);
  const g = place(scene, -1627, -19484, 202, 46, 18, -0.939, 2.9);
  const c = Math.cos(g.rotation.y),
    s = Math.sin(g.rotation.y);
  obstacle(-1627 + s * 15, -19484 + c * 15, 17, 17, 78);
  box(g, 0x807564, 0, -1.5, 5, 216, 3, 115);
  box(g, 0x847a69, 0, -0.183, 41, 214, 0.43, 37);
  box(g, 0x545b60, 0, 0.201, 50, 213, 0.15, 16);
  for (let j = -100; j < 105; j += 7)
    box(g, 0xe8ddbc, j, 0.291, 50, 3, 0.028, 0.132);
  for (let j = -7; j <= 7; j++)
    box(g, 0xb3afa5, j * 0.94, 0.31, 50, 0.53, 0.03, 16);
  box(g, stone, 0, 7.4, 0, 201, 14.8, 43);
  box(g, 0x67665e, 0, 14.75, 0, 203, 0.8, 45.6);
  // Two levels of recessed openings and a long raised glazed nave.
  for (const k of [-1, 1]) {
    const side = group(g);
    side.rotation.y = k > 0 ? 0 : Math.PI;
    for (let i = -23; i <= 23; i++) {
      if (k === 1 && Math.abs(i) < 6) continue;
      const x = i * 4.23;
      box(side, 0x322f2b, x, 1.6, 21.61, 3.31, 3.32, 0.14);
      arch(side, x, 3.25, 22.21, 1.66, 0.29, 0.56, stone, true, 9);
      box(side, glazing, x, 8.43, 21.6, 3.08, 4.94, 0.17);
      arch(side, x, 10.86, 22.06, 1.55, 0.28, 0.4, ash, true, 10);
      for (const u of [-1, 1]) {
        box(side, ash, x + u * 1.71, 8.53, 21.92, 0.29, 4.98, 0.36);
        box(side, 0xa2a89f, x + u * 0.61, 8.4, 21.71, 0.058, 4.87, 0.09);
      }
      box(side, cornice, x, 6.04, 22, 3.94, 0.18, 1.1);
      box(side, ash, x, 10.77, 21.95, 3.66, 0.27, 0.67);
      box(side, stone, x + 2.09, 2.53, 21.96, 0.66, 5.1, 0.57);
    }
    for (let y of [5.5, 13.56, 14.24])
      box(side, cornice, 0, y, 21.9, 203, 0.29, 1.1);
    const slope = group(side, 0, 15.81, 13.2);
    slope.rotation.x = 0.115;
    box(slope, slate, 0, 0, 0, 198, 0.23, 17.7);
    for (let j = -97; j < 99; j += 2.9)
      box(slope, 0x6f736c, j, 0.16, 0, 0.094, 0.12, 17.75);
    box(side, glazing, 0, 17.3, 4.53, 193, 2.7, 0.17);
    for (let j = -96; j <= 96; j += 3.1)
      box(side, ash, j, 17, 4.72, 0.22, 3.8, 0.21);
    for (let j = -92; j <= 92; j += 23)
      rod(side, cornice, [j, 14.52, 21.9], [j, 20.85, 21.9], 0.076);
  }
  box(g, 0x787970, 0, 18.78, 0, 197, 0.47, 10);
  box(g, stone, 0, 8, 22, 47, 16, 6);
  box(g, cornice, 0, 16.33, 21, 48, 0.58, 9.6);
  for (let j = -2; j <= 2; j++) {
    const x = Math.abs(j) === 2 ? Math.sign(j) * 20 : j * 9.2,
      r = Math.abs(j) === 2 ? 2.4 : 3.85;
    box(g, glazing, x, 4.65, 25.04, 2 * r, 9.31, 0.21);
    arch(g, x, 9.25, 25.9, r, 0.52, 0.76, cornice, true);
    for (let k of [-1, 1])
      cyl(g, stone, x + k * (r + 0.42), 4.6, 25.59, 0.37, 0.45, 9.4, 12);
    for (let i = -2; i <= 2; i++)
      box(g, 0x7a8583, x + (i * r) / 2.7, 6.85, 25.3, 0.068, 5.3, 0.2);
    box(g, cornice, x, 5.6, 25.34, r * 2, 0.4, 0.92);
  }
  // Lower entrance doors, awnings and slender transoms catch the light
  // beneath the deep shadow of the arches.
  for (let j = -1; j <= 1; j++) {
    for (let k = -2; k <= 2; k++) {
      const door = group(g, j * 9.2 + k * 1.44, 0, 25.3);
      box(door, 0x382f27, 0, 2.31, 0, 1.41, 4.5, 0.14);
      box(door, 0x45585d, 0, 2.75, 0.11, 1.27, 3.19, 0.12);
      box(door, 0xa08c72, 0.48, 1.73, 0.22, 0.065, 0.59, 0.09);
      box(door, 0x827562, 0, 3.51, 0.17, 1.3, 0.091, 0.1);
    }
  }
  const tower = group(g, 0, 0, 15);
  box(tower, 0xd2cec2, 0, 34.55, 0, 11.62, 38.7, 11.62);
  const dial = makeClock();
  for (let j = 0; j < 4; j++) {
    const side = group(tower);
    side.rotation.y = (j * Math.PI) / 2;
    for (const k of [-1, 1]) {
      box(side, stone, k * 5.51, 34.5, 5.85, 0.48, 37, 0.29);
      box(side, slate, k * 3.04, 32.1, 5.87, 0.59, 2.57, 0.16);
    }
    box(side, slate, 0, 38, 5.87, 0.68, 2.25, 0.21);
    cyl(side, 0x494736, 0, 45.3, 6.04, 4.06, 4.12, 0.59, 40).rotation.x =
      Math.PI / 2;
    sign(side, 0, 45.3, 6.36, 7.92, 7.92, dial);
    for (const x of [-4, -2, 0, 2, 4]) {
      box(side, 0x31332f, x, 52.07, 5.91, 0.88, 1.1, 0.15);
      box(side, slate, x, 57.06, 5.85, 1.37, 5.41, 0.2);
      for (let k of [-1, 1])
        cyl(side, stone, x + k * 0.86, 57, 6.14, 0.16, 0.225, 5.48, 8);
    }
  }
  for (const [y, w, d] of [
    [53.79, 13.6, 1.2],
    [60.21, 13.25, 0.88],
    [61, 12.45, 0.61],
    [61.75, 11.1, 0.91],
    [62.73, 9.7, 0.95],
    [63.47, 8.3, 0.62],
    [68.8, 7.73, 0.77],
    [72.2, 5, 0.58],
  ])
    box(tower, y % 1 > 0.75 ? ash : stone, 0, y, 0, w, d, w);
  for (const [y, r, h] of [
    [66.14, 3.23, 4.72],
    [70.36, 2.23, 3.26],
    [73.14, 1.38, 1.68],
  ]) {
    cyl(tower, 0x443d36, 0, y, 0, r * 0.84, r * 0.86, h, 8);
    for (let i = 0; i < 8; i++)
      cyl(
        tower,
        cornice,
        r * Math.cos((i * tau) / 8),
        y,
        r * Math.sin((i * tau) / 8),
        0.19,
        0.26,
        h,
        8,
      );
  }
  cyl(tower, 0x695b46, 0, 74.81, 0, 0.36, 1.91, 2.1, 10);
  rod(tower, 0xa39787, [0, 75, 0], [0, 83, 0], 0.091);
  face(tower, 0x446582, [
    [0, 82.7, 0],
    [3.9, 82.1, 0.5],
    [3.8, 80.1, 0.5],
    [0, 80.5, 0],
  ]);
  for (let k of [-1, 1]) {
    for (let j = 0; j < 5; j++)
      palm(
        g,
        k * (16 + 11.4 * j),
        58 + random() * 2,
        10 + random() * 4,
        random,
      );
    for (let j = 0; j < 6; j++)
      box(
        g,
        j % 2 ? 0xb5a79b : 0x9b978c,
        k * (2.55 + j * 5),
        0.061,
        37,
        5,
        0.15,
        21,
      );
    for (let j = 0; j < 8; j++)
      foliage(
        g,
        k * (27 + 9 * j),
        0.15,
        28 + random() * 3,
        4.6 + random() * 3,
        random,
      );
    for (let j = 0; j < 10; j++)
      vehicle(
        g,
        k * (15 + j * 8),
        0.32,
        j % 2 ? 46 : 53,
        [0x3c4147, 0xbbc3b9, 0xd2d3d1, 0x595963][j % 4],
        k > 0 ? 0 : Math.PI,
      );
    for (let j = 0; j < 5; j++)
      box(g, 0xf2ecdd, k * (8 + j * 0.82), 0.315, 52, 0.32, 0.04, 12);
    for (let j = 0; j < 12; j++)
      box(g, 0x776e61, 8.4 * k, 0.21 * j, 26 + j * 0.38, 16.8, 0.15, 0.37);
  }
  // Plaza extends to the second row of palms beyond the street.
  box(g, 0x958d83, 0, -0.93, 86, 211, 2.38, 70);
  for (const k of [-1, 1]) {
    for (let j = 0; j < 9; j++) {
      const planter = group(g, k * (31 + j * 6.42), 0.36, 82);
      box(planter, 0x857c6c, 0, 0, 0, 5.92, 0.64, 10.7);
      box(planter, 0x50652b, 0, 0.36, 0, 5.24, 0.187, 9.52);
      for (const i of [-1, 1])
        box(planter, 0x5d503d, 0, 0.58, i * 5, 3.62, 0.26, 0.71);
    }
    for (let j = 0; j < 4; j++) {
      const mast = group(g, k * (17 + 18 * j), 0, 57);
      cyl(mast, slate, 0, 4, 0, 0.103, 0.167, 8, 9);
      for (const d of [-1, 1]) {
        rod(mast, slate, [0, 7.4, 0], [d * 1.19, 8.1, 0], 0.086);
        sphere(mast, 0xc9c0a7, 1.19 * d, 8.33, 0, 0.34, 0.43, 0.34);
      }
    }
  }
  for (let k = -22; k < 23; k++)
    for (let j = 0; j < 14; j++) {
      box(
        g,
        (k + j) % 3 ? 0xaba89f : 0x948e86,
        k * 4.2,
        0.271,
        60 + j * 4.2,
        4.15,
        0.045,
        4.15,
      );
    }
  for (let k of [-1, 1]) {
    for (let j = 0; j < 6; j++)
      palm(g, k * (19 + j * 11.6), 94, 11 + random() * 4, random);
    const base = group(g, k * 25.7, 0.354, 77);
    for (let i = 0; i < 5; i++)
      cyl(
        base,
        0x999188,
        0,
        i * 0.31,
        0,
        4.66 - i * 0.48,
        4.75 - i * 0.48,
        0.31,
        12,
      );
    cyl(base, stone, 0, 6.2, 0, 0.81, 1.18, 9.46, 12);
    cyl(base, ash, 0, 11.42, 0, 2.75, 0.84, 1.15, 12);
    cyl(base, 0x6a6359, 0, 12.32, 0, 2.96, 2.1, 0.74, 12);
  }
  for (let i = -2; i <= 2; i++) {
    const x = Math.abs(i) === 2 ? Math.sign(i) * 19.73 : i * 9;
    for (let j = -2; j <= 2; j++)
      box(g, 0x829090, x + j * 1.16, 10.23, 25.37, 0.105, 3.16, 0.22);
    for (let j = 0; j < 4; j++)
      box(g, 0x858b85, x, 8.6 + j * 0.75, 25.38, 6.2, 0.08, 0.16);
  }
  for (const k of [-1, 1])
    for (const a of [4.61, 13.72, 23.23]) {
      for (const j of [-1, 1])
        cyl(g, 0xd9d2be, k * a + j * 0.296, 7.58, 26, 0.216, 0.291, 14.1, 12);
      box(g, ash, k * a, 1.4, 26.03, 1.4, 1.13, 1.4);
      box(g, cornice, k * a, 14.47, 26.04, 1.7, 0.78, 1.3);
    }
  finish(g, 0);
}
const sandstone = 0xc89771,
  sienna = 0xa95e44,
  blush = 0xd6aa84,
  shadow = 0x805d46;
function order(g, x, z, h, r, fluted = true) {
  const base = group(g, x, 0, z);
  box(base, 0xb48a65, 0, 1.12, 0, 3.5 * r, 2.35, 3.5 * r);
  for (const [y, size, n] of [
    [2.51, 1.46, 0.41],
    [2.9, 1.2, 0.37],
    [h - 1.42, 1.14, 0.45],
    [h - 0.7, 1.58, 0.75],
  ]) {
    cyl(base, y > 4 ? blush : sandstone, 0, y, 0, r * size, r * size, n, 16);
  }
  cyl(base, sienna, 0, (h + 1.59) * 0.5, 0, 0.85 * r, r, h - 4.4, 18);
  if (fluted)
    for (let i = 0; i < 14; i++) {
      const q = (i * tau) / 14;
      rod(
        base,
        0xc88366,
        [r * Math.cos(q), 3, r * Math.sin(q)],
        [0.862 * r * Math.cos(q), h - 1.5, 0.862 * r * Math.sin(q)],
        0.06,
        4,
      );
    }
  box(base, blush, 0, h, 0, 3.12 * r, 0.69, 3.12 * r);
}
export function palace(scene) {
  const x = -6477,
    z = -20304;
  const g = place(scene, x, z, 48, 48, 48, 0.151, Math.max(2, height(x, z)));
  g.userData.lagoonBank = true;
  if (typeof window !== "undefined" && window.document) lagoon(scene);
  const rand = rng(384);
  // Continuous crescent embankment beneath the open arcades.
  const shore = [];
  for (let k = 0; k <= 40; k++) {
    const z = -143 + (286 * k) / 40;
    shore.push([15 + z * z * 0.0028 + Math.sin(z * 0.083) * 1.36, z]);
  }
  const land = [[-65, -143], ...shore, [-65, 143]];
  const grove = rng(1941);
  for (let i = 0; i < 33; i++) {
    foliage(
      g,
      -34 - grove() * 26,
      0,
      -132 + i * 8 + grove() * 6,
      9 + grove() * 15,
      grove,
    );
  }
  slab(g, 0x7c785d, land, -6.3, 6.35);
  slab(g, 0x718347, land, 0.05, 0.22);
  for (let j = 1; j < shore.length; j++) {
    const [a, b] = shore[j - 1],
      [x, z] = shore[j];
    rod(g, 0xc3ad88, [a, 0.295, b], [x, 0.295, z], 0.34);
    for (let i = 0; i < 4; i++) {
      const rock = mesh(
        g,
        new T.IcosahedronGeometry(1, 0),
        rand() > 0.5 ? 0x8a826f : 0x585749,
        a + rand(),
        -0.6,
        b + rand() * 5,
      );
      rock.scale.set(1.4, 1.3, 2.3);
    }
    if (j % 2 === 0 && Math.abs(z) > 26)
      foliage(g, a - 4, 0, z, 5 + rand() * 8, rand);
  }
  for (let k of [-1, 1]) {
    const path = group(g, 11, 0, 65 * k);
    path.rotation.y = k * 0.255;
    box(path, 0xac9878, 0, 0.273, 0, 5, 0.15, 76);
    for (let j = 0; j < 16; j++) {
      const hedge = mesh(
        path,
        new T.IcosahedronGeometry(1, 1),
        0x46592b,
        -4,
        0.89,
        j * 4.5 - 35,
      );
      hedge.scale.set(1.75, 1.05, 3.6);
    }
  }
  cyl(g, 0xb89879, 0, -1.35, 0, 27.5, 29.5, 4.52, 44);
  cyl(g, 0x8a7e69, 0, -3, 0, 28.7, 31, 5, 44);
  for (let k = 1; k <= 3; k++)
    cyl(
      g,
      0xb99d7a,
      0,
      0.86 + k * 0.14,
      0,
      26 - k * 0.55,
      26.6 - k * 0.55,
      0.18,
      48,
    );
  const a = (2 * Math.PI) / 8,
    outer = 21.7,
    inner = 17;
  for (let i = 0; i < 8; i++) {
    const bay = group(g);
    bay.rotation.y = a * i;
    box(bay, 0xc38d63, 0, 13.6, inner, 6.12, 27.45, 5.4);
    for (const k of [-1, 1]) {
      order(bay, 1.61 * k, outer, 26.65, 1.06);
      order(bay, k * 1.48, inner - 2.93, 24.4, 0.81, false);
      box(bay, blush, k * 1.65, 3.32, inner, 4.6, 6, 7.3);
    }
    const opening = group(g);
    opening.rotation.y = a * (i + 0.5);
    arch(opening, 0, 17.45, 18.38, 5.53, 2.07, 5.5, sandstone, false, 18);
    arch(opening, 0, 17.45, 18.47, 5.62, 0.32, 0.21, blush, false, 18);
    for (let k of [-1, 1]) {
      box(opening, sandstone, k * 6.15, 9.14, 16, 1.27, 17, 5.5);
      box(opening, blush, k * 6.1, 17.31, 16, 2.23, 0.62, 6.57);
    }
    box(opening, shadow, 0, 25.59, 17, 15.41, 2.91, 6.45);
    box(opening, sandstone, 0, 30.92, 18, 17.3, 7.52, 5.82);
    for (const [y, w] of [
      [26.6, 6.42],
      [27.28, 7.02],
      [28.1, 6.52],
      [34.55, 7.01],
      [35.3, 7.9],
    ])
      box(opening, blush, 0, y, 18, 17.13, 0.54, w);
    box(opening, shadow, 0, 31.45, 20.96, 12, 4.45, 0.38);
    for (let j = -6; j <= 6; j++) {
      cyl(
        opening,
        j % 2 ? sandstone : blush,
        j * 0.86,
        31.4,
        21.25,
        0.27,
        0.46,
        2.44 + 0.51 * Math.cos(j * 1.16),
        7,
      ).rotation.z = 0.18 * Math.sin(j);
      sphere(
        opening,
        sandstone,
        j * 0.86,
        32.74 + 0.27 * Math.cos(j * 1.16),
        21.28,
        0.286,
        0.343,
        0.218,
      );
      box(opening, 0x987a60, j, 28.96, 21.14, 0.38, 0.48, 0.33);
    }
    for (const k of [-1, 1]) {
      box(opening, blush, k * 7.1, 31.53, 21, 0.92, 6.89, 2.5);
      cyl(opening, 0x9e7c64, k * 7, 35.61, 21.42, 0.21, 0.75, 3.48, 9);
      sphere(opening, blush, k * 7, 37.31, 21.41, 0.43, 0.59, 0.45);
    }
  }
  cyl(g, shadow, 0, 35.61, 0, 20.77, 20.86, 1.01, 48);
  const dome = mesh(
    g,
    new T.SphereGeometry(20.2, 48, 17, 0, tau, 0, Math.PI * 0.5),
    0x745a4c,
    0,
    35.95,
    0,
  );
  dome.scale.y = 0.57;
  for (let j = 0; j < 28; j++) {
    const axis = group(g);
    axis.rotation.y = (tau * j) / 28;
    for (let i = 0; i < 12; i++) {
      const p = (t) => [
        0,
        35.96 + 11.55 * Math.sin((t * Math.PI) / 24),
        20.23 * Math.cos((t * Math.PI) / 24),
      ];
      rod(axis, 0x927058, p(i), p(i + 1), 0.083, 5);
    }
  }
  // Open arcades flanking the rotunda, with paired columns and square piers.
  for (const k of [-1, 1]) {
    let prev;
    for (let i = 0; i < 13; i++) {
      const u = k * (32 + i * 6.83),
        v = -26 + u * u * 0.00233;
      const pier = group(g, v, 0, u);
      pier.rotation.y = 0.0046 * u;
      if (i % 4 === 0) {
        box(pier, sandstone, 0, 10.5, 0, 8.72, 21, 6.1);
        box(pier, blush, 0, 20.73, 0, 9.7, 1.21, 7);
        box(pier, 0x936a51, 0, 21.63, 0, 8.42, 1.31, 5.92);
      }
      for (const p of [-1, 1]) order(pier, p * 2.84, 0, 16.4, 0.845, false);
      if (prev) {
        for (const [y, col, w, h] of [
          [17.2, sandstone, 8.3, 1.91],
          [18.3, blush, 8.86, 0.42],
          [18.85, shadow, 8.99, 0.6],
        ]) {
          const strip = box(
            g,
            col,
            (prev[0] + v) / 2,
            y,
            (prev[1] + u) / 2,
            w,
            h,
            Math.hypot(prev[0] - v, prev[1] - u) + 0.53,
          );
          strip.rotation.y = Math.atan2(v - prev[0], u - prev[1]);
        }
      }
      obstacle(
        x + v * Math.cos(0.151) + u * Math.sin(0.151),
        z + u * Math.cos(0.151) - v * Math.sin(0.151),
        10,
        8,
        g.position.y + 21,
      );
      prev = [v, u];
    }
  }
  finish(g, 1);
}
export function internationalHall(scene) {
  // Airport outline 40 m high from the local OSM terminal layer.
  const g = group(scene, -1313, 3, 504);
  g.rotation.y = -1.269;
  const glass = 0x477681,
    steel = 0xd0d6d4,
    trim = 0x98a9af;
  for (let i = 0; i < 3; i++) {
    const segment = group(g, (i - 1) * 71.5, 0, 0);
    const y = (x) => 40.6 + 6.82 * (1 - (x / 35.76) ** 2);
    for (let j = 0; j < 18; j++) {
      const x = -35.75 + (j * 71.5) / 18,
        X = x + 71.5 / 18;
      const roof = box(
        segment,
        j % 4 === 2 ? 0xa0b2b7 : 0xd6dce0,
        (X + x) / 2,
        (y(X) + y(x)) * 0.5,
        -53,
        Math.hypot(X - x, y(X) - y(x)) + 0.13,
        0.66,
        139,
      );
      roof.rotation.z = Math.atan2(y(X) - y(x), X - x);
      if (j % 5 === 2)
        box(
          segment,
          0x78949d,
          x,
          y(x) + 0.44,
          -56,
          3.17,
          0.29,
          112,
        ).rotation.z = roof.rotation.z;
      for (const k of [5.5, 16]) {
        for (let v of [-0.22, -2.81])
          rod(segment, steel, [x, y(x) + v, k], [X, y(X) + v, k], 0.19);
        rod(segment, trim, [x, y(x) - 0.22, k], [X, y(X) - 2.81, k], 0.119);
      }
      box(
        segment,
        glass,
        x + 1.97,
        (y(x) + 9) * 0.5,
        0.94,
        3.97,
        y(x) - 10,
        0.51,
      );
      rod(segment, steel, [x, 9, 1.3], [x, y(x) - 0.22, 1.3], 0.108);
    }
    for (const k of [-1, 1]) {
      cyl(segment, steel, 35 * k, 23.2, 7.6, 0.75, 1.2, 37.8, 14);
      rod(segment, steel, [35 * k, 30, 7.6], [k * 20, 43, 14], 0.49);
      rod(segment, steel, [35 * k, 30, 7.6], [k * 25, 44, -2], 0.48);
    }
    for (let y = 12; y < 40; y += 3)
      box(segment, trim, 0, y, 1.35, 71.54, 0.12, 0.11);
    box(segment, 0x203a45, 0, 6.9, 1.34, 71.5, 5.18, 0.35);
    box(segment, steel, 0, 11.53, 4.21, 71.5, 0.47, 9.84);
  }
  const name = texture(2048, 143, (c) => {
    c.textAlign = "center";
    c.fillStyle = "#202d36";
    c.font = "600 92px Helvetica, Arial";
    c.fillText(
      "S A N   F R A N C I S C O   I N T E R N A T I O N A L",
      1024,
      104,
      2000,
    );
  });
  sign(g, 0, 27.4, 9.78, 114, 8.4, name);
  const garden = rng(314);
  for (let i = -8; i <= 8; i++) {
    box(g, 0x637267, i * 12.5, 5.23, 26.6, 11.3, 1.1, 1.77);
    for (let k = 0; k < 7; k++) {
      const shrub = mesh(
        g,
        new T.IcosahedronGeometry(1, 1),
        garden() < 0.5 ? 0x415629 : 0x556c35,
        i * 12.5 + k * 1.57 - 4.71,
        6.21,
        26.7,
      );
      shrub.scale.set(1.09, 1.15, 1.02);
    }
    if (i % 2 === 0) foliage(g, i * 12.5, 0.2, 39, 5 + garden() * 5, garden);
  }
  box(g, 0x4c5054, 0, -0.83, 91, 140, 1.71, 165);
  for (let i = -2; i <= 2; i++) {
    box(g, 0x596069, 22 * i, 0.165, 78, 18, 0.271, 131);
    for (const k of [-1, 1]) {
      box(g, 0xc2b9a6, 22 * i + k * 9.15, 0.47, 77, 0.49, 0.68, 130);
      for (let j = 0; j < 7; j++) {
        const Z = 35 + j * 15;
        cyl(g, 0xabb3ad, 22 * i + k * 9.32, 3.17, Z, 0.105, 0.136, 6, 8);
        box(g, 0xa3aaa3, 22 * i + k * 8.64, 6.34, Z, 1.66, 0.192, 0.37);
      }
    }
    for (let j = 0; j < 6; j++)
      box(g, 0xe9e9e5, 22 * i + 3, 0.312, 43 + j * 8, 0.19, 0.02, 3.67);
    if (i < 2)
      for (let j = 0; j < 14; j++) {
        const hedge = mesh(
          g,
          new T.IcosahedronGeometry(1, 1),
          garden() < 0.5 ? 0x415629 : 0x556c35,
          22 * i + 11,
          0.47,
          33 + j * 7.53,
        );
        hedge.scale.set(1.45, 1.29, 4.16);
      }
    for (let j = 0; j < 10; j++)
      box(g, 0xf5f3e4, 22 * i, 0.32, 26 + j * 6, 0.19, 0.027, 2.76);
    for (let j = 0; j < 4; j++)
      vehicle(
        g,
        22 * i + (garden() > 0.4 ? 4 : -3),
        0.346,
        24 + j * 17 + garden() * 9,
        [0xc5cae1, 0x364459, 0x9c9c93, 0x323535][(j + i + 3) % 4],
        Math.PI / 2,
      );
  }
  for (let i = -2; i <= 2; i++) {
    const lamp = group(g, i * 22, 6.83, 27.4);
    box(lamp, 0x213446, 0, 0, 0, 7.6, 1.62, 0.28);
    box(lamp, 0x3b5966, 0, 1.1, 0, 7.66, 0.51, 0.29);
    for (let j of [-1, 1])
      box(lamp, 0xd2d3cd, 3.18 * j, -0.08, 0.21, 0.12, 1.11, 0.13);
    const paint = texture(384, 80, (c) => {
      c.fillStyle = "#e4f5fa";
      c.textAlign = "center";
      c.font = "bold 33px Arial";
      c.fillText(
        ["Parking", "Arrivals", "Departures", "Arrivals", "Parking"][i + 2],
        192,
        51,
      );
    });
    sign(lamp, 0, 0, 0.18, 6.14, 1.4, paint);
  }
  for (let i = -6; i <= 6; i++) {
    box(g, 0x6e7776, i * 16, 8.4, 3.5, 5.8, 1.35, 0.27);
    box(g, 0xe5eee6, i * 16, 7.1, 3.45, 8.35, 0.26, 3.61);
  }
  for (let h of [3.74, 10.35]) {
    box(g, 0x656865, 0, h, 16.8, 220, 1.17, 18.5);
    for (let j = 0; j < 16; j++)
      vehicle(
        g,
        -102 + 12.44 * j,
        h + 0.605,
        j % 2 ? 14 : 20,
        [0x212731, 0xdadde2, 0xb5533a, 0x3f5260, 0xddaa3a][j % 5],
        j % 2 ? Math.PI : 0,
      );
    for (let k = 0; k < 2; k++)
      box(g, steel, 0, h + 0.57, 8.1 + 17.5 * k, 220, 1.12, 0.47);
    for (let i = -103; i < 105; i += 9)
      box(g, 0xf3f0df, i, h + 0.61, 18.13, 5, 0.018, 0.15);
    for (let i = -105; i < 110; i += 14)
      cyl(g, steel, i, h / 2, 19.12, 0.71, 0.91, h, 9);
  }
  obstacle(-1255, 470, 180, 225, 50, [
    [-1370, 376],
    [-1232, 333],
    [-1160, 553],
    [-1299, 596],
  ]);
  for (let i = -14; i <= 14; i++) {
    box(g, 0x162432, i * 7, 13.73, 1.65, 5.64, 5.78, 0.32);
    for (let j = -2; j < 3; j++)
      box(g, 0xe4dcc7, i * 7 + j * 1.17, 13.72, 1.9, 0.071, 5.81, 0.15);
    box(g, 0xafbebc, i * 7, 17, 2.93, 6.85, 0.38, 5.92);
  }
  finish(g, 2);
}
