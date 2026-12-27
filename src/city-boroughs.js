import { streets } from "./city-streets.js";
import * as T from "three";
import { unzlibSync } from "fflate";
import districtData from "../data/city-boroughs.bin";
import { face, group, box, rod, cyl, sphere, bake, slab, rng } from "./mesh.js";
import { height, obstacle, blocked } from "./world.js";
const districts = JSON.parse(
  new TextDecoder().decode(
    unzlibSync(Uint8Array.from(atob(districtData), (c) => c.charCodeAt(0))),
  ),
);
const ivory = 0xe5d4ba,
  glass = 0x466173,
  green = 0x447451,
  grey = 0x958a7e,
  silver = 0xc5c6c1,
  dark = 0x303a41,
  random = rng(831);
const cargo = [
  0x994438, 0xa25731, 0x346583, 0x24455f, 0x5f6d65, 0x8b3327, 0xe5d8bc,
];
const hue = () => cargo[Math.floor(random() * cargo.length)];

function site(g, x, z, w, d, h, angle = 0) {
  const y = height(x, z);
  const o = group(g, x, y, z);
  o.rotation.y = angle;
  obstacle(x, z, w, d, h + y);
  return o;
}

function quayCranes(scene) {
  const g = group(scene);
  for (const [x, z] of districts.Berkeley.cranes) {
    const a =
      z > -20500
        ? x < 6170
          ? -0.314
          : x < 7350
            ? -0.04
            : -0.08
        : x < 4600
          ? Math.PI - 0.13
          : -2.25;
    const y = Math.max(4, height(x, z) + 0.8);
    const m = group(g, x, y, z);
    m.rotation.y = a;
    obstacle(x, z, 21, 31, y + 94);
    const tint = random() < 0.7 ? 0xd7d7ce : 0x97afbc;
    // Portal frames, travelling machinery, cable-stayed boom and spreader.
    for (const k of [-1, 1]) {
      for (const t of [-1, 1]) {
        box(m, 0x394351, k * 7, 0.75, t * 12, 4, 2, 10);
        rod(m, tint, [k * 7, 1, t * 12], [k * 4, 48, t * 8], 1.16, 5);
        rod(m, tint, [k * 6, 13, t * 11], [k * 4, 47, -t * 8], 0.61, 4);
      }
      box(m, tint, k * 4, 49, 6, 1.4, 2.2, 91);
      rod(m, tint, [k * 4, 48, 9], [k * 3, 88, 2], 1.2, 4);
      rod(m, tint, [k * 4, 48, -13], [k * 3, 88, 2], 0.93, 4);
      for (const reach of [-36, -23, 21, 39, 57])
        rod(m, dark, [k * 3, 88, 2], [k * 4, 51, reach], 0.23, 4);
      box(m, tint, k * 4, 51, 43, 1.2, 2.8, 60);
      rod(m, tint, [k * 4, 53, 13], [k * 4, 56, 73], 0.38, 4);
    }
    box(m, tint, 0, 88, 2, 8, 3, 4);
    box(m, 0xbc6238, 0, 90, 2, 4, 1.2, 3);
    box(m, tint, 0, 54, -22, 12, 8, 23);
    box(m, glass, 0, 54, -11, 9, 4, 1);
    box(m, 0x8ea2ae, 0, 48, 28, 8, 4, 9);
    for (let k of [-1, 1])
      rod(m, dark, [k * 3, 48, 28], [k * 3, 31, 28], 0.19, 4);
    box(m, 0xe39c28, 0, 30, 28, 12, 1.5, 3);
    for (let v of [-12, 12]) box(m, tint, 0, 9, v, 17, 1.1, 1.2);
  }
  bake(g, false);
}
function ship(g, x, z, angle, L) {
  const s = group(g, x, 0, z);
  s.rotation.y = angle;
  // The local x axis follows the quay.
  for (let t = -L * 0.5; t < L * 0.5; t += 20)
    obstacle(x + Math.cos(angle) * t, z - Math.sin(angle) * t, 39, 34, 22);
  box(s, 0xa1432f, 0, 2, 0, L - 13, 5, 38);
  box(s, 0x223949, 0, 8, 0, L, 8, 40);
  const front = L * 0.5;
  for (let k of [-1, 1]) {
    face(s, 0x223949, [
      [front, 4, k * 20],
      [front, 12, k * 20],
      [front + 24, 14, 0],
      [front + 12, 4, 0],
    ]);
    face(s, 0x9a3f31, [
      [front, 1, k * 15],
      [front, 4, k * 20],
      [front + 12, 4, 0],
      [front + 5, 0.5, 0],
    ]);
  }
  face(s, 0x768279, [
    [front, 12, -20],
    [front + 24, 14, 0],
    [front, 12, 20],
  ]);
  box(s, 0x768279, 0, 12, 0, L, 1, 39.5);
  const tower = -L * 0.5 + 38;
  box(s, 0xe5e7df, tower, 25, 0, 19, 26, 27);
  box(s, 0xeeeee9, tower, 39, 0, 23, 6, 41);
  box(s, glass, tower, 40, 0, 24, 3, 42);
  for (let j = 0; j < 4; j++)
    for (let k of [-1, 1])
      box(s, glass, tower, 18 + j * 4, k * 13.6, 16, 1, 0.4);
  for (let k of [-1, 1])
    for (let i = -L * 0.45; i < L * 0.48; i += 10)
      box(s, 0xa7a8a1, i, 10, k * 20, 0.5, 0.42, 0.43);
  box(s, dark, tower - 19, 30, 9, 7, 23, 6);
  rod(s, ivory, [tower, 39, 0], [tower, 51, 0], 0.42);
  obstacle(
    x + Math.cos(angle) * tower,
    z - Math.sin(angle) * tower,
    25,
    40,
    50,
  );
  for (let i = -L * 0.5 + 9; i < L * 0.5 - 10; i += 13) {
    if (Math.abs(i - tower) < 21) continue;
    for (let j = -15; j <= 15; j += 3) {
      box(s, hue(), i, 15, j, 12.4, 5.8, 2.84);
      if (random() > 0.23) box(s, hue(), i, 20, j, 12.4, 4, 2.84);
    }
  }
}
function dockyard(scene) {
  const dock = group(scene);
  ship(dock, 5837, -19346, -0.31, 270);
  ship(dock, 5072, -21690, 0.89, 240);
  ship(dock, 7927, -19349, -0.08, 216);
  ship(dock, 4773, -19689, -0.31, 228);
  bake(dock, false);
  const stacks = [];
  for (const [west, north, east, south] of [
    [4670, -20834, 6160, -19910],
    [6000, -19880, 7320, -19425],
    [6360, -21180, 7160, -20770],
    [7570, -19750, 8290, -19525],
  ]) {
    for (let z = north; z < south - 20; z += 43) {
      for (let x = west; x < east - 50; x += 94) {
        if (random() < 0.17 || blocked(x, z, height(x, z) + 1)) continue;
        const y = height(x, z);
        if (y < 1) continue;
        for (let i = 0; i < 5; i++)
          for (let j = 0; j < 4; j++) {
            if (random() < 0.1) continue;
            stacks.push([
              x + 13 * i,
              y,
              z + 4 * j,
              3 + Math.floor(random() * 3) * 2.5,
            ]);
          }
        obstacle(x + 25, z + 6, 65, 18, y + 8);
      }
    }
  }
  const boxes = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshLambertMaterial(),
    stacks.length,
  );
  const matrix = new T.Matrix4(),
    color = new T.Color();
  for (let i = 0; i < stacks.length; i++) {
    const [x, y, z, h] = stacks[i];
    matrix.makeScale(12.5, h, 3.62);
    matrix.setPosition(x, y + h * 0.5, z);
    boxes.setMatrixAt(i, matrix);
    boxes.setColorAt(i, color.setHex(hue()));
  }
  scene.add(boxes);
}

function clock(g, y, r) {
  for (let k = 0; k < 4; k++) {
    const s = group(g, 0, y, 0);
    s.rotation.y = (k * Math.PI) / 2;
    cyl(s, 0x383b39, 0, 0, r * 2, r, r, 0.6).rotation.x = Math.PI / 2;
    cyl(s, 0xffedcc, 0, 0, r * 2 + 0.37, r * 0.87, r * 0.87, 0.26).rotation.x =
      Math.PI / 2;
    rod(
      s,
      dark,
      [0, 0, r * 2 + 0.64],
      [r * 0.37, r * 0.52, r * 2 + 0.64],
      0.13,
    );
    rod(
      s,
      dark,
      [0, 0, r * 2 + 0.64],
      [-r * 0.67, 0.34 * r, r * 2 + 0.64],
      0.12,
    );
  }
}
function campus(scene) {
  const g = group(scene);
  const tower = site(g, 10340, -27978, 14, 14, 94, 0.048);
  box(tower, ivory, 0, 34, 0, 11.6, 74, 11.6);
  box(tower, ivory, 0, 75, 0, 12.2, 12, 12.2);
  box(tower, 0x827b6e, 0, 68, 0, 13, 1.5, 13);
  box(tower, ivory, 0, 80, 0, 13, 1.5, 13);
  for (let i = 0; i < 4; i++) {
    const f = group(tower);
    f.rotation.y = i * Math.PI * 0.5;
    for (const k of [-1, 1])
      box(f, 0xc8b496, k * 5.7, 34, 5.72, 0.76, 70, 0.68);
    for (const j of [-1, 0, 1]) box(f, dark, j * 2.8, 74, 6.21, 1.7, 7, 0.6);
    for (let j = 0; j < 7; j++)
      box(f, 0x837563, 0, 9 + j * 6, 5.86, 0.81, 2.15, 0.35);
  }
  clock(tower, 61, 3.12);
  cyl(tower, 0x959b95, 0, 87, 0, 0.25, 8.7, 14, 4).rotation.y = 0.785;
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++)
      cyl(tower, ivory, i * 11 - 5.5, 82, j * 11 - 5.5, 0.03, 0.73, 5, 6);
  const hall = site(g, 9039, -20569, 55, 53, 98, 0.4);
  box(hall, ivory, 0, 8, 0, 53, 22, 48);
  for (let k of [-1, 1])
    for (let i = -22; i <= 22; i += 5)
      box(hall, silver, i, 11, k * 24, 1.4, 16, 2.1);
  for (const [y, w, h] of [
    [19, 40, 4],
    [43, 27, 46],
    [69, 22, 9],
    [75, 14, 12],
    [84, 11.5, 8],
  ]) {
    box(hall, ivory, 0, y, 0, w, h, w);
    box(hall, grey, 0, y + h * 0.5, 0, w + 2, 1.56, w + 2);
  }
  for (let i = 0; i < 4; i++) {
    const f = group(hall);
    f.rotation.y = (i * Math.PI) / 2;
    for (let x = -10; x <= 10; x += 4)
      for (let j = 0; j < 11; j++)
        box(f, glass, x, 24 + j * 3.77, 13.7, 2.7, 2.8, 0.31);
  }
  clock(hall, 84, 3);
  cyl(hall, 0x798478, 0, 91, 0, 2.1, 8.35, 8, 8);
  rod(hall, ivory, [0, 93, 0], [0, 98, 0], 0.38);
  const arena = site(g, 15185, -14461, 140, 140, 32);
  cyl(arena, 0x646d6c, 0, 11, 0, 68, 61, 27, 40);
  cyl(arena, ivory, 0, 25, 0, 68, 68, 3.7, 40);
  sphere(arena, 0xbbbcb9, 0, 26, 0, 68, 7, 67);
  for (let j = 0; j < 42; j++) {
    const f = group(arena);
    f.rotation.y = (j * Math.PI) / 21;
    box(f, ivory, 0, 13, 65, 1.8, 25, 6);
  }
  bake(g, false);
}
function stadium(g, x, z, w, d, angle, football) {
  const bowl = site(g, x, z, w, d, 35, angle);
  const walls = group(bowl);
  for (let j = 0; j < 64; j++) {
    const t = (j * Math.PI) / 32;
    const a = Math.cos(t) * w * 0.5,
      b = Math.sin(t) * d * 0.5;
    const o = group(walls, a, 0, b);
    o.rotation.y = Math.atan2(a, b);
    const span = (((w + d) * Math.PI * 0.5) / 64) * 1.16;
    box(o, grey, 0, 9, 0, span, 26, 7);
    box(o, ivory, 0, 24, 0, span, 3.8, 12);
    box(o, glass, 0, 19, 3.63, span, 4, 0.6);
    for (let n = 0; n < 3; n++)
      box(
        o,
        football ? 0x7588aa : 0x5f7975,
        0,
        6 + 6 * n,
        -24 + 8 * n,
        span,
        5.8,
        8.2,
      );
    if (j % 8 === 0) {
      rod(o, grey, [0, 26, 0], [0, 47, 0], 0.7);
      box(o, ivory, 0, 47, 0, 15, 5, 1);
    }
  }
  const level = cyl(bowl, 0x416f3c, 0, 0, 0, w * 0.5, w * 0.5, 8, 40);
  level.scale.z = d / w;
  if (football) {
    box(bowl, 0x497945, 0, 4.15, 0, 54, 0.3, 110);
    for (let i = -10; i <= 10; i++)
      box(bowl, ivory, 0, 4.35, i * 4.57, 49, 0.2, 0.28);
    for (const k of [-1, 1]) box(bowl, 0x2d4b88, 0, 4.4, 49 * k, 49, 0.2, 8);
  } else {
    const plate = group(bowl, 0, 4.32, 22);
    plate.rotation.y = Math.PI / 4;
    box(plate, 0xab835b, 0, 0, 0, 46, 0.37, 46);
    box(plate, green, 0, 0.4, 0, 29, 0.28, 29);
    box(bowl, dark, 0, 29, -d * 0.44, 58, 22, 3);
  }
}
export function boroughs(scene) {
  quayCranes(scene);
  dockyard(scene);
  campus(scene);
  const g = group(scene);
  stadium(g, 10966, -27861, 195, 210, 0.46, true);
  stadium(g, 15401, -14616, 269, 277, -0.45, false);
  bake(g, false);
  const lake = group(scene);
  for (const p of districts.Berkeley.lakes) slab(lake, 0x396670, p, 1.42, 0.1);
  bake(lake, false);
  streets(scene, districts);
}
