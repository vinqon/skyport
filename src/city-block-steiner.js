import {
  steinerDetails,
  steinerCar,
  joinery,
  weathering,
} from "./city-block-steiner-detail.js";
import * as T from "three";
import { box, face, group, rod, cyl, bake, slab, rng } from "./mesh.js";
import { height, obstacle } from "./world.js";

// OSM Steiner Street 710, 712, 714, 716, 718, 720 and 722.
// The axial coordinates are the keys of the corresponding measured footprints.
const addresses = [
  [-5093, -17324],
  [-5094, -17331],
  [-5095, -17338],
  [-5096, -17345],
  [-5097, -17352],
  [-5098, -17359],
  [-5098, -17368],
];
const colors = [
  0x92aeb7, 0xe1c698, 0xaaccc1, 0xd6a16c, 0x9aadb3, 0xf0d8af, 0x9db9b0,
];
const highlight = [
  0x455c6d, 0xa95538, 0x3e7469, 0x8b3e31, 0x444960, 0xa47449, 0x416952,
];
const snow = 0xfffae9,
  cream = 0xeee3ce,
  glass = 0x365469,
  slate = 0x44454a;
const angle = -Math.PI * 0.45,
  c = Math.cos(angle),
  s = Math.sin(angle);
const random = rng(8832);
export const isSteiner = (x, z) =>
  addresses.findIndex((p) => x === p[0] && z === p[1]);
function windowBay(g, x, y, z, w, h, trim, details = true) {
  box(g, trim, x, y, z, w + 0.18, h + 0.22, 0.078);
  box(g, snow, x, y, z + 0.052, w + 0.113, h + 0.14, 0.071);
  box(g, glass, x, y, z + 0.091, w, h, 0.036);
  box(
    g,
    random() > 0.6 ? 0x829aa6 : 0x57748a,
    x,
    y + h * 0.205,
    z + 0.116,
    w * 0.925,
    h * 0.477,
    0.014,
  );
  box(g, cream, x, y + 0.055, z + 0.126, w, 0.069, 0.034);
  box(g, cream, x, y, z + 0.139, 0.043, h, 0.037);
  box(g, snow, x, y - h * 0.5 - 0.127, z + 0.115, w + 0.27, 0.098, 0.185);
  box(g, trim, x, y + h * 0.5 + 0.116, z + 0.069, w + 0.29, 0.091, 0.171);
  if (details) {
    box(g, cream, x, y + h * 0.5 + 0.2, z + 0.091, w + 0.37, 0.074, 0.211);
    for (let i of [-1, 1])
      box(
        g,
        trim,
        x + i * w * 0.32,
        y - h * 0.5 - 0.228,
        z + 0.14,
        0.091,
        0.166,
        0.119,
      );
  }
}
function cottage(root, r, i) {
  const { x, z, ring } = r;
  const local = ring.map(([X, Z]) => [
    (X - x) * c - (Z - z) * s,
    (X - x) * s + (Z - z) * c,
  ]);
  const left = Math.min(...local.map((a) => a[0])),
    right = Math.max(...local.map((a) => a[0])),
    front = Math.max(...local.map((a) => a[1])),
    back = Math.min(...local.map((a) => a[1]));
  const offset = (left + right) * 0.5,
    W = right - left;
  const X = x + c * offset + s * front,
    Z = z - s * offset + c * front;
  const y = height(X, Z);
  const home = group(root, X, y, Z);
  home.rotation.y = angle;
  const wall = colors[i],
    trim = highlight[i],
    roof = i === 2 || i === 5 ? 0x874739 : slate;
  const eave = r.h - 3.45,
    peak = r.h + 0.086;
  slab(
    home,
    wall,
    local.map(([u, v]) => [u - offset, v - front]),
    -3,
    eave + 3,
  );
  obstacle(x, z, 22, 13, y + peak, ring);
  const w = W * 0.5 - 0.093;
  const g = group(home, 0, 0, 0.152);
  const d = front - back;
  joinery(g, w, peak, eave, d, trim, i);
  // The front gable returns over a narrower rear roof.
  for (const k of [-1, 1]) {
    face(g, wall, [
      [-w, eave, k < 0 ? -d : 0.004],
      [w, eave, k < 0 ? -d : 0.004],
      [0, peak, k < 0 ? -d : 0.004],
    ]);
    face(g, roof, [
      [0, peak + 0.074, 0.57],
      [k * (w + 0.18), eave + 0.01, 0.57],
      [k * (w + 0.18), eave + 0.01, -d - 0.16],
      [0, peak + 0.074, -d - 0.16],
    ]);
    box(g, snow, w * k, eave, -d * 0.5, 0.14, 0.24, d + 0.4);
    rod(
      g,
      snow,
      [0, peak + 0.078, 0.558],
      [k * (w + 0.226), eave - 0.016, 0.558],
      0.14,
      6,
    );
    rod(
      g,
      trim,
      [0, peak - 0.196, 0.558],
      [k * (w + 0.103), eave - 0.249, 0.558],
      0.069,
      6,
    );
    for (let n = 1; n < 12; n++) {
      const u = n / 12;
      box(
        g,
        snow,
        k * u * w,
        peak - 0.406 - u * (peak - eave),
        0.43,
        0.109,
        0.248,
        0.314,
      );
    }
  }
  box(g, 0x94563f, w * 0.61, peak - 1.03, -d * 0.58, 0.61, 3.35, 0.92);
  box(g, cream, w * 0.61, peak + 0.61, -d * 0.58, 0.693, 0.197, 1.062);
  box(g, 0x282a2e, w * 0.61, peak + 0.719, -d * 0.58, 0.52, 0.063, 0.87);
  box(g, wall, 0, eave * 0.5, -0.19, W - 0.14, eave, 0.37);
  box(g, trim, 0, 0.594, 0.012, W - 0.04, 1.84, 0.026);
  for (let j = 0; j < 32; j++)
    box(
      g,
      j % 3 ? wall : cream,
      0,
      1.42 + j * 0.218,
      0.028,
      W - 0.096,
      0.021,
      0.035,
    );
  for (const yy of [1.84, 5.053, eave - 0.33, eave]) {
    box(g, snow, 0, yy, 0.12, W + 0.17, 0.172, 0.31);
    box(g, trim, 0, yy - 0.125, 0.168, W + 0.18, 0.085, 0.27);
  }
  for (let k of [-1, 1])
    box(g, cream, k * (w - 0.09), eave * 0.5, 0.147, 0.235, eave, 0.193);
  const bay = group(g, 0.887, 0, 0.049);
  for (let j = -1; j <= 1; j++) {
    const seg = group(bay, j * 1.364, 0, j === 0 ? 1.129 : 0.696);
    seg.rotation.y = j * 0.746;
    const b = j === 0 ? 1.887 : 1.245;
    box(seg, wall, 0, 4.355, -0.097, b, 8.04, 0.229);
    for (const [a, bottom] of [
      [3.615, 2.024],
      [6.81, 5.185],
    ]) {
      windowBay(seg, 0, a, 0.059, j === 0 ? 1.34 : 0.816, 1.962, trim);
      box(seg, trim, 0, bottom + 0.096, 0.058, b * 0.85, 0.272, 0.076);
      box(seg, snow, 0, bottom + 0.097, 0.103, b * 0.793, 0.179, 0.027);
      box(seg, wall, 0, bottom + 0.099, 0.121, b * 0.716, 0.116, 0.022);
    }
    for (const yy of [1.87, 5.021, 8.114]) {
      box(seg, snow, 0, yy, 0.106, b + 0.19, 0.132, 0.262);
      box(seg, trim, 0, yy - 0.108, 0.126, b + 0.21, 0.089, 0.28);
    }
    for (let side of [-1, 1])
      box(
        seg,
        cream,
        side * (b * 0.5 - 0.038),
        5.035,
        0.04,
        0.106,
        6.028,
        0.124,
      );
    box(seg, trim, 0, 1.016, 0.055, b - 0.063, 1.47, 0.097);
    windowBay(seg, 0, 1.055, 0.108, 0.647, 0.714, trim, false);
    for (let n = 0; n < 6; n++)
      box(seg, cream, (n / 5 - 0.5) * b, 7.83, 0.144, 0.082, 0.226, 0.174);
    face(seg, roof, [
      [-b * 0.56, 8.23, 0.323],
      [b * 0.56, 8.23, 0.323],
      [0, 8.623, -0.716],
    ]);
  }
  // A central attic sash, triangular pediment and lightweight spindlework.
  windowBay(g, 0, eave + 0.994, 0.045, 1.049, 1.436, trim);
  for (let k of [-1, 1]) {
    rod(
      g,
      snow,
      [0, eave + 2.313, 0.33],
      [k * 0.947, eave + 1.819, 0.33],
      0.065,
    );
    for (let j = 0; j < 5; j++) {
      const X = k * (1.051 + j * 0.251);
      box(g, trim, X, eave + 0.381, 0.126, 0.185, 0.504, 0.095);
      box(g, cream, X, eave + 0.381, 0.182, 0.122, 0.41, 0.047);
    }
  }
  rod(g, snow, [0, peak - 0.56, 0.473], [0, peak + 0.382, 0.473], 0.059);
  // Stairs, carved balustrade and an arched entrance on the left.
  const door = group(g, -1.955, 0, 0.026);
  box(door, trim, 0, 3.144, 0.11, 1.307, 2.492, 0.178);
  box(door, 0x4b3932, 0, 3.068, 0.213, 1.087, 2.323, 0.063);
  windowBay(door, 0, 3.419, 0.254, 0.74, 1.06, trim, false);
  windowBay(door, 0, 6.81, 0.096, 1.072, 1.912, trim);
  box(door, 0x725141, 0, 2.417, 0.26, 0.851, 0.568, 0.046);
  box(door, snow, 0, 1.811, 0.945, 1.91, 0.171, 1.893);
  const steps = 10;
  for (let j = 0; j < steps; j++)
    box(
      door,
      0xd7c7af,
      0,
      1.73 - j * 0.135,
      1.994 + j * 0.264,
      1.715,
      0.214,
      0.301,
    );
  for (let k of [-1, 1]) {
    cyl(door, snow, 0.803 * k, 3.263, 1.655, 0.089, 0.102, 2.89, 9);
    for (let yy of [1.991, 2.201, 3.94, 4.094, 4.43])
      box(door, trim, k * 0.803, yy, 1.655, 0.263, 0.106, 0.252);
    for (let n = 0; n <= steps; n++)
      box(
        door,
        snow,
        k * 0.813,
        2.156 - n * 0.134,
        1.922 + n * 0.25,
        0.074,
        0.916,
        0.078,
      );
    rod(door, trim, [k * 0.818, 2.665, 1.83], [k * 0.818, 1.28, 4.486], 0.067);
  }
  for (let j = 0; j < 12; j++) {
    const p = (n) => [
      0.82 * Math.cos((Math.PI * n) / 12),
      3.91 + 0.826 * Math.sin((Math.PI * n) / 12),
      1.66,
    ];
    rod(door, cream, p(j), p(j + 1), 0.093, 6);
  }
  box(door, roof, 0, 4.812, 0.87, 2.011, 0.198, 1.981);
  for (let j = 0; j < 7; j++)
    box(door, snow, (j - 3) * 0.25, 4.689, 1.771, 0.083, 0.168, 0.114);
}
export function paintSteiner(scene, rows) {
  const g = group(scene, -5096, 0, -17345),
    shell = group(g, 5096, 0, 17345);
  rows.forEach((item) => cottage(shell, item, isSteiner(item.x, item.z)));
  // Ground strips follow the steep road grade. Each strip samples the same
  // elevation source as the buildings and the collision model.
  const pos = (t, u, dy) => {
    const x = -5116.11 + t * c + s * u,
      z = -17343 - t * s + c * u;
    return [x, height(x, z) + dy, z];
  };
  const band = (a, b, u, v, dy, tint) =>
    face(shell, tint, [
      pos(a, u, dy),
      pos(a, v, dy),
      pos(b, v, dy),
      pos(b, u, dy),
    ]);
  for (let j = -81; j < 81; j += 3) {
    band(j, j + 3, -5.4, 5.4, 0.211, 0x585960);
    for (let k of [-1, 1]) {
      band(j, j + 3, k * 5.4, k * 9.2, 0.344, j % 2 ? 0xb9b3a4 : 0xc2bfb3);
      band(j, j + 3, k * 5.4, k * 5.62, 0.377, 0xe6e0ce);
      band(j, j + 3, k * 5.63, k * 9.2, 0.323, 0x818179);
      band(j, j + 0.038, k * 5.61, k * 9.2, 0.365, 0x797675);
      band(j, j + 3, k * 3.01, k * 3.098, 0.233, 0xc6c6bd);
    }
    band(j, j + 3, -0.044, 0.044, 0.252, 0xeac066);
  }
  // Alamo Square's sloping grass meets the western sidewalk. Follow
  // small facets of the terrain without flattening the hill.
  for (let j = -60; j < 60; j += 3) {
    for (let v = 9.2; v < 36; v += 3) band(j, j + 3, v, v + 3, 0.288, 0x798c46);
    band(j, j + 3, 9.19, 9.42, 0.311, 0x887b53);
  }
  const grass = rng(710722);
  for (let n = 0; n < 3400; n++) {
    const t = grass() * 88 - 44,
      u = 9.41 + grass() * 17;
    const [x, y, z] = pos(t, u, 0.272);
    const len = 0.031 + 0.125 * grass();
    face(shell, grass() > 0.4 ? 0x7e924b : 0xa6a762, [
      [x, y, z - 0.047],
      [x, y, z + 0.06],
      [x + 0.034, y + len, z + 0.02],
    ]);
  }
  for (const t of [-24, -3, 17, 25]) {
    const [X, Y, Z] = pos(t, 4.105, 0.311),
      car = group(shell, X, Y, Z);
    car.rotation.set(
      -(pos(t, 5.1, 0)[1] - pos(t, 3.1, 0)[1]) * 0.5,
      angle,
      (pos(t + 2, 4.1, 0)[1] - pos(t - 2, 4.1, 0)[1]) * 0.25,
      "YXZ",
    );
    const color = [0x7c3e34, 0x697681, 0xe4e3da, 0x1d2935][
      [-24, -3, 17, 25].indexOf(t)
    ];
    steinerCar(car, color);
  }
  steinerDetails(shell, pos);
  weathering(bake(shell, true));
  // A low polygon silhouette is retained for long views.
  const distant = group(g, 5096, 0, 17345);
  for (const r of rows) slab(distant, cream, r.ring, r.y - 3, r.h + 2);
  bake(distant, false);
  const lod = new T.LOD();
  lod.addLevel(shell, 0);
  lod.addLevel(distant, 1300);
  g.add(lod);
}
