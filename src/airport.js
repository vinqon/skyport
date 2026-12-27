import * as T from "three";
import {
  V,
  box,
  group,
  mesh,
  slab,
  rod,
  cyl,
  sphere,
  texture,
  sign,
  rng,
  bake,
} from "./mesh.js";
import { data, strips, height, obstacle } from "./world.js";
import { aircraft } from "./aircraft.js";
import { fleet } from "./flight.js";
const gold = 0xffbf22,
  paint = 0xf6f2dc,
  red = 0xc34a2d,
  metal = 0x899399,
  windowBlue = 0x426171,
  random = rng(134);
function line(g, c, x, z, X, Z, w, y) {
  const m = box(
    g,
    c,
    (x + X) / 2,
    y,
    (z + Z) / 2,
    w,
    0.009,
    Math.hypot(x - X, z - Z) + 0.025,
  );
  m.rotation.y = Math.atan2(X - x, Z - z);
}
function concrete(asphalt) {
  const map = texture(1024, 1024, (c, w, h) => {
    const im = c.createImageData(w, h);
    for (let i = 0; i < w * h; i++) {
      const v = (asphalt ? 75 : 166) + random() * 32 - 16;
      im.data.set(
        [v, v + (asphalt ? 4 : 0), v + (asphalt ? 6 : -4), 255],
        i * 4,
      );
    }
    c.putImageData(im, 0, 0);
    for (let i = 0; i < 3200; i++) {
      c.fillStyle = random() < 0.5 ? "#201b1607" : "#fff9ee06";
      c.fillRect(random() * w, random() * w, random() * 35, random() * 16);
    }
    if (!asphalt)
      for (let x = 0; x < 1024; x += 256)
        for (let y = 0; y < 1024; y += 256) {
          c.fillStyle = "rgba(72,61,46," + random() * 0.11 + ")";
          c.fillRect(x, y, 256, 256);
          c.strokeStyle = "#312e2788";
          c.lineWidth = 1.8;
          c.strokeRect(x, y, 256, 256);
          c.strokeStyle = "#eee8d977";
          c.lineWidth = 1;
          c.strokeRect(x + 1.5, y + 1.5, 253, 253);
        }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(1 / 22, 1 / 22);
  return new T.MeshStandardMaterial({
    map,
    side: T.DoubleSide,
    roughness: 0.93,
  });
}
function runway(g, r) {
  const base = group(g, r.x, r.y, r.z);
  base.rotation.y = -r.h;
  const m = group(base),
    w = r.width,
    L = r.len;
  const geo = new T.PlaneGeometry(w, L);
  const mat = concrete(true);
  mat.map.repeat.set(w / 22, L / 22);
  mesh(base, geo, mat, 0, 0.082, -L / 2).rotation.x = -Math.PI / 2;
  box(m, 0x827f72, 0, 0.034, -L / 2, w + 13, 0.025, L + 22);
  for (let z = 0; z < L; z += 60) {
    if (z > 145 && z < L - 160) box(m, paint, 0, 0.105, -z, 0.82, 0.02, 32);
    for (const k of [-1, 1]) {
      box(m, 0xfff4c6, k * (w * 0.5 + 1), 0.28, -z, 0.42, 0.38, 0.42);
      if (!z) box(m, paint, k * (w * 0.5 - 0.8), 0.104, -L / 2, 1, 0.02, L);
    }
  }
  for (let i = 0; i < 2; i++) {
    const s = group(m, 0, 0, i ? -L : 0);
    s.rotation.y = i ? Math.PI : 0;
    for (let k of [-1, 1]) {
      for (let j = 0; j < 6; j++)
        box(
          s,
          paint,
          k * (2.5 + j * w * 0.071),
          0.11,
          -29,
          w * 0.038,
          0.017,
          39,
        );
      for (let j = 0; j < 6 && j * 150 + 150 < L * 0.5; j++)
        box(
          s,
          paint,
          k * 9,
          0.115,
          -(150 + j * 150),
          j === 1 ? 6 : 2.2,
          0.018,
          j === 1 ? 47 : 23,
        );
    }
    const id = i ? r.other : r.id;
    const t = texture(256, 512, (c, w, h) => {
      c.fillStyle = "#f3f2e6";
      c.font = "900 173px Arial";
      c.textAlign = "center";
      c.fillText(id.replace(/\D/g, "").padStart(2, "0"), 128, 185);
      c.fillText(id.replace(/\d/g, ""), 128, 380);
    });
    sign(s, 0, 0.14, -90, 24, 67, t).rotation.x = -Math.PI / 2;
    for (let j = 0; j < 14; j++)
      box(s, 0x64ec9e, ((j - 6.5) * w) / 14, 0.12, 0, 0.5, 0.22, 0.51);
  }
  bake(m, false);
}
function tower(root) {
  const g = group(root, -773, 3, 461);
  obstacle(-773, 461, 18, 18, 72);
  cyl(g, 0xd3d2cd, 0, 28, 0, 6.7, 4.5, 56, 12);
  for (let i = 0; i < 7; i++)
    cyl(g, windowBlue, 0, 21 + i * 5, 0, 6, 6, 1.5, 12);
  cyl(g, 0x94a3a9, 0, 55, 0, 11, 6, 8, 12);
  cyl(g, 0x254857, 0, 61, 0, 12, 9, 5, 12);
  cyl(g, 0xe4e8e7, 0, 64, 0, 12, 12, 1.4, 12);
  for (let x = -6; x <= 6; x += 3)
    rod(g, metal, [x, 64, 0], [x, 69 + random() * 6, 0], 0.14);
}
function apron(root) {
  const fixed = group(root),
    tarmac = concrete(false);
  for (const a of data.apron) slab(root, tarmac, a, 3.033);
  slab(
    root,
    tarmac,
    [
      [-757, -900],
      [-333, -900],
      [-333, -752],
      [-757, -752],
    ],
    3.049,
  );
  const taxi = group(root);
  for (const way of data.taxiway) {
    for (let i = 1; i < way.length; i++) {
      const [x, z] = way[i - 1],
        [X, Z] = way[i];
      line(taxi, 0x787d80, x, z, X, Z, 24, 3.021);
      line(taxi, gold, x, z, X, Z, 0.29, 3.057);
    }
  }
  bake(taxi, false);
  for (let a of fleet) {
    let x = a.x,
      z = a.z,
      w = a.span / 2 + 5;
    for (const k of [-1, 1]) {
      line(fixed, paint, x + k * w, z - 39, x + k * w, z + 43, 0.24, 3.074);
      line(
        fixed,
        red,
        x + k * (w - 0.4),
        z - 39,
        x + k * (w - 0.4),
        z + 43,
        0.22,
        3.076,
      );
    }
    line(fixed, gold, x, z - 37, x, z + 69, 0.22, 3.077);
    for (let dz of [13, 17, 21, 25])
      line(fixed, gold, x - 1.5, z + dz, x + 1.5, z + dz, 0.19, 3.078);
    const tag = texture(512, 256, (c) => {
      c.fillStyle = "#ffb724";
      c.fillRect(0, 0, 512, 256);
      c.fillStyle = "#2c3032";
      c.textAlign = "center";
      c.font = "bold 178px Arial";
      c.fillText("N0" + (a.i + 1), 256, 188);
    });
    const s = sign(root, x, 3.084, z + a.len / 2 + 5, 5.2, 2.6, tag);
    s.rotation.order = "YXZ";
    s.rotation.x = -Math.PI / 2;
    for (let k of [-1, 1])
      for (let j of [-1, 1]) {
        const X = x + k * (a.span * 0.47 + 1),
          Z = z + j * 12;
        box(fixed, 0x272a2e, X, 3.09, Z, 0.44, 0.08, 0.44);
        cyl(fixed, 0xf96a24, X, 3.425, Z, 0.046, 0.199, 0.65, 12);
        cyl(fixed, paint, X, 3.48, Z, 0.091, 0.132, 0.17, 12);
      }
  }
  for (let x = -760; x < -320; x += 4)
    line(fixed, paint, x, -787, x + 2, -787, 0.19, 3.076);
  for (let x = -751; x <= -310; x += 100) {
    cyl(fixed, metal, x, 16, -886, 0.14, 0.28, 26, 10);
    box(fixed, 0x4d575b, x, 29, -886, 4, 0.58, 0.82);
    for (let i = -2; i <= 2; i++)
      box(fixed, paint, x + 0.75 * i, 29, -885.56, 0.61, 0.51, 0.09);
  }
  for (let x = -740; x < -390; x += 88) {
    const car = group(fixed, x, 3.08, -872);
    box(car, 0xe8e5db, 0, 1, 0, 2.3, 1.29, 5);
    box(car, windowBlue, 0, 1.83, -1.19, 2.23, 1, 2.13);
    box(car, paint, 0, 2.37, -1.19, 2.34, 0.17, 2.38);
    box(car, gold, 0, 1, 0, 2.35, 0.26, 5.01);
    for (let i of [-1, 1])
      for (let j of [-1, 1])
        cyl(
          car,
          0x303038,
          i * 1.09,
          0.39,
          j * 1.57,
          0.44,
          0.44,
          0.24,
          12,
        ).rotation.z = Math.PI / 2;
  }
  tower(fixed);
  bake(fixed);
}
function terminals(root) {
  const blocks = group(root);
  for (let [type, h, p] of data.buildings) {
    const xs = p.map((q) => q[0]),
      zs = p.map((q) => q[1]),
      w = Math.max(...xs) - Math.min(...xs),
      d = Math.max(...zs) - Math.min(...zs);
    const x = Math.min(...xs) + w / 2,
      z = Math.min(...zs) + d / 2;
    if (w < 1 || d < 1 || h > 110) continue;
    const y = height(x, z);
    if (y <= 0) continue;
    obstacle(x, z, w, d, y + h, p);
    const term = type == "terminal";
    slab(blocks, term ? 0xa8b2b6 : 0xb2b6b2, p, y - 4, h + 4);
    if (term || w * d > 5200) {
      for (let i = 0; i < p.length; i++) {
        const [a, b] = p[i],
          [c, e] = p[(i + 1) % p.length];
        const len = Math.hypot(a - c, b - e);
        if (len < 3) continue;
        const wall = group(blocks, (a + c) / 2, y, (b + e) / 2);
        wall.rotation.y = -Math.atan2(e - b, c - a);
        box(
          wall,
          term ? 0x385569 : 0x617989,
          0,
          h * 0.58,
          0,
          len,
          h * 0.48,
          0.21,
        );
        box(wall, 0xeaede9, 0, h - 0.49, 0, len + 1, 1.12, 1.4);
        if (term)
          for (let u = 1; u < len; u += 5)
            box(wall, metal, u - len / 2, h * 0.58, 0, 0.22, h * 0.5, 0.43);
      }
    }
  }
  bake(blocks);
  const parked = group(root);
  const seen = [];
  for (const [name, [p, q]] of data.gates) {
    if (
      !/^[ABCDEFG]\d+/.test(name) ||
      seen.some(([x, z]) => Math.hypot(x - q[0], z - q[1]) < 53)
    )
      continue;
    seen.push(q);
    const a = fleet[seen.length % 3 === 0 ? 1 : 0];
    const dx = q[0] - p[0],
      dz = q[1] - p[1],
      h = Math.atan2(dx, -dz);
    let x = q[0] - Math.sin(h) * 16,
      z = q[1] + Math.cos(h) * 16;
    const { g } = aircraft(parked, a, true);
    g.position.set(x, 3, z);
    g.rotation.y = -h;
    obstacle(x, z, 12, 21, 14);
  }
}
function city(scene) {
  const t = texture(128, 256, (c) => {
    c.fillStyle = "#eeeae1";
    c.fillRect(0, 0, 128, 256);
    for (let y = 3; y < 256; y += 13)
      for (let x = 0; x < 128; x += 12) {
        c.fillStyle = random() > 0.4 ? "#607788" : "#a9b6bf";
        c.fillRect(x, y, 10, 8);
      }
  });
  const geom = new T.BoxGeometry();
  const material = new T.MeshLambertMaterial({ map: t });
  const cities = new T.InstancedMesh(geom, material, data.city.length),
    dummy = new T.Object3D();
  scene.add(cities);
  let i = 0;
  for (const [x, z, w, d, h] of data.city) {
    const y = height(x, z);
    if (!y) continue;
    dummy.position.set(x, y + h / 2 - 3, z);
    dummy.scale.set(w, h + 6, d);
    dummy.updateMatrix();
    cities.setMatrixAt(i, dummy.matrix);
    cities.setColorAt(
      i++,
      new T.Color().setHSL(0.07 + random() * 0.09, 0.12, 0.6 + random() * 0.34),
    );
    obstacle(x, z, w, d, y + h);
  }
  cities.count = i;
}
function bridge(scene, x, z, X, Z, color) {
  const L = Math.hypot(X - x, Z - z),
    h = Math.atan2(X - x, Z - z);
  const g = group(scene, x, 0, z);
  g.rotation.y = h;
  box(g, 0x5e6872, 0, 66, L / 2, 29, 6, L);
  for (let i = 0; i < L; i += 28)
    obstacle(x + Math.sin(h) * i, z + Math.cos(h) * i, 32, 32, 70);
  for (const k of [-1, 1]) {
    box(g, color, k * 14, 66, L / 2, 1, 8, L);
    for (const at of [0.25, 0.75]) {
      box(g, color, k * 14, 108, L * at, 10, 238, 17);
      obstacle(x + Math.sin(h) * L * at, z + Math.cos(h) * L * at, 37, 27, 227);
      for (let n of [100, 140, 185, 218])
        box(g, color, 0, n, L * at, 33, 7, 11);
    }
    const y = (u) =>
      u < 0.25
        ? 69 + 156 * (u * 4) ** 2
        : u > 0.75
          ? 69 + 156 * ((1 - u) * 4) ** 2
          : 80 + 145 * ((u - 0.5) * 4) ** 2;
    for (let j = 0; j < 80; j++) {
      const u = j / 80,
        v = (j + 1) / 80;
      rod(g, color, [k * 14, y(u), u * L], [k * 14, y(v), v * L], 1.6);
      box(g, color, k * 14, (69 + y(u)) / 2, u * L, 0.68, y(u) - 69, 0.68);
    }
  }
  bake(g, false);
}
export function airport(scene) {
  const root = group(scene);
  apron(root);
  terminals(root);
  strips.forEach((r, i) => {
    if (i % 2 === 0) runway(root, r);
  });
  city(scene);
  bridge(scene, -8992, -20715, -9287, -23342, 0xba4228);
  bridge(scene, -1558, -18320, 1026, -21033, 0x88949b);
  return fleet.map((a) => aircraft(scene, a));
}
