import * as T from "three";
import { group, box, bake, rod, cyl, sphere, face, rng, slab } from "./mesh.js";
import data from "../data/diego-survey.json";
const grey = 0xa5abae,
  white = 0xe7dfcd,
  seaBlue = 0x326584,
  slate = 0x354650,
  asphalt = 0x535961;
const random = rng(791);

function coronado(scene, height, obstacle) {
  const pts = data.bridge;
  const dist = [0];
  for (let i = 1; i < pts.length; i++)
    dist.push(
      dist[i - 1] +
        Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]),
    );
  const L = dist.at(-1),
    root = group(scene);
  function point(s) {
    let i = 0;
    while (i < dist.length - 2 && dist[i + 1] < s) i++;
    const [x, z] = pts[i],
      [X, Z] = pts[i + 1],
      f = (s - dist[i]) / Math.max(0.01, dist[i + 1] - dist[i]);
    const h = Math.min(65, 6 + s * 0.047, 14 + (L - s) * 0.058);
    return [x + (X - x) * f, h, z + (Z - z) * f];
  }
  // The concrete piers carry a curved, steel box-girder deck.
  const n = Math.ceil(L / 16);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = point((i * L) / n),
      [X, Y, Z] = point(((i + 1) * L) / n);
    const length = Math.hypot(x - X, z - Z);
    const slab = group(root, x, y, z);
    slab.rotation.order = "YXZ";
    slab.rotation.y = Math.atan2(X - x, Z - z);
    slab.rotation.x = Math.atan2(y - Y, length);
    box(slab, seaBlue, 0, -2.7, length * 0.5, 17, 4.7, length + 0.94);
    box(slab, asphalt, 0, -0.06, length * 0.5, 20.5, 0.68, length + 1.2);
    for (const k of [-1, 1]) {
      box(slab, white, k * 10, 0.61, length * 0.5, 0.48, 0.96, length + 1.21);
      box(slab, white, k * 8.67, 0.32, length * 0.5, 0.18, 0.045, length + 0.6);
      box(
        slab,
        0x264963,
        k * 8.53,
        -4.89,
        length * 0.5,
        0.45,
        0.85,
        length + 0.86,
      );
      box(slab, white, k * 4.6, 0.32, 2.5, 0.17, 0.045, 4.5);
    }
    box(slab, 0xe8c35a, 0, 0.33, length * 0.5, 0.31, 0.05, length + 0.7);
    if (i % 3 === 0) {
      const side = i % 2 ? 1 : -1;
      rod(slab, grey, [9.82 * side, 0, 3], [9.82 * side, 7, 3], 0.136);
      box(slab, white, 9 * side, 7, 3, 2, 0.25, 0.44);
    }
    if (random() > 0.62) {
      const car = group(
        slab,
        (random() > 0.5 ? 1 : -1) * (random() > 0.5 ? 2.3 : 6.6),
        0.94,
        6,
      );
      box(
        car,
        [0xc7caba, 0xb44f33, 0x242935, 0xb6bbc0][i % 4],
        0,
        0,
        0,
        1.95,
        1.2,
        4.8,
      );
      box(car, slate, 0, 0.75, 0, 1.76, 0.49, 2.63);
    }
    obstacle(
      (x + X) / 2,
      (z + Z) / 2,
      23,
      23,
      Math.max(y, Y) + 1.3,
      undefined,
      Math.min(y, Y) - 5.6,
    );
  }
  for (let s = 32; s < L - 8; s += s > 1130 && s < 1790 ? 128 : 68) {
    const [x, y, z] = point(s),
      [X, , Z] = point(s + 3);
    const pier = group(root, x, 0, z);
    pier.rotation.y = Math.atan2(X - x, Z - z);
    box(pier, grey, 0, 1, 0, 13, 4, 7);
    const h = y - 4;
    for (const k of [-1, 1]) {
      box(pier, 0xbebbb0, k * 3.4, h / 2, 0, 3.85, h, 4.8);
      rod(pier, grey, [k * 3, h * 0.64, 0], [k * 7.5, h, 0], 1.89, 5);
    }
    box(pier, white, 0, h - 1, 0, 17, 2.6, 5.6);
    obstacle(x, z, 15, 10, y);
  }
  bake(root, false);
}
function waterfront(scene, height, obstacle) {
  const g = group(scene);
  const venue = data.sites["San Diego Convention Center"];
  slab(g, 0xb6afa1, venue, 1, 23);
  obstacle(460060, 545415, 480, 450, 24, venue);
  const roof = group(g, 460063, 25, 545418);
  roof.rotation.y = -0.681;
  for (let j = -9; j <= 9; j++) {
    const x = 21 * j;
    box(roof, 0xa29e95, x, 0, 0, 20, 1.2, 92);
    for (const side of [-1, 1]) {
      face(roof, white, [
        [x - 10, 1, side * 27],
        [x + 10, 1, side * 27],
        [x, 14, 0],
      ]);
      face(roof, 0xd2d3d1, [
        [x + side * 10, 1, -27],
        [x + side * 10, 1, 27],
        [x, 14, 0],
      ]);
    }
    rod(roof, white, [x, 0, 0], [x, 17, 0], 0.38);
  }
  const carrier = data.sites["USS Midway Museum"];
  slab(g, 0x697985, carrier, 1, 16);
  slab(g, 0x505960, carrier, 17, 2);
  obstacle(458885, 544597, 310, 90, 19, carrier);
  const ship = group(g, 458883, 19, 544593);
  ship.rotation.y = -0.044;
  box(ship, white, 0, 0.2, 0, 231, 0.17, 0.67);
  box(ship, grey, 18, 9, 14, 43, 19, 13);
  box(ship, slate, 18, 19, 14, 45, 4, 15);
  for (let k of [-1, 1])
    rod(ship, grey, [18 + 8 * k, 21, 14], [18, 49, 14], 0.94);
  box(ship, grey, 18, 40, 14, 14, 2, 2);
  obstacle(458901, 544607, 45, 22, 67);
  for (const pts of data.piers) {
    if (pts.length < 4 || pts.length > 100) continue;
    const start = pts[0],
      end = pts.at(-1);
    if (Math.hypot(start[0] - end[0], start[1] - end[1]) > 2) continue;
    slab(g, 0x887a6b, pts.slice(0, -1), 2, 1.7);
  }
  const field = data.sites["Petco Park"];
  const fieldG = group(g, 460500, 4, 545323);
  fieldG.rotation.y = -0.28;
  cyl(fieldG, 0x527742, 0, 0, 0, 102, 102, 5, 48);
  const base = group(fieldG, 0, 3, 23);
  base.rotation.y = 0.7854;
  box(base, 0xba8358, 0, 0, 0, 41, 0.5, 41);
  box(base, 0x608550, 0, 0.4, 0, 26, 0.4, 26);
  for (let i = -16; i <= 16; i++) {
    const ring = group(fieldG);
    ring.rotation.y = i * 0.132;
    box(ring, 0x9d6c54, 0, 10, 101, 14, 25, 8);
    for (let j = 0; j < 4; j++)
      box(
        ring,
        j === 3 ? white : seaBlue,
        0,
        6 + j * 5.7,
        78 + j * 6,
        14,
        5.6,
        6,
      );
    if (i % 5 === 0) {
      rod(ring, grey, [0, 21, 100], [0, 39, 100], 0.72);
      box(ring, white, 0, 39, 100, 15, 4, 1);
    }
  }
  box(fieldG, slate, 0, 13, -94, 52, 26, 6);
  obstacle(460500, 545323, 240, 270, 35, field);
  bake(g, false);
}
export function sanDiegoBay(scene, height, obstacle, center) {
  coronado(scene, height, obstacle);
  waterfront(scene, height, obstacle);
  center(scene, height, obstacle, data, false);
}
