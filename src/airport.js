import { buildCity } from "./city.js";
import {
  holdBars,
  jetways,
  edgePaths,
  gateLines,
  missingHalls,
} from "./airportSurvey.js";
import * as T from "three";
import {
  face,
  box,
  group,
  mesh,
  slab,
  rod,
  cyl,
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

    for (let i = 0; i < 410; i++) {
      let x = random() * w,
        y = random() * h;
      c.beginPath();
      c.moveTo(x, y);
      let a = random() * Math.PI * 2;
      for (let j = 0; j < 6; j++) {
        a += (random() - 0.5) * 1.4;
        x += Math.cos(a) * 3.2;
        y += Math.sin(a) * 3.2;
        c.lineTo(x, y);
      }
      c.strokeStyle = asphalt ? "#11080119" : "#1d131427";
      c.lineWidth = 0.66;
      c.stroke();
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
// Group joined bands by surface. Texture coordinates stay in world metres so
// adjacent taxiways line up even when they share the same pavement.
function paving(root, mat) {
  const vertices = [],
    indices = [],
    uv = [];
  function band(path, width, level, offset = 0) {
    const base = vertices.length / 3;
    // Split kilometre-long triangles to keep close-up line depth stable.
    const span = [path[0]];
    for (let j = 1; j < path.length; j++) {
      const [x, z] = path[j - 1],
        [X, Z] = path[j];
      const count = Math.ceil(Math.hypot(X - x, Z - z) / 36);
      for (let k = 1; k <= count; k++)
        span.push([x + ((X - x) * k) / count, z + ((Z - z) * k) / count]);
    }
    path = span;
    let n = path.length;
    for (let i = 0; i < n; i++) {
      const [x, z] = path[i];
      const a = path[Math.max(0, i - 1)],
        b = path[Math.min(n - 1, i + 1)];
      const start = i
        ? Math.atan2(x - a[0], z - a[1])
        : Math.atan2(b[0] - x, b[1] - z);
      const end = i < n - 1 ? Math.atan2(b[0] - x, b[1] - z) : start;
      const mid =
        start + Math.atan2(Math.sin(end - start), Math.cos(end - start)) * 0.5;
      const extent = Math.max(0.7, Math.abs(Math.cos(mid - start)));
      for (const sign of [-1, 1]) {
        const r = (offset + (sign * width) / 2) / extent;
        const px = x + r * Math.cos(mid),
          pz = z - r * Math.sin(mid);
        vertices.push(px, level, pz);
        uv.push(px, -pz);
      }
      if (i) {
        const j = base + i * 2;
        indices.push(j - 2, j, j - 1, j - 1, j, j + 1);
      }
    }
  }
  function finish() {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const o = mesh(root, geo, mat);
    o.castShadow = false;
  }
  return { band, finish };
}

function guideSign(root, x, z, angle, parts) {
  const width = parts.reduce(
    (v, [label]) => v + label.length * 0.505 + 0.47,
    0,
  );
  const board = group(root, x, 3.06, z);
  board.rotation.y = angle;
  const metalwork = group(board);
  box(metalwork, 0x2d3437, 0, 0.78, 0, width + 0.1, 1.06, 0.21);
  for (let k of [-1, 1]) {
    box(metalwork, 0xbfc5c9, k * (width / 2 - 0.29), 0.14, 0, 0.13, 0.28, 0.19);
    box(metalwork, 0x676971, k * (width / 2 - 0.29), 0.03, 0, 0.58, 0.06, 0.58);
  }
  bake(metalwork, false);
  sign(
    board,
    0,
    0.78,
    0.143,
    width,
    1,
    texture(1024, 192, (c, w, h) => {
      let left = 0;
      for (const [label, style] of parts) {
        const px = ((label.length * 0.505 + 0.47) / width) * w;
        c.fillStyle =
          style === "stop" ? "#cc2b20" : style === "id" ? "#191b1c" : "#ffc532";
        c.fillRect(left, 0, px, h);
        if (style === "id") {
          c.strokeStyle = "#ffce46";
          c.lineWidth = 4;
          c.strokeRect(left + 6, 6, px - 12, h - 12);
        }
        c.fillStyle =
          style === "stop" ? "#fff6ed" : style === "id" ? "#ffcf45" : "#1c2226";
        c.font = "bold 151px Arial";
        c.textAlign = "center";
        c.fillText(label, left + px / 2, 149, px - 30);
        left += px;
      }
    }),
  );
}

function taxiways(root, asphalt) {
  const shoulders = paving(root, 0x676562),
    tarmac = paving(root, asphalt);
  const dark = paving(root, 0x262a2d),
    markings = paving(root, 0xf2b735);
  const fixtures = group(root);
  for (const way of data.taxiway) {
    shoulders.band(way, 35, 3.013);
    tarmac.band(way, 25, 3.038);
    dark.band(way, 0.43, 3.069);
    markings.band(way, 0.23, 3.073);
    let d = 18;
    for (let i = 1; i < way.length; i++) {
      const [x, z] = way[i - 1],
        [X, Z] = way[i];
      const l = Math.hypot(X - x, Z - z);
      for (; d < l; d += 24) {
        const px = x + ((X - x) * d) / l,
          pz = z + ((Z - z) * d) / l;
        box(fixtures, 0x19ba8c, px, 3.077, pz, 0.23, 0.008, 0.23);
      }
      d -= l;
    }
  }
  for (const edge of edgePaths) {
    for (const k of [-1, 1]) markings.band(edge, 0.135, 3.051, k * 0.161);
    let d = 16;
    for (let i = 1; i < edge.length; i++) {
      const [x, z] = edge[i - 1],
        [X, Z] = edge[i],
        l = Math.hypot(X - x, Z - z);
      for (; d < l; d += 52) {
        const px = x + ((X - x) * d) / l,
          pz = z + ((Z - z) * d) / l;
        if (pz < -490 && pz > -904 && px > -770 && px < -272) continue;
        box(fixtures, gold, px, 3.165, pz, 0.13, 0.27, 0.13);
        box(fixtures, 0x1870ef, px, 3.37, pz, 0.174, 0.14, 0.174);
      }
      d -= l;
    }
  }
  // Holding lines face the runway. Dashed elements are on the runway side.
  for (const [[x, z], [X, Z]] of holdBars) {
    const l = Math.hypot(X - x, Z - z),
      dx = (X - x) / l,
      dz = (Z - z) / l;
    let min = Infinity,
      side = 1;
    for (const r of strips) {
      if (r.code !== "KSFO") continue;
      const [s, t] = r.local((x + X) / 2, (z + Z) / 2);
      if (s < -160 || s > r.len + 160 || Math.abs(t) > min) continue;
      min = Math.abs(t);
      side = Math.sign(t * (r.dx * dx + r.dz * dz)) || 1;
    }
    const path = [
      [x, z],
      [X, Z],
    ];
    dark.band(path, 2.62, 3.078);
    for (const k of [-1, -0.38]) markings.band(path, 0.28, 3.081, k * side);
    for (const k of [0.38, 1])
      for (let d = 0; d < l - 1; d += 1.82)
        markings.band(
          [
            [x + d * dx, z + d * dz],
            [x + (d + 0.92) * dx, z + (d + 0.92) * dz],
          ],
          0.28,
          3.081,
          k * side,
        );
  }
  for (const draw of [tarmac, shoulders, dark, markings]) draw.finish();
  bake(fixtures, false);
  const C = data.taxiway.find((a) => a[0][0] === -1738.2);
  const heading = Math.atan2(C[3][0] - C[2][0], C[3][1] - C[2][1]);
  const board = (x, parts, k = 1) => {
    const z = C[2][1] + (x - C[2][0]) / Math.tan(heading);
    guideSign(
      root,
      x + 22 * k * Math.cos(heading),
      z - 22 * k * Math.sin(heading),
      Math.PI + heading,
      parts,
    );
  };
  board(-226, [["C", "id"], ["28R ↑"]]);
  board(56, [
    ["C", "id"],
    ["19R–1L", "stop"],
  ]);
  board(258, [
    ["C", "id"],
    ["19L–1R", "stop"],
  ]);
  board(814, [["C", "id"], ["N ↗"]]);
  board(1268, [["C", "id"], ["C2 ↗"]]);
  board(1402, [["C", "id"], ["C2 →"]], -1);
  guideSign(root, 1485, 574, Math.PI - 0.484, [
    ["C2", "id"],
    ["28R–10L", "stop"],
  ]);
  guideSign(root, 1435, 548, Math.PI - 0.484, [
    ["28R–10L", "stop"],
    ["C2", "id"],
  ]);
}
function rubber() {
  return texture(384, 1024, (c, w, h) => {
    for (let i = 0; i < 920; i++) {
      const cx = (random() + random() + random() - 1.5) * 0.18;
      const x = w * (0.5 + (random() < 0.5 ? -1 : 1) * 0.165 + cx);
      const y = random() * h * 0.66 + random() * h * 0.08;
      c.fillStyle = "rgba(18,16,13," + (0.03 + random() * 0.071) + ")";
      const len = (0.04 + random() * 0.22) * h;
      c.fillRect(x, y, 1 + random() * 6, len);
    }
  });
}
function runway(g, r, material, skid) {
  const base = group(g, r.x, r.y, r.z);
  base.rotation.y = -r.h;
  const m = group(base),
    w = r.width,
    L = r.len;
  const geo = new T.PlaneGeometry(w, L);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, uv.getX(i) * w, uv.getY(i) * L);
  mesh(base, geo, material, 0, 0.086, -L / 2).rotation.x = -Math.PI / 2;
  box(m, 0x756e63, 0, 0.009, -L / 2, w + 15, 0.015, L + 22);
  const cross = r.code === "KSFO" && r.id.startsWith("19");
  const level = cross ? 0.098 : 0.104;
  for (const k of [-1, 1])
    box(m, paint, k * (w * 0.5 - 0.8), level, -L / 2, 0.91, 0.009, L);
  for (let z = 22.86; z < L - 18; z += 15.24) {
    box(m, 0xefeee3, 0, 0.134, -z, 0.21, 0.021, 0.21);
  }
  for (let z = 0; z < L; z += 60.96) {
    if (z > 138 && z < L - 145) box(m, paint, 0, level, -z, 0.91, 0.009, 36.58);
    for (const k of [-1, 1]) {
      box(m, metal, k * (w * 0.5 + 0.87), 0.162, -z, 0.18, 0.22, 0.18);
      box(m, 0xfff4c6, k * (w * 0.5 + 0.87), 0.326, -z, 0.28, 0.16, 0.28);
    }
  }
  for (let i = 0; i < 2; i++) {
    const s = group(m, 0, 0, i ? -L : 0);
    s.rotation.y = i ? Math.PI : 0;
    const count = w > 60 ? 8 : w > 40 ? 6 : 4;
    for (const k of [-1, 1]) {
      for (let j = 0; j < count; j++)
        box(
          s,
          paint,
          k * (2.5 + (j * w * 0.43) / count),
          level,
          -28,
          (w * 0.211) / count,
          0.008,
          37,
        );
      for (let j = 1; j <= 6 && j * 152.4 < L * 0.5 - 65; j++) {
        if (j === 2) {
          box(
            s,
            paint,
            k * Math.min(11, w * 0.285),
            level,
            -305,
            Math.min(6, w * 0.145),
            0.008,
            45.7,
          );
          continue;
        }
        const bars = j === 1 ? 3 : j <= 4 ? 2 : 1;
        for (let t = 0; t < bars; t++)
          box(
            s,
            paint,
            k * (Math.min(9, 0.25 * w) + t * 2.71),
            level,
            -(152.4 * j),
            1.68,
            0.008,
            22.86,
          );
      }
    }
    const id = i ? r.other : r.id;
    const t = texture(256, 512, (c) => {
      c.fillStyle = "#f2f1e5";
      c.font = "900 173px Arial";
      c.textAlign = "center";
      c.fillText(id.replace(/\D/g, "").padStart(2, "0"), 128, 193);
      c.fillText(id.replace(/\d/g, ""), 128, 424);
    });
    sign(s, 0, 0.137, -90, 24, 67, t).rotation.x = -Math.PI / 2;
    const d = Math.min(660, L * 0.41);
    const stains = sign(
      s,
      0,
      0.129,
      -d * 0.5 - 71,
      Math.min(w * 0.76, 31),
      d,
      skid,
    );
    stains.rotation.x = -Math.PI / 2;
    for (let j = 0; j < 16; j++)
      box(s, 0x4cd69c, ((j - 7.5) * w) / 16, 0.12, 0, 0.39, 0.13, 0.39);
  }
  bake(m, false);
}
function tower(root) {
  const g = group(root, -773, 3, 461);
  g.rotation.y = 2.39;
  obstacle(-773, 461, 20, 20, 76);
  // Asymmetrical metal shaft, offset cab and the blue vertical glazing.
  const shape = (u, t) => {
    const radius = 4.4 + 1.9 * (1 - u) ** 4 + 4.55 * u ** 4.2;
    return [
      Math.sin(t) * radius,
      56 * u,
      Math.cos(t) * radius * 0.79 + 3.3 * u ** 3,
    ];
  };
  const segments = 36;
  for (let i = -18; i < 18; i++) {
    const left = (i * Math.PI * 2) / segments,
      right = ((i + 1) * Math.PI * 2) / segments;
    for (let j = 0; j < 28; j++) {
      const v = j / 28,
        t = (j + 1) / 28;
      const pane = i >= -3 && i < 3 && j >= 6;
      const color = pane
        ? j % 2 === 0
          ? 0x207c97
          : 0x3c94aa
        : j % 2
          ? 0xb9c2c6
          : 0xc3ccd1;
      face(g, color, [
        shape(v, left),
        shape(v, right),
        shape(t, right),
        shape(t, left),
      ]);
      if ([-3, 3].includes(i) && j >= 6)
        rod(g, 0xe3e8e9, shape(v, left), shape(t, left), 0.17, 6);
    }
  }
  cyl(g, 0xcdcfd1, 0, 56.6, 3.4, 9.5, 9, 1.6, 18);
  cyl(g, 0x343e48, 0, 57.73, 3.4, 9.95, 9.28, 0.67, 18);
  const a = group(g, 0, 0, 3.4);
  for (let i = 0; i < 18; i++) {
    const point = (j, r, y) => [
      Math.sin((j * Math.PI) / 9) * r,
      y,
      Math.cos((j * Math.PI) / 9) * r,
    ];
    face(a, [0x203847, 0x244656, 0x395266][i % 3], [
      point(i, 8.8, 58),
      point(i + 1, 8.8, 58),
      point(i + 1, 11, 62),
      point(i, 11, 62),
    ]);
    rod(a, 0x182b39, point(i, 8.8, 58), point(i, 11, 62), 0.13, 6);
    rod(a, 0x889298, point(i, 9.86, 58), point(i, 9.86, 59.25), 0.05, 5);
    rod(a, 0x889298, point(i, 9.86, 59.25), point(i + 1, 9.86, 59.25), 0.05, 5);
  }
  cyl(a, 0xe8ecea, 0, 62.6, 0, 11.48, 11.56, 1.18, 18);
  cyl(a, 0x626e71, 0, 63.55, 0, 6.52, 9.76, 0.89, 18);
  for (let i = -6; i <= 6; i += 2) {
    const h = 2.5 + 3.3 * random();
    cyl(a, metal, i, 64 + h / 2, 0, 0.06, 0.125, h, 6);
    if (i % 4 === 0) cyl(a, red, i, 64 + h, 0, 0.145, 0.145, 0.32, 6);
  }
}

const tyre = 0x22292e,
  porcelain = 0xe7e9df;
function axle(g, z, r = 0.36, width = 1.05) {
  for (const k of [-1, 1]) {
    cyl(g, tyre, k * width, r, z, r, r, 0.24, 12).rotation.z = Math.PI / 2;
    cyl(
      g,
      metal,
      k * (width + 0.13),
      r,
      z,
      r * 0.56,
      r * 0.56,
      0.06,
      10,
    ).rotation.z = Math.PI / 2;
  }
}
function truck(g, x, z, kind) {
  const tug = kind === "tug",
    fuel = kind === "fuel";
  const car = group(g, x, 3.08, z);
  car.rotation.y = Math.PI / 2;
  const rear = tug ? 0.8 : 3.35;
  axle(car, -1.34);
  axle(car, rear);
  if (fuel) axle(car, rear - 1);
  box(car, tyre, 0, 0.6, rear / 2 - 0.58, 1.81, 0.48, 3.27 + rear);
  box(car, porcelain, 0, 0.98, -1.23, 2.27, 0.65, 1.97);
  box(car, 0x253c47, 0, 1.65, -1.21, 2.15, 0.71, 1.89);
  box(car, porcelain, 0, 2.04, -1.21, 2.3, 0.115, 2.05);
  box(car, 0x373d3e, 0, 2.15, -1.11, 0.69, 0.11, 0.26);
  cyl(car, 0xff8e00, 0, 2.29, -1.12, 0.14, 0.146, 0.18, 8);
  box(car, metal, 0, 0.59, -2.27, 2.31, 0.22, 0.22);
  for (let j = 0; j < 4; j++)
    box(car, 0x384448, 0, 0.84 + j * 0.101, -2.23, 0.86, 0.052, 0.015);
  for (const k of [-1, 1]) {
    box(car, 0xfff3cd, k * 0.84, 0.92, -2.22, 0.37, 0.18, 0.031);
    for (let t of [-2.13, -0.29])
      box(car, porcelain, k * 1.065, 1.68, t, 0.085, 0.75, 0.08);
    box(car, gold, k * 1.143, 1.07, -1.23, 0.021, 0.16, 1.97);
    box(car, metal, k * 1.22, 1.66, -2.1, 0.3, 0.059, 0.06);
    box(car, tyre, k * 1.37, 1.75, -2.1, 0.13, 0.24, 0.1);
  }
  if (fuel) {
    cyl(car, porcelain, 0, 1.81, 2.28, 0.986, 0.986, 4.91, 16).rotation.x =
      Math.PI / 2;
    for (const k of [-1, 1]) {
      box(car, red, k * 0.992, 1.84, 2.3, 0.026, 0.18, 4.77);
      box(car, porcelain, k * 1.05, 0.9, 2.27, 0.33, 0.21, 4.97);
      for (let j = 0; j < 5; j++)
        box(car, metal, k * 0.44, 2.99, 0.42 + j * 0.92, 0.04, 0.76, 0.04);
      box(car, metal, k * 0.44, 3.37, 2.28, 0.055, 0.061, 3.74);
    }
  } else if (tug) {
    box(car, gold, 0, 1, 0.44, 2.29, 0.58, 1.45);
    for (let j = 0; j < 3; j++) {
      const rear = group(car, 0, 0, 3.07 + j * 3.08);
      axle(rear, -0.86, 0.22, 0.81);
      axle(rear, 0.86, 0.22, 0.81);
      box(rear, metal, 0, 0.41, 0, 1.86, 0.21, 2.5);
      box(rear, tyre, 0, 0.35, -1.57, 0.12, 0.1, 0.78);
      box(rear, j === 1 ? 0x376883 : 0xb6bfc6, 0, 1.17, 0, 1.64, 1.27, 2.25);
      box(rear, porcelain, 0, 1.84, 0, 1.84, 0.09, 2.42);
      for (const k of [-1, 1])
        for (let i = -1; i <= 1; i++)
          box(rear, metal, k * 0.85, 1.17, i * 1.09, 0.068, 1.45, 0.061);
    }
  } else {
    box(car, porcelain, 0, 2.09, 2.35, 2.26, 2.32, 4.86);
    for (const k of [-1, 1]) {
      box(car, 0x458295, k * 1.14, 1.31, 2.35, 0.04, 0.38, 4.83);
      for (let j = 0; j < 6; j++)
        box(car, metal, k * 1.14, 2.08, -0.02 + j * 0.95, 0.05, 2.28, 0.04);
    }
  }
}
function lightmast(g, x, z) {
  cyl(g, metal, x, 16, z, 0.149, 0.327, 26, 10);
  cyl(g, 0x6e797d, x, 3.63, z, 0.47, 0.65, 1.2, 10);
  box(g, 0x414d56, x, 28.48, z, 4.96, 0.17, 1.6);
  for (let i = -2; i <= 2; i++) {
    box(g, 0x334452, x + 0.89 * i, 29, z, 0.71, 0.83, 0.63).rotation.x = 0.46;
    box(
      g,
      0xf6f5df,
      x + 0.89 * i,
      28.84,
      z + 0.31,
      0.63,
      0.67,
      0.06,
    ).rotation.x = 0.46;
    box(g, metal, x + 0.89 * i, 29.97, z, 0.06, 1.15, 0.06);
  }
  box(g, metal, x, 30.49, z, 4.02, 0.06, 0.06);
}
function standWear() {
  return texture(512, 1024, (c, w, h) => {
    for (let j = 0; j < 500; j++) {
      const x = (0.5 + (j % 2 ? 1 : -1) * 0.185) * w + random() * 30 - 15;
      const y = random() * 600 + 296;
      c.fillStyle = "rgba(35,22,11," + random() * 0.028 + ")";
      c.fillRect(x, y, random() * 10, random() * 175);
    }
    for (let j = 0; j < 900; j++) {
      const x = (random() + random() - 1) * 0.42 * w + w * 0.5;
      const y = random() * 420 + 330;
      c.beginPath();
      c.arc(x, y, random() ** 4 * 8, 0, Math.PI * 2);
      c.fillStyle = "rgba(32,26,21," + random() * 0.21 + ")";
      c.fill();
    }
  });
}
function apron(root) {
  const fixed = group(root),
    tarmac = concrete(false);
  for (const a of data.apron) {
    const surface = slab(root, tarmac, a, 3.045);
    surface.castShadow = false;
  }
  slab(
    root,
    tarmac,
    [
      [-757, -900],
      [-333, -900],
      [-333, -752],
      [-757, -752],
    ],
    3.061,
  );

  const wear = standWear();
  const wornMarking = paving(root, 0x303339);
  for (let i = 0; i < 2; i++)
    line(fixed, paint, -756, -876 + i * 8, -334, -876 + i * 8, 0.15, 3.082);
  for (let x = -750; x < -340; x += 6) {
    line(fixed, paint, x, -872, x + 2.9, -872, 0.133, 3.082);
  }
  // Hash marks distinguish the equipment staging strip from the stand.
  for (let x = -756; x < -340; x += 2.3) {
    line(fixed, paint, x, -868, x + 4, -863, 0.17, 3.078);
  }
  line(fixed, red, -757, -862.9, -333, -862.9, 0.28, 3.078);
  for (let a of fleet) {
    let x = a.x,
      z = a.z,
      w = a.span / 2 + 5;
    sign(root, x, 3.067, z + 6, a.span * 0.57, a.len * 1.22, wear).rotation.x =
      -Math.PI / 2;
    wornMarking.band(
      [
        [x, z - 37],
        [x, z + 69],
      ],
      0.46,
      3.076,
    );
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
      c.fillStyle = "#252931";
      c.fillRect(0, 0, 512, 256);
      c.fillStyle = "#ffc44c";
      c.fillRect(11, 11, 490, 234);
      c.fillStyle = "#2c3032";
      c.textAlign = "center";
      c.font = "bold 178px Arial";
      c.fillText("N0" + (a.i + 1), 256, 188);
    });
    const s = sign(root, x, 3.084, z + a.len / 2 + 5, 5.2, 2.6, tag);
    s.rotation.order = "YXZ";
    for (let j = 0; j < 6; j++) {
      const e = z + 12 + j * 2.8;
      const X = x + a.dia * 0.5 + 3.7;
      line(fixed, paint, X, e, X + 2.7, e, 0.68, 3.079);
    }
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

  wornMarking.finish();
  for (let x = -751; x <= -310; x += 100) lightmast(fixed, x, -886);
  for (const [x, k] of [
    [-736, "fuel"],
    [-667, "tug"],
    [-571, "catering"],
    [-509, "tug"],
    [-431, "fuel"],
    [-357, "catering"],
  ])
    truck(fixed, x, -880, k);
  tower(fixed);
  bake(fixed);
}
function boardingBridges(root) {
  const body = group(root);
  for (const [, points] of jetways) {
    const [x, z] = points[0];
    const [X, Z] = points.at(-1);
    cyl(body, 0x97a5ab, x, 8, z, 2.18, 2.18, 5, 10);
    for (let i = 1; i < points.length; i++) {
      const [a, b] = points[i - 1],
        [e, f] = points[i];
      const width = Math.hypot(e - a, f - b);
      const passage = group(body, (a + e) * 0.5, 8.15, (b + f) * 0.5);
      passage.rotation.y = -Math.atan2(f - b, e - a);
      box(passage, 0xd2d4d4, 0, 0, 0, width + 0.45, 3.74, 3.22);
      box(passage, 0x294456, 0, 0.24, 0, width + 0.41, 1.52, 3.27);
      box(passage, 0x7a8790, 0, -1.67, 0, width + 0.38, 0.27, 3.37);
      if (width > 9)
        for (let j = 0; j < width; j += 4.6)
          box(passage, 0x93a1aa, j - width * 0.5, 0, 0, 0.179, 3.85, 3.39);
    }
    cyl(body, 0x566670, X, 8.13, Z, 2.075, 2.075, 3.75, 10);
    cyl(body, metal, X, 4.73, Z, 0.56, 0.56, 3.64, 8);
    box(body, 0x2e3a43, X, 3.39, Z, 3.15, 0.66, 1.19);
  }
  bake(body, false);
}
// The storage area just south of the stands has three cylindrical tanks
// and a long service building. The map includes outlines only for the latter.
function serviceYard(root) {
  const yard = group(root, -414.5, 3, -638.8);
  yard.rotation.y = -0.484;
  const body = group(yard);
  box(body, 0x8d8e8a, 0, 0.047, -1, 77, 0.015, 48);
  for (const k of [-1, 1]) {
    box(body, 0x344652, k * 31.03, 5.89, 0.36, 0.22, 1.94, 11.86);
    box(body, 0xf6b636, k * 31.1, 7.13, 0.36, 0.28, 0.23, 11.86);
    for (let j = -5; j <= 5; j += 2)
      box(body, metal, k * 31.14, 4.42, j, 0.32, 8.94, 0.13);
  }
  const wall = group(body, 0, 0, -5.72);
  box(wall, 0x909a9d, 0, 4.53, 0, 61.9, 9.08, 0.62);
  box(wall, 0x1b4f61, 0, 7.76, -0.43, 62.05, 1.37, 0.33);
  box(wall, 0xecc04c, 0, 7.18, -0.67, 62.18, 0.132, 0.17);
  box(wall, 0xebebe5, 0, 9.1, 5.54, 63.17, 0.36, 12.29);
  box(wall, 0x344957, 0, 8.83, -0.67, 63.18, 0.29, 0.27);
  for (let j = 0; j < 42; j++)
    box(wall, 0xc4c8c7, j * 1.48 - 30.44, 3.55, -0.33, 0.13, 7.1, 0.14);
  for (let i = -3; i <= 3; i++) {
    const u = i * 8.49;
    box(wall, 0x304552, u, 3.28, -0.57, 7.56, 6.59, 0.35);
    for (let j = 0; j < 8; j++)
      box(
        wall,
        j === 5 ? 0x445b68 : 0xb9c3c5,
        u,
        0.4 + j * 0.77,
        -0.79,
        7.17,
        0.69,
        0.21,
      );
    for (const k of [-1, 1]) {
      box(wall, 0x214656, u + k * 3.67, 3.14, -0.87, 0.24, 6.28, 0.44);
      cyl(wall, gold, u + k * 3.61, 0.57, -2.31, 0.11, 0.12, 1.11, 7);
    }
    box(wall, 0x48545a, u, 6.52, -1.23, 7.94, 0.18, 1.73);
    box(wall, 0xdceaf2, u, 6.39, -1.91, 1.13, 0.14, 0.32);
    box(wall, 0xe5e8e6, u + 1.25, 9.71, 3, 3.62, 0.95, 2.52);
    box(wall, 0x5c6670, u + 1.25, 10.21, 3, 2.93, 0.13, 1.97);
    box(wall, paint, u + 4, 0.068, -5.84, 0.151, 0.017, 9.47);
  }
  const row = texture(1024, 64, (c) => {
    c.fillStyle = "#ffffff";
    c.font = "bold 49px Arial";
    c.textAlign = "center";
    c.fillText("SFO    •    GROUND  SERVICES", 512, 49);
  });
  sign(yard, 0, 7.88, -6.5, 19.2, 1.19, row).rotation.y = Math.PI;
  for (const [x, z] of [
    [-445.2, -632.8],
    [-426.5, -623.1],
    [-408.3, -613.3],
  ]) {
    const tank = group(root, x, 3, z);
    cyl(tank, 0xdedfdc, 0, 5.14, 0, 7.94, 7.94, 10.27, 28);
    cyl(tank, 0x9aadb0, 0, 10.62, 0, 2.32, 8.04, 0.79, 28);
    for (let h of [0.51, 3.44, 6.94, 9.83])
      cyl(
        tank,
        h === 9.83 ? 0xc05532 : 0xa0abaa,
        0,
        h,
        0,
        7.998,
        7.998,
        0.17,
        28,
      );
    cyl(tank, metal, 0, 11.58, 0, 0.27, 0.27, 1.19, 7);
    for (let i = 0; i < 22; i++) {
      const point = (j, h) => [
        Math.sin((j * Math.PI) / 11) * 7.7,
        h,
        Math.cos((j * Math.PI) / 11) * 7.7,
      ];
      rod(tank, metal, point(i, 10.18), point(i, 11.49), 0.051, 5);
      rod(tank, metal, point(i, 11.49), point(i + 1, 11.49), 0.051, 5);
    }
    bake(tank, false);
  }
  const equipment = group(body, 0, -3, 0);
  truck(equipment, -20, -16, "tug");
  truck(equipment, 13, -15, "fuel");
  for (let x of [-29, 29]) {
    cyl(body, metal, x, 7, -11, 0.093, 0.15, 14, 8);
    box(body, 0x23343b, x, 14, -11, 1.69, 0.58, 0.56);
    box(body, paint, x, 14, -11.31, 1.55, 0.41, 0.09);
  }
  bake(body, false);
}

function terminals(root) {
  serviceYard(root);
  const blocks = group(root);
  boardingBridges(root);
  for (let [type, h, p] of [...data.buildings, ...missingHalls]) {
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
    if (z > -638 && z < -605 && x > -450 && x < -394 && w < 18) continue;
    const term = type == "terminal";
    slab(blocks, term ? 0xa8b2b6 : 0xb2b6b2, p, y - 4, h + 4);
    if (term || (z < -800 && w * d > 3800)) roofPlant(blocks, p, h, y);
    const northService =
      z < -471 &&
      z > -1180 &&
      x > -975 &&
      x < 77 &&
      w * d > 700 &&
      !(z > -647 && x < -350);
    if (term || w * d > 5200 || northService) {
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
        if (term || len > 33) {
          for (let j of [0.17, 0.38, 0.63])
            box(wall, 0x6d8187, 0, h * j, 0, len, 0.15, 0.39);
          box(wall, 0x506271, 0, h - 0.98, 0, len, 0.18, 1.23);
          if (!term) {
            for (let u = 6; u < len - 6; u += 16) {
              box(wall, 0x364449, u - len / 2, 2.2, 0, 6.86, 4.4, 0.31);
              for (let j = 0; j < 4; j++)
                box(
                  wall,
                  0x899294,
                  u - len / 2,
                  1.37 + j * 0.785,
                  0,
                  6.3,
                  0.615,
                  0.39,
                );
            }
          }
        }
        if (term || z < -710 || northService)
          for (let u = 1; u < len; u += 4)
            box(wall, metal, u - len / 2, h * 0.58, 0, 0.22, h * 0.5, 0.43);
      }
    }
  }
  bake(blocks);
  parkedFleet(root);
}
// Repeat the baked, lower-detail aircraft pieces, instead of rebuilding their
// geometry and paint textures at every gate. Each instance keeps its gear down.
function parkedFleet(root) {
  const lanes = group(root);
  const poses = [[], []],
    claimed = [];
  const spot = new T.Object3D();
  for (const [, p, q] of gateLines) {
    const dx = q[0] - p[0],
      dz = q[1] - p[1],
      h = Math.atan2(dx, -dz);
    const x = q[0] - Math.sin(h) * 14,
      z = q[1] + Math.cos(h) * 14;
    if (claimed.some(([X, Z]) => Math.hypot(x - X, z - Z) < 52)) continue;
    if (height(x, z) < 1) continue;
    claimed.push([x, z]);
    spot.position.set(x, 3, z);
    spot.rotation.y = -h;
    spot.updateMatrix();
    poses[claimed.length % 3 === 0 ? 1 : 0].push(spot.matrix.clone());
    obstacle(x, z, 11, 17, 14);
    const s = group(lanes, x, 3, z);
    s.rotation.y = -h;
    box(s, gold, 0, 0.084, 12, 0.16, 0.012, 64);
    for (const k of [-1, 1]) {
      box(s, paint, k * 20, 0.084, 2, 0.16, 0.01, 44);
      box(s, red, k * 19.67, 0.084, 2, 0.18, 0.01, 44);
    }
    for (const y of [10, 13, 16]) box(s, gold, 0, 0.085, -y, 2.1, 0.012, 0.16);
  }
  bake(lanes, false);
  for (let i = 0; i < poses.length; i++) {
    const { g } = aircraft(new T.Group(), fleet[i], true);
    g.updateMatrixWorld(true);
    const mat = new T.Matrix4();
    g.traverse((o) => {
      if (!o.isMesh) return;
      const objects = new T.InstancedMesh(
        o.geometry,
        o.material,
        poses[i].length,
      );
      poses[i].forEach((pose, j) =>
        objects.setMatrixAt(j, mat.multiplyMatrices(pose, o.matrixWorld)),
      );
      objects.receiveShadow = true;
      root.add(objects);
    });
  }
}
function roofPlant(target, p, h, y) {
  // Set back from the longest straight facades to avoid overhanging concave corners.
  let signedArea = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i],
      b = p[(i + 1) % p.length];
    signedArea += a[0] * b[1] - a[1] * b[0];
  }
  const k = Math.sign(signedArea);
  for (let i = 0; i < p.length; i++) {
    const [x, z] = p[i],
      [X, Z] = p[(i + 1) % p.length];
    const len = Math.hypot(x - X, z - Z);
    if (len < 24) continue;
    const m = group(target, (x + X) / 2, y + h, (z + Z) / 2);
    m.rotation.y = -Math.atan2(Z - z, X - x);
    box(m, 0xe5e4dd, 0, 0.36, k * 0.55, len, 0.72, 0.42);
    box(m, 0x889391, 0, 0.08, k * 2.41, len, 0.16, 0.24);
    for (let u = 10; u < len - 8; u += 23) {
      const v = u - len / 2;
      box(m, 0x65777b, v, 0.34, k * 6.25, 7.4, 0.68, 4.2);
      box(m, 0xced1cc, v, 0.84, k * 6.25, 7, 0.57, 4.06);
      for (const f of [-1, 1]) {
        cyl(m, 0x77848a, v + f * 1.69, 1.17, k * 6.25, 1.19, 1.19, 0.16, 10);
        cyl(m, 0x434f53, v + f * 1.69, 1.27, k * 6.25, 0.81, 0.81, 0.1, 10);
      }
    }
  }
}
export function airport(scene) {
  const root = group(scene);
  const asphalt = concrete(true);
  const skid = rubber();
  taxiways(root, asphalt);
  apron(root);
  terminals(root);
  strips.forEach((r, i) => {
    if (i % 2 === 0) runway(root, r, asphalt, skid);
  });
  buildCity(scene);
  return fleet.map((a) => aircraft(scene, a));
}
