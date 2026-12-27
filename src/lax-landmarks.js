import * as T from "three";
import {
  box,
  cyl,
  sphere,
  rod,
  face,
  group,
  mesh,
  bake,
  texture,
  rng,
} from "./mesh.js";
import { obstacle } from "./world.js";
const PI = Math.PI,
  TAU = PI * 2;
const pearl = 0xebece9,
  concrete = 0xb5b8b6,
  shadow = 0x646d75,
  blue = 0x335868,
  dark = 0x172f3a,
  steel = 0x95a1a7,
  ice = 0xabced9;
const rand = rng(2607);
const X = 350574,
  Z = 408020;
export const tower = [-117.54, 15.96];
export const theta = 0.123;
const radial = (r, y, t) => [r * Math.cos(t), y, r * Math.sin(t)];
export function label(
  parent,
  str,
  x,
  y,
  z,
  w,
  h,
  rotation = 0,
  invert = false,
) {
  const t = texture(512, 160, (c, W, H) => {
    c.fillStyle = invert ? "#e6e9ed" : "#173d59";
    c.fillRect(0, 0, W, H);
    c.fillStyle = invert ? "#223d51" : "#f4faf9";
    c.font = "bold 99px Arial";
    c.textAlign = "center";
    c.fillText(str, W * 0.5, 115, 465);
  });
  const m = mesh(
    parent,
    new T.PlaneGeometry(w, h),
    new T.MeshLambertMaterial({ map: t }),
    x,
    y,
    z,
  );
  m.rotation.y = rotation;
  m.castShadow = false;
}
function ring(g, material, radius, tube, y, segments = 80) {
  const m = mesh(
    g,
    new T.TorusGeometry(radius, tube, 6, segments),
    material,
    0,
    y,
    0,
  );
  m.rotation.x = PI / 2;
}
function turn(g, r, y, t) {
  const child = group(g, ...radial(r, y, t));
  child.rotation.y = PI / 2 - t;
  return child;
}
// Each of the four tapered legs has a planar inward face and a continuous
// arched crown. Sections are in the plane through a pair of surveyed feet.
function blade(g, section) {
  const ring = (p, j) => {
    const [x, y, X, Y, w] = p;
    return [
      j === 1 || j === 2 ? X : x,
      j === 1 || j === 2 ? Y : y,
      j < 2 ? w : -w,
    ];
  };
  for (let i = 1; i < section.length; i++) {
    const a = section[i - 1],
      b = section[i];
    for (let j = 0; j < 4; j++) {
      const n = (j + 1) % 4;
      face(g, j === 1 ? 0xd2d7d6 : pearl, [
        ring(a, j),
        ring(a, n),
        ring(b, n),
        ring(b, j),
      ]);
    }
  }
}
function arm(g, span) {
  const stations = [];
  for (let i = 0; i <= 38; i++) {
    const t = i / 38,
      s = 1 - t;
    const r = span * (1 - t),
      y = 0.28 + 40.83 * (1 - s * s);
    const width = 0.75 + 1.08 * s + 0.49 * s * s;
    const dr = (2 * 40.83 * s) / span;
    const depth = 1.275 + 1.421 * s;
    const n = depth / Math.sqrt(1 + dr * dr);
    stations.push([r, y, r - n * dr, y - n, width * 0.58]);
  }
  blade(g, stations);
  // Lower flared girder supports the restaurant rim.
  const under = [];
  for (let i = 0; i < 23; i++) {
    const t = i / 22,
      r = span - (span - 18.41) * t;
    const y = 1.44 + 16.52 * (1 - (1 - t) ** 2.22);
    const y2 = 0.26 + 14.807 * (1 - (1 - t) ** 1.81);
    under.push([r, y, r - 0.34, y2, 0.95 + t * t * 1.093]);
  }
  blade(g, under);
  box(g, steel, span - 0.48, 0.39, 0, 4.6, 0.76, 3.37);
  box(g, pearl, span - 0.47, 1.03, 0, 2.4, 0.66, 2.59);
  for (const z of [-1, 1])
    for (let n = 0; n < 4; n++)
      cyl(
        g,
        shadow,
        span - 1.81 + n * 0.792,
        0.864,
        z * 1.425,
        0.09,
        0.09,
        0.36,
        8,
      );
}
function breezeblock(g) {
  // Mid-century podium screen: repeated open diamond units below the deck.
  const rad = 29.9,
    N = 108;
  ring(g, concrete, rad, 0.22, 0.32);
  ring(g, pearl, rad, 0.23, 4.13);
  for (let j = 0; j < N; j++) {
    const t = (j * TAU) / N;
    if (j % 27 < 3) continue;
    const b = turn(g, rad, 0, t);
    box(b, 0xc4c7c5, -0.832, 2.14, 0, 0.104, 3.76, 0.37);
    for (let row = 0; row < 2; row++) {
      const y = 1.22 + row * 1.805;
      for (let side of [-1, 1]) {
        const m = box(b, 0xe4e7e2, side * 0.394, y, 0.017, 0.145, 1.968, 0.356);
        m.rotation.z = side * 0.446;
      }
    }
  }
}
function deck(g) {
  cyl(g, dark, 0, 18.98, 0, 20.21, 19.61, 1.83, 96);
  cyl(g, pearl, 0, 16.202, 0, 21.38, 16.41, 2.32, 96);
  cyl(g, concrete, 0, 14.68, 0, 16.42, 10.11, 0.77, 96);
  cyl(g, pearl, 0, 17.395, 0, 21.32, 21.39, 0.44, 96);
  cyl(g, blue, 0, 19.599, 0, 21.15, 20.241, 4.11, 96);
  cyl(g, pearl, 0, 22.158, 0, 23.285, 22.817, 1.23, 112);
  cyl(g, pearl, 0, 23.423, 0, 17.45, 23.187, 1.288, 112);
  cyl(g, 0x838e8d, 0, 24.031, 0, 17.364, 17.46, 0.171, 96);
  cyl(g, 0x4e666e, 0, 24.88, 0, 11.86, 12.514, 1.69, 80);
  cyl(g, pearl, 0, 25.824, 0, 12.147, 12.49, 0.383, 80);
  sphere(g, pearl, 0, 25.953, 0, 11.891, 1.14, 11.891);
  for (let i = 0; i < 96; i++) {
    const t = (i * TAU) / 96,
      n = ((i + 1) * TAU) / 96;
    rod(
      g,
      0xcdd8d9,
      radial(20.32, 17.616, t),
      radial(21.236, 21.606, t),
      i % 4 === 0 ? 0.122 : 0.055,
      6,
    );
    if (i % 9 === 1 || i % 7 === 3)
      face(g, 0x476977, [
        radial(20.355, 17.723, t),
        radial(20.355, 17.723, n),
        radial(21.172, 21.572, n),
        radial(21.172, 21.572, t),
      ]);
    if (i % 2 === 0) {
      rod(
        g,
        alloy,
        radial(17.31, 24.036, t),
        radial(17.31, 25.361, t),
        0.045,
        5,
      );
      rod(
        g,
        0xc2ced2,
        radial(12.57, 24.13, t),
        radial(11.977, 25.712, t),
        0.088,
        6,
      );
    }
    if (i % 12 === 0)
      rod(g, shadow, radial(5, 26.56, t), radial(11.63, 26.19, t), 0.031, 5);
  }
  for (let i of [24.34, 24.815, 25.33]) ring(g, alloy, 17.324, 0.045, i);
  for (let y of [17.731, 21.371, 22.694])
    ring(g, 0xd5dedc, y > 22 ? 23.235 : y > 21 ? 21.223 : 20.37, 0.122, y);
  for (let i = 0; i < 40; i++) {
    const q = turn(g, 11.2, 24.46, (i * TAU) / 40);
    box(q, 0x4c6676, 0, 0, 0, 1.47, 0.8, 0.14);
  }
}
const alloy = 0x929fa3;
function palm(g, x, z, h) {
  const p = group(g, x, 0, z);
  cyl(p, 0x785742, 0, h / 2, 0, 0.17, 0.31, h, 8);
  for (let n = 0; n < 14; n++) {
    const m = group(p, 0, h, 0);
    m.rotation.y = n * 2.39996;
    const length = 2.1 + rand() * 1.93,
      drop = -1.74 + 2.32 * rand();
    const color = [0x436238, 0x668144, 0x477035, 0x6f8439][n % 4];
    const at = (t, k) => [
      t * length,
      t * drop + Math.sin(PI * t) * 1.13,
      k * Math.sin(PI * t) * 0.456,
    ];
    for (let i = 0; i < 4; i++) {
      const u = i / 4,
        v = (i + 1) / 4;
      face(m, color, [at(u, 1), at(v, 1), at(v, -1), at(u, -1)]);
    }
  }
}
export function themeBuilding(g, extras, y) {
  const body = group(g);
  body.rotation.y = theta;
  const trim = group(extras);
  trim.rotation.y = theta;
  cyl(body, 0xb3b5b3, 0, 0.145, 0, 34.65, 34.9, 0.41, 108);
  cyl(body, 0x838984, 0, 0.423, 0, 29.32, 29.41, 0.21, 96);
  cyl(body, 0x355268, 0, 2.12, 0, 23.53, 23.61, 3.89, 88);
  cyl(body, 0xf0f1ec, 0, 4.146, 0, 26.064, 26.17, 0.37, 104);
  cyl(body, 0xb6c0be, 0, 4.431, 0, 25.458, 25.65, 0.278, 96);
  cyl(body, 0xc6cacc, 0, 9.754, 0, 9.018, 8.27, 11.04, 66);
  cyl(body, pearl, 0, 13.446, 0, 11.736, 8.54, 2.375, 64);
  for (let j = 0; j < 36; j++) {
    const m = turn(body, 8.751, 9.52, (TAU * j) / 36);
    box(
      m,
      j % 3 === 0 ? 0x335062 : 0xe2e6e5,
      0,
      0,
      0,
      j % 3 === 0 ? 0.592 : 0.263,
      9.885,
      0.55,
    );
  }
  deck(body);
  breezeblock(trim);
  for (let k = 0; k < 4; k++) {
    const m = group(body);
    m.rotation.y = (k * PI) / 2;
    arm(m, k % 2 === 0 ? 49.6 : 51.78);
    const e = group(trim);
    e.rotation.y = (k * PI) / 2;
    box(e, pearl, 28.258, 4.18, 1.452, 10.488, 0.29, 5.094);
    for (let j of [24.775, 32.158])
      for (let s of [-1, 1])
        cyl(e, steel, j, 2.223, 1.452 + 2.34 * s, 0.142, 0.171, 3.916, 8);
    for (let j = 0; j < 3; j++)
      box(
        e,
        0xd4d7d3,
        33.19 + j * 0.436,
        0.462 - 0.082 * j,
        1.464,
        0.485,
        0.14,
        4.962,
      );
    for (let n = 0; n < 6; n++) {
      const u = (k * PI) / 2 + ((n + 1) * PI) / 14;
      const garden = turn(trim, 31.916, 0.465, u);
      box(garden, 0x638052, 0, 0, 0, 5.717, 0.5, 2.44);
      sphere(garden, 0x576e3c, 0, 0.412, 0, 2.153, 0.68, 1.052);
      if (n === 1 || n === 4)
        palm(
          trim,
          34.2 * Math.cos(u),
          34.2 * Math.sin(u),
          8.771 + rand() * 4.853,
        );
    }
  }
  // Under-arch clearances are open. Only the podium, stem, deck and arch
  // segments receive collision volumes at their own vertical levels.
  function disk(radius, low, high) {
    const ring = Array.from({ length: 24 }, (_, i) => [
      X + radius * Math.sin((TAU * i) / 24),
      Z + radius * Math.cos((TAU * i) / 24),
    ]);
    obstacle(X, Z, radius * 2, radius * 2, y + high, ring, y + low);
  }
  disk(30.4, 0, 4.5);
  disk(9.1, 4.5, 15.4);
  disk(23.54, 14.1, 27.1);
  for (let k = 0; k < 4; k++) {
    const a = theta + (k * PI) / 2;
    for (let j = 0; j < 18; j++) {
      const t = (j + 0.5) / 18,
        s = 1 - t,
        r = s * (k % 2 === 0 ? 49.6 : 51.78);
      const top = 41.11 - 40.83 * s * s;
      obstacle(
        X + r * Math.cos(a),
        Z - r * Math.sin(a),
        4.15,
        4.15,
        y + top + 2.23,
        undefined,
        y + Math.max(0, top - 4.17),
      );
    }
  }
}
function tapered(g, c, y, h, a, b, d, D) {
  const corner = (k, j, hi) => [
    k * (hi ? b : a) * 0.5,
    y + (hi ? h : 0),
    j * (hi ? D : d) * 0.5,
  ];
  for (const side of [-1, 1]) {
    face(g, c, [
      corner(-1, side, false),
      corner(1, side, false),
      corner(1, side, true),
      corner(-1, side, true),
    ]);
    face(g, c, [
      corner(side, -1, false),
      corner(side, 1, false),
      corner(side, 1, true),
      corner(side, -1, true),
    ]);
  }
}
export function controlTower(g, extras, y) {
  const body = group(g, tower[0], 0, tower[1]);
  body.rotation.y = theta;
  const rail = group(extras, tower[0], 0, tower[1]);
  rail.rotation.y = theta;
  box(body, 0xb5c0bd, 7, 3.681, 1, 36.01, 7.36, 15.76);
  box(body, 0x325263, 7, 4.29, 1, 36.3, 3.611, 15.931);
  box(body, pearl, 7, 7.447, 1, 36.85, 0.698, 16.67);
  box(body, 0xaab0b6, 16, 3.747, -6, 13, 7.494, 21.699);
  tapered(body, concrete, 0, 64.42, 11.4, 8.62, 12.42, 9.84);
  for (let k of [-1, 1]) {
    const support = group(body, k * 4.45, 33.6, 0);
    support.rotation.z = k * 0.0178;
    box(support, 0x354854, 0, 0, 0, 1.066, 59.736, 11.507);
    box(support, pearl, k * 1.075, 0, 0, 1.348, 62.83, 10.98);
    box(body, 0xafb4b4, 0, 34, k * 5.637, 7.984, 59.111, 0.544);
    box(body, 0x77818a, 0, 34, k * 5.976, 0.29, 59.291, 0.112);
    for (let j = 0; j < 12; j++)
      box(body, 0x8d9494, 0, 9 + 4.63 * j, k * 5.944, 7.8, 0.064, 0.14);
    for (let j of [-1, 1]) {
      rod(
        body,
        0x969c9d,
        [5.509 * k, 4.15, 4.752 * j],
        [9.051 * k, 66.943, 8.872 * j],
        0.329,
      );
      rod(
        body,
        0x848c8c,
        [5.509 * k, 7, 4.752 * j],
        [8.618 * k, 67.86, 7.521 * j],
        0.134,
      );
      rod(
        body,
        pearl,
        [4.546 * k, 55.18, 4.647 * j],
        [8.944 * k, 67.733, 8.292 * j],
        0.428,
      );
      for (let i = 0; i < 7; i++)
        rod(
          body,
          steel,
          [5.24 * k, 13 + i * 7.07, 4.944 * j],
          [(6.07 + i * 0.389) * k, 13 + i * 7.07, (5.402 + i * 0.447) * j],
          0.147,
        );
    }
  }
  const level = (h, r, R, d, color) => {
    const m = cyl(body, color, 0, h, 0, r, R, d, 8);
    m.rotation.y = PI / 8;
  };
  level(63.2, 8.267, 6.081, 2.513, shadow);
  level(65.065, 10.091, 8.161, 1.29, pearl);
  level(66.1, 12.49, 12.49, 0.81, concrete);
  level(67.874, 12.1, 11.804, 2.835, 0xc9cfce);
  level(69.698, 12.409, 12.409, 0.694, pearl);
  level(71.365, 11.97, 11.97, 2.808, 0x233944);
  level(73.026, 12.364, 12.364, 0.713, pearl);
  level(74.585, 12.105, 12.085, 2.509, 0x344857);
  level(76.663, 12.097, 12.104, 1.827, 0xabb6bc);
  level(77.929, 12.54, 12.54, 0.827, pearl);
  level(79.623, 11.338, 11.961, 2.379, shadow);
  level(82.625, 12.938, 10.606, 4.813, 0x294758);
  level(85.143, 13.32, 13.32, 0.735, pearl);
  level(85.691, 12.693, 12.693, 0.418, 0xb1b8be);
  for (let i = 0; i < 8; i++) {
    const m = group(rail);
    m.rotation.y = (i * PI) / 4;
    for (let j of [-1, 1]) {
      rod(
        m,
        pearl,
        [j * 3.907, 80.253, 9.81],
        [j * 4.973, 85.086, 11.89],
        0.136,
      );
      rod(
        m,
        steel,
        [j * 1.274, 80.253, 9.81],
        [j * 1.596, 85.086, 11.89],
        0.067,
      );
      for (let h of [66.61, 78.226]) {
        rod(
          m,
          alloy,
          [4.627 * j, h, 11.419],
          [4.627 * j, h + 1.011, 11.419],
          0.052,
        );
        rod(
          m,
          alloy,
          [0, h + 0.963, 11.419],
          [4.716 * j, h + 0.963, 11.419],
          0.056,
        );
      }
      box(m, alloy, j * 4.962, 72, 11.12, 0.286, 10.972, 0.497);
    }
    for (let j = 0; j < 3; j++) {
      const h = 1.31 + rand() * 2.142;
      rod(
        m,
        shadow,
        [j * 2.347 - 2.3, 85.868, 9.863],
        [j * 2.347 - 2.3, 85.868 + h, 9.863],
        0.052,
      );
    }
    if (i % 2 === 0) sphere(m, 0xf95340, 0, 85.86, 11.788, 0.208);
  }
  cyl(body, pearl, 0, 86.14, 0, 4.733, 4.81, 0.632, 16);
  cyl(body, alloy, 0, 87.61, 0, 0.184, 0.344, 3.116, 10);
  box(body, 0x597385, 0, 89.44, 0, 5.417, 0.937, 1.628);
  obstacle(X + tower[0], Z + tower[1], 13.18, 13.18, y + 64);
  obstacle(X + tower[0], Z + tower[1], 24.75, 24.75, y + 86, undefined, y + 64);
  obstacle(X + tower[0], Z + tower[1], 5.5, 5.5, y + 90, undefined, y + 86);
  obstacle(X - 108.5, Z + 14, 37, 32, y + 7.9);
}
