import { curtain } from "./lax-plaza.js";
import * as T from "three";
import {
  group,
  box,
  cyl,
  rod,
  face,
  slab,
  bake,
  rng,
  texture,
  mesh,
} from "./mesh.js";
import { obstacle } from "./world.js";
import { theta, label } from "./lax-landmarks.js";
const PI = Math.PI,
  white = 0xe0e6e8,
  trim = 0x9eacb4,
  blue = 0x32546a,
  dark = 0x1c3343,
  grey = 0x797f83,
  concrete = 0xa5a59e,
  metal = 0x87999e;
const X = 350574,
  Z = 408020;
function contains(p, x, z) {
  let yes = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [a, b] = p[j],
      [A, B] = p[i];
    if (b > z != B > z && x < ((A - a) * (z - b)) / (B - b) + a) yes = !yes;
  }
  return yes;
}
function bounds(p) {
  let x = p.map((q) => q[0]),
    z = p.map((q) => q[1]),
    a = Math.min(...x),
    b = Math.min(...z),
    c = Math.max(...x),
    d = Math.max(...z);
  return { x: (a + c) / 2, z: (b + d) / 2, w: c - a, d: d - b };
}
function register(p, alt, h, base = 0) {
  let { x, z, w, d } = bounds(p);
  obstacle(
    X + x,
    Z + z,
    w,
    d,
    alt + h,
    p.map(([x, z]) => [X + x, Z + z]),
    base === 0 ? 0 : alt + base,
  );
}
function section(parent, a, b, h) {
  const x = (a[0] + b[0]) / 2,
    z = (a[1] + b[1]) / 2,
    L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const q = group(parent, x, h, z);
  q.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
  return [q, L];
}
function path(points, closed, callback) {
  for (let i = 0; i < points.length - (closed ? 0 : 1); i++) {
    const a = points[i],
      b = points[(i + 1) % points.length];
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.35) callback(a, b, i);
  }
}

// The Bradley piers have a sequence of low, curved metal roofs and tall
// clerestory lights. Their centreline runs slightly east of true south.
function vault(parent, x, y, z, w, length, rise, repeats) {
  const g = group(parent, x, y, z);
  g.rotation.y = theta;
  for (let k = 0; k < repeats; k++) {
    const o = group(g, 0, 0, (k - (repeats - 1) * 0.5) * length);
    const point = (f, j) => [
      j * w * 0.5,
      rise * (0.24 + 0.76 * Math.sin(f * 2.34 + 0.21)),
      length * (f - 0.5),
    ];
    for (let j = 0; j < 12; j++) {
      const t = j / 12,
        n = (j + 1) / 12;
      face(o, j % 3 ? 0xd9dddf : 0xc5cfd3, [
        point(t, -1),
        point(t, 1),
        point(n, 1),
        point(n, -1),
      ]);
      for (let s of [-1, 1]) {
        const p = point(t, s),
          q = point(n, s);
        face(o, blue, [p, q, [q[0], -0.24, q[2]], [p[0], -0.24, p[2]]]);
        box(o, trim, p[0], p[1] * 0.5, p[2], 0.34, p[1] + 0.4, 0.31);
        rod(o, white, p, q, 0.531, 5);
      }
    }
    for (let side of [-1, 1]) {
      const c = point(side > 0 ? 1 : 0, -1);
      box(o, blue, 0, c[1] * 0.5, c[2], w, c[1], 0.31);
      box(o, white, 0, c[1], c[2], w + 1, 0.81, 0.72);
    }
  }
}
function waitingHall(main, detail, name, p, h, rand) {
  const roof = 0xcbd0ce;
  slab(main, 0xb8c3c5, p, -2, h + 2);
  slab(main, roof, p, h, 0.37);
  const { x, z, w, d } = bounds(p);
  let longest = 0,
    best;
  path(p, true, (a, b) => {
    const [wall, L] = section(main, a, b, 0);
    if (L < 3) return;
    const m = group(detail, ...wall.position.toArray());
    m.rotation.copy(wall.rotation);
    box(wall, 0x385a70, 0, h * 0.596, 0, L + 0.11, h * 0.57, 0.48);
    box(wall, white, 0, h - 0.51, 0, L + 0.615, 1.18, 1.514);
    box(wall, 0x8495a0, 0, h * 0.276, 0, L + 0.21, 0.621, 1.715);
    box(wall, 0xa5b5bb, 0, h * 0.551, 0, L + 0.09, 0.327, 0.712);
    if (L > 9) {
      for (let i = 1.32; i < L; i += 5.65)
        box(m, trim, i - L * 0.5, h * 0.53, 0, 0.188, h * 0.68, 0.75);
      for (let i = 5; i < L; i += 14.6) {
        box(m, 0x394c55, i - L * 0.5, h * 0.129, 0, 4.51, h * 0.227, 0.184);
        box(m, white, i - L * 0.5, h * 0.223, 0, 4.84, 0.26, 0.386);
      }
    }
    if (L > longest) {
      longest = L;
      best = wall;
    }
  });
  if (best && longest > 23) {
    label(
      best,
      name === "B"
        ? "TOM BRADLEY"
        : name === "W"
          ? "WEST GATES"
          : "TERMINAL " + name,
      0,
      h - 0.15,
      0.918,
      Math.min(25, longest * 0.72),
      2.92,
      0,
    );
    label(
      best,
      name === "B"
        ? "TOM BRADLEY"
        : name === "W"
          ? "WEST GATES"
          : "TERMINAL " + name,
      0,
      h - 0.15,
      -0.918,
      Math.min(25, longest * 0.72),
      2.92,
      PI,
    );
  }
  // Space the mechanical plant well inside the polygon; no roof units on
  // the Bradley skylights or the satellite's architectural crown.
  if (name !== "B" && name !== "W") {
    for (let i = 0; i < Math.min(98, (w * d) / 713); i++) {
      const a = x + (rand() - 0.5) * w,
        b = z + (rand() - 0.5) * d;
      if (!contains(p, a - 4, b - 5) || !contains(p, a + 4, b + 5)) continue;
      const kit = group(detail, a, h + 0.46, b);
      kit.rotation.y = theta;
      const rw = 2.5 + rand() * 4.48;
      box(kit, 0x787e82, 0, 0.42, 0, rw, 1.11, 3.949);
      box(kit, 0xc6c9c8, 0, 0.981, 0, rw + 0.14, 0.182, 4.033);
      for (const k of [-1, 1])
        cyl(kit, 0x34424c, rw * 0.212 * k, 1.109, 0, 0.667, 0.67, 0.14, 9);
    }
  }
  if (name === "B") {
    vault(main, -678, h + 0.21, 80, 46, 75, 9, 5);
    vault(main, -723, h + 0.32, -99, 49, 69, 8.65, 2);
    vault(main, -652, h + 0.31, 333, 51, 76, 10, 4);
    vault(main, -592, h + 0.16, 81, 124, 49, 7.25, 3);
  }
  if (name === "W") {
    vault(main, -1106, h + 0.21, 65, 47, 66, 4.6, 7);
  }
}
function vehicleSet(parent, poses) {
  const g = group(new T.Group());
  box(g, white, 0, 0.59, 0, 4.535, 0.744, 1.799);
  box(g, 0x293945, -0.145, 1.042, 0, 2.929, 0.584, 1.613);
  box(g, white, -0.125, 1.347, 0, 2.859, 0.149, 1.639);
  for (let s of [-1, 1])
    for (let k of [-1, 1]) {
      cyl(
        g,
        0x25282a,
        s * 1.455,
        0.311,
        k * 0.806,
        0.335,
        0.335,
        0.274,
        8,
      ).rotation.x = PI / 2;
      box(
        g,
        s > 0 ? 0xeae6d8 : 0xdc3e22,
        s * 2.25,
        0.724,
        k * 0.593,
        0.059,
        0.173,
        0.269,
      );
    }
  const one = bake(g, false),
    fleet = new T.InstancedMesh(one.geometry, one.material, poses.length);
  const tmp = new T.Matrix4(),
    tone = new T.Color();
  for (let i = 0; i < poses.length; i++) {
    const [x, y, z, rot, color] = poses[i];
    tmp.makeRotationY(rot);
    tmp.setPosition(x, y, z);
    fleet.setMatrixAt(i, tmp);
    fleet.setColorAt(i, tone.setHex(color));
  }
  fleet.castShadow = fleet.receiveShadow = true;
  if (poses.length) parent.add(fleet);
}
function parking(g, details, p, h, name, car) {
  const decks = Math.max(3, Math.round(h / 3.489));
  slab(g, 0x38434c, p, -1, h + 1);
  const a = theta;
  const { x, z, w, d } = bounds(p);
  for (let j = 0; j <= decks; j++)
    slab(
      g,
      j === decks ? 0x969b9d : concrete,
      p,
      (h * j) / decks - 0.14,
      0.352,
    );
  path(p, true, (A, B) => {
    const [m, L] = section(g, A, B, 0);
    if (L < 4) return;
    for (let j = 0; j <= decks; j++)
      box(
        m,
        j === decks ? white : 0xb1b6b5,
        0,
        (j * h) / decks + 0.39,
        0,
        L + 0.072,
        0.86,
        1.45,
      );
    for (let t = 1; t < L; t += 8.87)
      box(m, concrete, t - L * 0.5, h * 0.5, 0, 0.81, h, 1.364);
    if (L > 48) {
      for (const k of [-1, 1]) {
        box(m, 0x244764, 0, h * 0.622, k * 0.729, 8.48, 7.02, 0.41);
        label(
          m,
          name.toUpperCase(),
          0,
          h * 0.657,
          k * 0.991,
          7.469,
          3.072,
          k > 0 ? 0 : PI,
        );
      }
    }
  });
  const roof = group(details, x, h + 0.228, z);
  roof.rotation.y = a;
  const len = Math.hypot(w, d);
  for (let u = -len * 0.5; u < len * 0.5; u += 16.9) {
    for (let v = -len * 0.5; v < len * 0.5; v += 2.848) {
      const X = x + u * Math.cos(a) + v * Math.sin(a),
        Z = z - u * Math.sin(a) + v * Math.cos(a);
      if (!contains(p, X - 4, Z - 2) || !contains(p, X + 4, Z + 2)) continue;
      box(roof, 0xd9d9cb, u, 0.043, v - 1.41, 5.673, 0.044, 0.083);
      car(X, h + 0.238, Z, a, 0.58);
    }
  }
}
function trainStation(main, detail, p, id) {
  const { x, z, w } = bounds(p);
  const g = group(main, x, 0, z);
  g.rotation.y = theta;
  const d = Math.min(w, 111);
  for (let i = -0.4 * d; i < d * 0.445; i += 19.3) {
    box(g, concrete, i, 8.71, 0, 2.971, 17.42, 4.721);
    box(g, white, i, 14.28, 0, 4.151, 1.918, 20.293);
  }
  box(g, 0xa7acb1, 0, 15.842, 0, d, 2.256, 22.41);
  box(g, 0x254f60, 0, 19.201, 0, d, 5.12, 21.73);
  box(g, white, 0, 22.196, 0, d + 2, 0.944, 24.25);
  box(g, 0x899fa7, 0, 22.742, 0, d * 0.931, 0.391, 14.21);
  for (let i = -d * 0.5; i < d * 0.5; i += 5.77) {
    box(g, steel, i, 19.2, 0, 0.168, 5.37, 22.01);
  }
  const plate = group(detail, x, 19.628, z);
  plate.rotation.y = theta;
  label(plate, "SkyLink  " + id, 0, 0, 10.97, 17.941, 2.396);
}
const steel = 0x9da7ac;
function track(g, detail, points, showTrain) {
  path(points, false, (a, b, i) => {
    const [m, L] = section(g, a, b, 0);
    box(m, 0xb6b8ba, 0, 14.889, 0, L + 0.625, 1.742, 4.193);
    box(m, 0x343e46, 0, 15.817, 0, L + 0.293, 0.23, 3.816);
    for (let k of [-1, 1]) {
      box(m, white, 0, 16.033, k * 1.457, L + 0.361, 0.314, 0.241);
      box(m, trim, 0, 16.039, k * 2.012, L + 0.517, 0.861, 0.137);
    }
    for (let j = 0; j < L; j += 32) {
      box(m, concrete, j - L * 0.5, 7.218, 0, 2.232, 14.267, 2.306);
      box(m, white, j - L * 0.5, 13.546, 0, 3.178, 1.234, 3.668);
    }
    if (L > 41 && showTrain && i === 0) {
      const train = group(detail, ...m.position.toArray());
      train.rotation.copy(m.rotation);
      for (let i of [-1, 0, 1]) {
        box(train, white, i * 12.6, 17.83, 0, 12.13, 3.11, 3.17);
        box(train, dark, i * 12.6, 18.233, 0, 12.24, 1.32, 3.22);
        box(train, 0x3b8fb6, i * 12.6, 17.24, 0, 12.22, 0.519, 3.226);
        for (let j of [-1, 1])
          box(train, white, i * 12.6 + j * 4.4, 17.956, 0, 0.793, 2.48, 3.33);
      }
    }
  });
}
function road(g, details, p, w, layer, car) {
  const y = layer > 0 ? 7.17 : 0.171;
  path(p, false, (a, b) => {
    const [m, L] = section(g, a, b, y);
    box(
      m,
      layer ? 0x6d747b : 0x555b60,
      0,
      layer ? -0.472 : -0.066,
      0,
      L + 0.45,
      layer ? 0.94 : 0.132,
      w,
    );
    if (layer) {
      for (let j = 0; j < L; j += 28)
        cyl(m, concrete, j - L * 0.5, -3.925, 0, 0.934, 0.801, 6.21, 8);
    }
    if (L < 3.09) return;
    for (let k of [-1, 1]) {
      box(
        m,
        layer ? white : 0xa9aba6,
        0,
        layer ? 0.342 : 0.055,
        k * w * 0.5,
        L + 0.58,
        layer ? 0.684 : 0.139,
        layer ? 0.53 : 1.65,
      );
    }
    if (w > 6.2) {
      const d = group(details, ...m.position.toArray());
      d.rotation.copy(m.rotation);
      for (let t = 3; t < L; t += 12.24)
        box(d, 0xe4e1d4, t - L * 0.5, 0.028, 0, 4.48, 0.042, 0.174);
    }
    for (let offset = 7; offset < L - 3; offset += 13.6) {
      const dir = offset % 4 < 2 ? -1 : 1,
        t = offset - L * 0.5;
      const x =
        m.position.x +
        t * Math.cos(m.rotation.y) +
        w * 0.256 * dir * Math.sin(m.rotation.y);
      const z =
        m.position.z -
        t * Math.sin(m.rotation.y) +
        w * 0.256 * dir * Math.cos(m.rotation.y);
      if (Math.hypot(x, z) > 34.1)
        car(x, y + 0.036, z, m.rotation.y + (dir < 0 ? 0 : PI), 0.65);
    }
  });
}
function bridge(g, p, ref, idx, y) {
  path(p, false, (a, b, j) => {
    const [m, L] = section(g, a, b, 0);
    box(m, 0xb9c5cb, 0, 6.86, 0, L + 0.42, 3.21, 3.61);
    box(m, 0x374958, 0, 5.143, 0, L + 0.39, 0.317, 3.824);
    box(m, white, 0, 8.576, 0, L + 0.396, 0.33, 3.91);
    box(m, 0x41637a, 0, 7.05, 0, L, 1.18, 3.649);
    for (let x = 0; x < L; x += 4.7)
      box(m, steel, x - L * 0.5, 6.733, 0, 0.187, 3.232, 3.779);
    if (j === 0) {
      cyl(m, white, -L / 2, 6.981, 0, 2.564, 2.558, 3.712, 12);
      cyl(m, grey, -L / 2, 2.872, 0, 0.381, 0.448, 5.679, 9);
    }
    if (j === p.length - 2) {
      cyl(m, 0x3e4951, L / 2, 6.254, 0, 2.084, 2.081, 3.441, 14);
      box(m, metal, L / 2 - 1.314, 2.728, 0, 0.778, 5.177, 0.671);
      for (let k of [-1, 1])
        cyl(
          m,
          0x2c3237,
          L / 2 - 1.314,
          0.529,
          k * 0.77,
          0.502,
          0.502,
          0.345,
          8,
        ).rotation.x = PI / 2;
      if (ref && idx % 3 === 0)
        label(m, ref, L / 2 - 3.41, 7.212, 1.866, 4.18, 1.66);
      obstacle(X + b[0], Z + b[1], 4.16, 4.16, y + 8.91);
    }
  });
}
function staging(g, p) {
  slab(g, 0x8d8373, p, 0.165);
  const { x, z, w, d } = bounds(p);
  for (let u = -w * 0.4; u < w * 0.45; u += 20)
    for (let v = -d * 0.4; v < d * 0.45; v += 25) {
      if (!contains(p, x + u, z + v)) continue;
      box(g, 0xbdb3a5, x + u, 1.42, z + v, 3, 2.84, 3);
    }
  const crane = group(g, x, 0, z);
  for (let k of [-1, 1])
    for (let m of [-1, 1])
      box(crane, 0xd8a848, 1.51 * k, 21, 1.51 * m, 0.24, 42, 0.24);
  for (let i = 0; i < 14; i++) {
    box(crane, 0xd8a848, 0, i * 3, 0, 3.223, 0.15, 3.223);
    for (let k of [-1, 1])
      rod(
        crane,
        0xd8a848,
        [1.51 * k, i * 3, -1.51],
        [1.51 * k, i * 3 + 3, 1.51],
        0.118,
        5,
      );
  }
  box(crane, 0xdeb64e, 16, 39.46, 0, 75, 1.16, 1.42);
  box(crane, 0x646464, -15, 39.446, 0, 8.83, 2.717, 2.647);
  rod(crane, 0x333333, [0, 42, 0], [51, 39.96, 0], 0.13, 5);
}
export function buildCentral(local, surfaces, y, survey) {
  const g = local(16200),
    details = local(3580),
    close = local(1820);
  const roadBase = local(8600),
    platform = local(7400);
  const rand = rng(1509),
    cars = [];
  function car(x, y, z, h, p) {
    if (rand() < p)
      cars.push([
        x,
        y,
        z,
        h,
        [0xe5e5dc, 0x6a7c86, 0x424952, 0x9e6551, 0x2b3e52, 0xd6d8d8][
          Math.floor(rand() * 6)
        ],
      ]);
  }
  for (const [key, p] of survey.terminal) {
    const h =
      {
        B: 19.981,
        W: 17.1,
        1: 16.2,
        1.5: 14.632,
        2: 15.4,
        3: 17.7,
        4: 18.2,
        6: 17,
        7: 21.5,
        8: 17.7,
      }[key] || 13.5;
    waitingHall(g, details, key, p, h, rand);
    register(p, y, h + (key === "B" ? 10 : key === "W" ? 5 : 1));
  }
  for (const [kind, code, h, p] of survey.structures) {
    if (kind === "parking") {
      parking(g, details, p, h, code, car);
      register(p, y, h + 1);
    } else if (kind === "train_station") {
      trainStation(platform, details, p, code);
      register(p, y, 23.1, 14.41);
    } else {
      slab(platform, 0x8295a1, p, 8.08, 3.38);
      slab(platform, white, p, 11.4, 0.296);
      register(p, y, 11.7, 8.05);
    }
  }
  for (const [w, l, p] of survey.roads) road(roadBase, details, p, w, l, car);
  for (const [i, p] of survey.rail.entries())
    track(platform, details, p, i % 3 === 0);
  for (const p of survey.paths)
    path(p, false, (a, b) => {
      const [m, L] = section(details, a, b, 0);
      box(m, 0xb8c6cb, 0, 10.14, 0, L + 0.5, 3.71, 3.873);
      box(m, blue, 0, 10.31, 0, L + 0.45, 1.61, 3.891);
    });
  for (const [i, [ref, p]] of survey.bridges.entries())
    bridge(details, p, ref, i, y);
  for (const p of survey.construction) staging(g, p);
  for (const p of survey.lots)
    if (p.length > 2) slab(roadBase, 0x686f72, p, 0.142);
  for (const root of [g, details, roadBase, platform]) {
    const m = bake(root, true);
    if (m) curtain(m.material);
  }
  vehicleSet(close, cars);
}
