import { rollingMaterial, noseGuard } from "./aircraft-undercarriage.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { stencils } from "./aircraft-skin.js";
import { passengerWindows, cutout, flightWindows } from "./aircraft-windows.js";
import { wingFinish, nacelleFinish, spoiler } from "./aircraft-panels.js";
import { entry, stairTrim } from "./aircraft-entry.js";
import { aircraftLights } from "./aircraft-lights.js";
import { finishBatch, finishMaterial } from "./aircraft-finish.js";
import * as T from "three";
import {
  group,
  mesh,
  box,
  face,
  sphere,
  cyl,
  rod,
  texture,
  bake,
  rng,
} from "./mesh.js";

// Local coordinates in metres. Forward is -Z, port is -X, Y=0 is the tyre contact plane.
const PI = Math.PI,
  steel = 0xaab6c2,
  alloy = 0x677785,
  rubber = 0x1b2027,
  white = 0xe6ebef,
  amber = 0xfca912,
  graphite = 0x404850;
const details = [
  // Nose and fin scales, engine stations, door locations, accent, fleet ID
  [1, 0.94, [0.355], [0.462, 0.495, 0.798], 0xffb331, "N321PF"],
  [1.13, 1, [0.345], [0.458, 0.49, 0.801], 0x142d4c, "N738CR"],
  [0.96, 0.91, [0.361], [0.269, 0.618, 0.809], 0x54c8d8, "N789MD"],
  [1, 0.88, [0.363], [0.267, 0.615, 0.814], 0xf6a894, "N359SR"],
  [0.85, 1.06, [0.32, 0.62], [0.267, 0.462, 0.665, 0.813], 0xdab26b, "N388HZ"],
];
const tint = (c) => "#" + c.toString(16).padStart(6, "0");
const mix = (a, b, t) => a + (b - a) * t;
const curve = (table, x) => {
  let i = 1;
  while (i < table.length - 1 && x > table[i][0]) i++;
  const p = table[i - 1],
    q = table[i];
  return p
    .slice(1)
    .map((v, k) =>
      mix(v, q[k + 1], Math.min(1, Math.max(0, (x - p[0]) / (q[0] - p[0])))),
    );
};
export const stairPos = (a) => [
  a.x + a.dia / 2 + 0.86,
  a.z + a.door + 1 + a.deck * 1.38,
];
function strip(parent, color, A, B) {
  for (let i = 1; i < A.length; i++)
    face(parent, color, [A[i - 1], A[i], B[i], B[i - 1]]);
}
function grid(rows, cols, point, flip = false) {
  const pts = [],
    indices = [],
    uv = [];
  for (let i = 0; i <= rows; i++)
    for (let j = 0; j <= cols; j++) {
      const [x, y, z, u = j / cols, v = i / rows] = point(i, j);
      pts.push(x, y, z);
      uv.push(u, v);
      if (i && j) {
        const b = i * (cols + 1) + j;
        if (!flip)
          indices.push(b - cols - 2, b - 1, b, b - cols - 2, b, b - cols - 1);
        else
          indices.push(b - cols - 2, b, b - 1, b - cols - 2, b - cols - 1, b);
      }
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
// A cylindrical nacelle, tyre or spinner, with a shaped axial profile.
function revolve(parent, color, stations, n = 36, change) {
  return mesh(
    parent,
    grid(stations.length - 1, n, (i, j) => {
      const [z, r] = stations[i],
        t = (j * 2 * PI) / n,
        x = Math.sin(t) * r,
        y = Math.cos(t) * r;
      return change ? change(x, y, z, t, i) : [x, y, z];
    }),
    color,
  );
}
function gradient(c, x, y, X, Y, colors) {
  const g = c.createLinearGradient(x, y, X, Y);
  colors.forEach((v, i) => g?.addColorStop(i / (colors.length - 1), v));
  return g || colors[0];
}
function bodyShape(a) {
  const r = a.dia / 2,
    L = a.len,
    d = details[a.i][0] * r,
    H = a.deck + (a.i === 4 ? 0.77 : 0.31),
    tall = a.i === 4 ? 1.16 : 1;
  // Non-circular stations let the radome remain low while the flight deck rises.
  const nose = [
    [0, 0.001, -0.255, -0.256],
    [0.012, 0.099, -0.16, -0.345],
    [0.05, 0.202, -0.09, -0.446],
    [0.12, 0.31, 0.007, -0.548],
    [0.24, 0.424, 0.101, -0.632],
    [0.43, 0.55, 0.193, -0.714],
    [0.66, 0.679, 0.273, -0.802],
    [0.86, 0.757, 0.337, -0.87],
    [0.98, 0.795, 0.401, -0.902],
    [1.1, 0.831, 0.55, -0.928],
    [1.28, 0.878, 0.731, -0.959],
    [1.48, 0.915, 0.845, -0.982],
    [1.72, 0.949, 0.919, -0.994],
    [2.03, 0.975, 0.963, -1],
    [2.38, 0.992, 0.988, -1],
    [2.88, 1, 1, -1],
  ].map(([z, w, top, bottom]) => [z * d - L / 2, w, top, bottom]);
  // The 737 has a narrower, lower radome; the 787 and A350 have a
  // continuous rising crown, and the A380 cockpit sits between two decks.
  for (let i = 0; i < nose.length; i++) {
    const station = nose[i],
      s = (station[0] + L * 0.5) / d;
    const weight = Math.exp(-s * s * 0.702);
    if (a.i === 1) {
      station[1] *= 1 - 0.114 * weight;
      station[2] -= 0.094 * weight;
      station[3] -= 0.094 * weight;
    }
    if (a.i === 2 || a.i === 3) {
      const smooth = [
        0, 0, 0, 0, 0.026, 0.077, 0.115, 0.125, 0.119, 0.077, 0.036, 0.022,
        0.017, 0.006, 0, 0,
      ];
      station[2] += smooth[i] * (a.i === 2 ? 1 : 0.81);
      station[1] *= 1 - 0.045 * weight;
    }
    if (a.i === 4) {
      station[2] -= [
        0, 0, 0.015, 0.04, 0.051, 0.072, 0.079, 0.059, 0.046, 0.033, 0.015, 0,
        0, 0, 0, 0,
      ][i];
      station[1] *= 1 + 0.048 * weight;
    }
  }
  const stations = [
    ...nose.flatMap((pt, j) => {
      if (j === nose.length - 1) return [pt];
      // Monotonic Hermite tangents smooth the specular path from radome to roof.
      const next = nose[j + 1],
        prev = nose[Math.max(0, j - 1)],
        after = nose[Math.min(nose.length - 1, j + 2)];
      const span = next[0] - pt[0];
      function interpolate(t) {
        return [
          mix(pt[0], next[0], t),
          ...pt.slice(1).map((v, k) => {
            const col = k + 1,
              s = next[col];
            const tangent = (p, q, r) =>
              (q[col] - p[col]) * (r[col] - q[col]) <= 0
                ? 0
                : (r[col] - p[col]) / (r[0] - p[0]);
            const m0 = j === 0 ? s - v : tangent(prev, pt, next) * span,
              m1 = tangent(pt, next, after) * span;
            return (
              mix(v, s, t * t * (3 - 2 * t)) +
              t * (1 - t) * ((1 - t) * m0 - t * m1)
            );
          }),
        ];
      }
      return [pt, interpolate(1 / 3), interpolate(2 / 3)];
    }),
    ...[
      [0.23, 1, 1, -1],
      [0.269, 0.99, 1, -0.965],
      [0.302, 0.955, 1, -0.868],
      [0.334, 0.892, 0.996, -0.738],
      [0.368, 0.785, 0.992, -0.54],
      [0.406, 0.62, 0.97, -0.21],
      [0.446, 0.407, 0.936, 0.142],
      [0.477, 0.23, 0.897, 0.438],
      [0.5, 0.088, 0.818, 0.637],
    ].map(([z, ...q]) => [z * L, ...q]),
  ];
  function xyz(z, t, offset = 0) {
    const [w, high, low] = curve(stations, z);
    return [
      (r * w + offset) * Math.sin(t),
      H +
        (r * tall * (high + low)) / 2 +
        ((r * tall * (high - low)) / 2 + offset) * Math.cos(t),
      z,
    ];
  }
  return { stations, xyz, r, L, H, d, tall };
}
const liveries = new Map();
function paint(a, { r, L, d, tall }) {
  if (liveries.has(a.i)) return liveries.get(a.i);
  const random = rng(96 + a.i),
    [, , , doors, accent, id] = details[a.i],
    ink = tint(a.color),
    trim = tint(accent);
  const map = texture(4096, 1024, (c, w, h) => {
    c.fillStyle = "#f6f8fb";
    c.fillRect(0, 0, w, h);
    for (const side of [-1, 1]) {
      c.save();
      c.translate(0, 512);
      c.scale(1, side);
      c.beginPath();
      c.rect(0, 0, w, 512);
      c.clip();
      c.fillStyle = gradient(c, 0, 0, 0, 512, [
        "#f3f6ff",
        "#ffffff",
        "#f3f6fb",
        "#d5dce1",
        "#a6b4be",
      ]);
      c.fillRect(0, 0, w, h);
      function stroke(points, color, width) {
        c.beginPath();
        for (const [x, y] of points) c.lineTo(x, y);
        c.strokeStyle = color;
        c.lineWidth = width;
        c.stroke();
      }
      function panel(x, y, b, h, R, fill, edge, l = 1) {
        c.beginPath();
        c.roundRect(x - b / 2, y - h / 2, b, h, R);
        if (fill) {
          c.fillStyle = fill;
          c.fill();
        }
        if (edge) {
          c.strokeStyle = edge;
          c.lineWidth = l;
          c.stroke();
        }
      }
      function text(str, x, y, size, width, color, bold = 600, italic = "") {
        c.save();
        c.font = italic + " " + bold + " " + size + "px Arial";
        c.textAlign = "left";
        c.fillStyle = color;
        c.translate(x, y);
        if (side > 0) {
          c.translate(width, 0);
          c.scale(-1, 1);
        }
        c.scale(width / Math.max(1, c.measureText(str).width), 1);
        c.fillText(str, 0, 0);
        c.restore();
      }
      // Tail sweep and belly colour wrap around the underside of the aircraft.
      c.fillStyle = ink;
      c.beginPath();
      c.moveTo(0, 524);
      c.bezierCurveTo(0.23 * w, 272, 0.42 * w, 424, 0.65 * w, 318);
      c.bezierCurveTo(0.77 * w, 275, 0.785 * w, 260, 0.888 * w, -30);
      c.lineTo(w, -30);
      c.lineTo(w, 530);
      c.lineTo(0, 530);
      c.fill();
      c.strokeStyle = trim;
      c.lineWidth = [6, 12, 9, 5, 9][a.i];
      c.stroke();
      c.beginPath();
      c.moveTo(0.53 * w, 390);
      c.quadraticCurveTo(0.75 * w, 345, 0.959 * w, -50);
      c.strokeStyle = "#ffffff32";
      c.lineWidth = 28;
      c.stroke();
      for (let x = 0.16 * w; x < 0.9 * w; x += (0.92 * w) / L)
        stroke(
          [
            [x, 14],
            [x, 493],
          ],
          "#31476323",
          0.75,
        );
      for (const y of [66, 272, 307, 442])
        stroke(
          [
            [0.125 * w, y],
            [0.839 * w, y],
          ],
          "#31476320",
          0.9,
        );
      const noseAt = (d / L) * w;
      for (let j = 0; j < 11; j++)
        stroke(
          [
            [0.08 * noseAt, j * 51],
            [0.64 * noseAt, j * 51],
          ],
          "#757e8b78",
          0.84,
        );
      stroke(
        [
          [0.655 * noseAt, 0],
          [0.655 * noseAt, 512],
        ],
        "#2f425c99",
        1.7,
      );
      stroke(
        [
          [0.66 * noseAt, 0],
          [0.66 * noseAt, 512],
        ],
        "#ecf3f8",
        2,
      );
      const doorList = [0.5 - a.door / L, ...doors];
      const unit = 163 / (r * tall);
      for (const row of a.i === 4 ? [0, -2.56 * unit] : [0]) {
        const windowY = 256 - 0.88 * unit + row;
        const pane = gradient(
          c,
          0,
          windowY - 0.22 * unit,
          0,
          windowY + 0.22 * unit,
          ["#425d72", "#172536", "#0b1722", "#203445"],
        );
        for (
          let x = doorList[0] + 1.24 / L;
          x < doors.at(-1);
          x += [0.762, 0.795, 0.829, 0.868, 0.824][a.i] / L
        ) {
          if (doorList.some((v) => Math.abs(v - x) * L < 0.79)) continue;
          const ww = ([0.244, 0.239, 0.295, 0.286, 0.28][a.i] * w) / L,
            hh = (a.i === 2 ? 0.476 : 0.365) * unit;
          panel(
            x * w,
            windowY,
            ww + 0.55,
            hh + 0.55,
            ww * 0.54,
            "#f7f9fc",
            "#98a2aa",
            0.72,
          );
          panel(x * w, windowY, ww, hh, ww * 0.48, pane, "#4d5c6c", 1.2);
          if (random() > 0.8)
            panel(x * w, windowY - hh * 0.24, ww - 2, hh * 0.4, 4, "#82919c");
          stroke(
            [
              [x * w - ww * 0.32, windowY - hh * 0.25],
              [x * w + ww * 0.32, windowY - hh * 0.25],
            ],
            "#b8dcfc55",
            1,
          );
        }
        for (const [di, x] of doorList.entries()) {
          const emergency = a.i < 2 && (di === 1 || di === 2),
            dh = (emergency ? 1.24 : 2.02) * unit,
            dw = ((emergency ? 0.73 : 1.03) * w) / L;
          const top = 256 - (emergency ? 1.36 : 1.72) * unit + row;
          const X = x * w,
            Y = top + dh / 2;
          panel(X, Y, dw + 3, dh + 4, 11, "#e9eef2", "#e9eef2", 2);
          panel(X, Y, dw, dh, 10, "#edf2f6", "#536479", 2.3);
          panel(
            X,
            Y - 0.181 * dh,
            0.24 * dw,
            0.195 * dh,
            6,
            "#213648",
            "#a5afb4",
            2.2,
          );
          panel(
            X + 0.095 * dw,
            Y + 0.05 * dh,
            0.415 * dw,
            0.044 * dh,
            3,
            "#7b878e",
            "#546777",
          );
          stroke(
            [
              [X - 0.17 * dw, Y + 0.12 * dh],
              [X - 0.17 * dw, Y - 0.008 * dh],
              [X + 0.311 * dw, Y - 0.008 * dh],
            ],
            "#b83129",
            1.55,
          );
          text(
            "EXIT",
            X - 0.13 * dw,
            top + 0.117 * dh,
            8,
            0.28 * dw,
            "#b51514",
          );
          for (const j of [-1, 1])
            panel(X + j * dw * 0.62, Y, dw * 0.12, 0.043 * dh, 1, "#a1adb9");
        }
      }
      const titleStart = doorList[0] + 1.05 / L;
      const titleY = a.i === 4 ? 103 : 256 - 1.49 * unit;
      text(
        a.airline,
        titleStart * w,
        titleY,
        [63, 59, 49, 48, 39][a.i],
        w * (a.i < 2 ? 0.243 : 0.151),
        ink,
        850,
        a.i === 0 || a.i === 2 ? "italic" : "",
      );
      text(
        a.brand + "  " + a.name.toUpperCase(),
        (doorList[0] - 1.86 / L) * w,
        265,
        13,
        (1.15 * w) / L,
        "#455d70",
        700,
      );
      text(id, 0.736 * w, 273, 19, (1.84 * w) / L, "#132331", 600);
      text("SKYPORT", 0.722 * w, 144, 12, (1.29 * w) / L, "#4c5566", 500);
      if (side > 0)
        for (const x of [0.285, 0.684]) {
          panel(
            x * w,
            351,
            (1.94 * w) / L,
            1.42 * unit,
            7,
            null,
            "#586a7999",
            2,
          );
          for (let i = -2; i <= 2; i++)
            panel(
              x * w + (i * 0.29 * w) / L,
              351 + 0.44 * unit,
              (0.11 * w) / L,
              0.044 * unit,
              1,
              "#485362",
            );
        }
      stencils(c, a, w, L, d, side);
      cutout(c, a, w, d, L);
      c.restore();
    }
  });
  const material = new T.MeshStandardMaterial({
    map,
    roughness: 0.321,
    metalness: 0.133,
    side: T.DoubleSide,
  });
  liveries.set(a.i, material);
  return material;
}
function fuselage(g, a, simple) {
  const shape = bodyShape(a),
    { L, H, r, tall, xyz, stations } = shape;
  const n = simple ? 14 : 96;
  const loft = simple
    ? stations.filter((p, i) => i >= stations.length - 10 || i % 6 === 0)
    : stations;
  const skin = paint(a, shape);
  if (!simple) shape.doorSlot = new T.Vector3(1, a.deck + 1.016, -a.door);

  const skinMesh = mesh(
    g,
    grid(loft.length - 1, n, (i, j) => [
      ...xyz(loft[i][0], (j / n - 0.5) * 2 * PI),
      0.5 + loft[i][0] / L,
      1 - j / n,
    ]),
    simple
      ? skin
      : finishMaterial(skin.clone(), shape, "paint", shape.doorSlot),
  );
  if (!simple) skinMesh.material.alphaTest = 0.5;
  // The one-millimetre radome tip approximates a pole. Orient its normals
  // forward to prevent a radial crease from the extremely small first ring.
  const normals = skinMesh.geometry.attributes.normal;
  for (let j = 0; j <= n; j++) normals.setXYZ(j, 0, 0, -1);
  const left = new T.Vector3(),
    right = new T.Vector3();
  for (let i = 1; i < loft.length; i++) {
    let first = i * (n + 1),
      last = first + n;
    left.fromBufferAttribute(normals, first);
    right.fromBufferAttribute(normals, last);
    left.add(right).normalize();
    normals.setXYZ(first, left.x, left.y, left.z);
    normals.setXYZ(last, left.x, left.y, left.z);
  }
  if (!simple) {
    flightWindows(g, a, shape);
    passengerWindows(g, a, shape, details[a.i][3]);
    const contour = [
      [-0.18, 0.57, -0.578],
      [-0.14, 0.801, -0.612],
      [-0.084, 1.046, -0.612],
      [0.028, 1.083, -0.588],
      [0.11, 1.061, -0.615],
      [0.155, 0.87, -0.608],
      [0.208, 0.414, -0.591],
    ];
    for (const k of [-1, 1]) {
      mesh(
        g,
        grid(contour.length - 1, 12, (i, j) => {
          const [z, w, y] = contour[i],
            theta = (PI * j) / 12;
          return [
            k * r * w * Math.sin(theta),
            H + r * (y + 0.39 * Math.cos(theta)),
            z * L,
          ];
        }),
        a.color,
      );
    }
    const aft = group(g, 0, H + r * tall * 0.727, L * 0.5);
    revolve(
      aft,
      steel,
      [
        [-0.08, r * 0.09],
        [0, r * 0.083],
        [0.02, r * 0.071],
      ],
      20,
    );
    revolve(
      aft,
      rubber,
      [
        [0, r * 0.071],
        [0.019, 0.003],
      ],
      20,
    );
    for (const z of [-0.29, -0.185, 0.14]) {
      const h = H + r * tall;
      face(g, white, [
        [-0.024, h - 0.08, z * L],
        [-0.024, h + 0.28, z * L + 0.115],
        [-0.024, h + 0.28, z * L + 0.21],
        [-0.024, h - 0.08, z * L + 0.32],
      ]);
    }
    sphere(g, white, 0, H + r * tall - 0.09, L * 0.108, 0.48, 0.24, 1.03);
    sphere(g, 0xbe2e21, 0, H + r * tall + 0.026, L * -0.057, 0.08, 0.06, 0.11);
    sphere(g, 0xca352c, 0, H - r * tall - 0.025, L * -0.094, 0.074, 0.06, 0.11);
    for (const k of [-1, 1])
      for (const s of [1.3, 1.5]) {
        const p = xyz(-L / 2 + s * shape.d, k * 1.84);
        rod(g, steel, p, [p[0] + k * 0.091, p[1], p[2] - 0.158], 0.024);
      }
  }
  return shape;
}
function fin(g, a, { H, r, tall, L }, simple) {
  const base = H + r * tall * 0.85;
  const height = a.height - base,
    width = r * 0.108;
  const tip = 0.494 - [0, 0.014, 0.022, 0.012, 0.015][a.i],
    lead = tip - 0.0545 * details[a.i][1];
  const sections = [
    [0, 0.259, 0.474, 0.59],
    [0.116, 0.326, 0.48, 0.88],
    [0.23, 0.347, 0.482, 0.97],
    [0.94, lead - 0.008, tip, 0.4],
    [1, lead, tip - 0.003, 0.265],
  ];
  function at(t, f, k, off = 0) {
    const [z0, z1, w] = curve(sections, t);
    return [
      k * (w * width * (0.27 + 0.73 * Math.sin(Math.pow(f, 0.75) * PI)) + off),
      base + t * height,
      L * mix(z0, z1, f),
    ];
  }
  const count = simple ? 4 : 10;
  for (const k of [-1, 1]) {
    mesh(
      g,
      grid(sections.length - 1, count, (i, j) =>
        at(sections[i][0], j / count, k),
      ),
      a.color,
    );
    if (!simple) {
      const mark = (color, t0, t1, f0, f1, angle, off = 0.018) => {
        const point = (s, t) =>
          at(mix(t0, t1, t) + angle * s, mix(f0, f1, s), k, off);
        mesh(
          g,
          grid(16, 6, (i, j) => point(i / 16, j / 6)),
          color,
        );
      };
      mark(0xbcc4cc, 0.16, 0.174, 0, 0.98, 0);
      mark(0x304353, 0.17, 0.976, 0.703, 0.711, 0);
      mark(0xa0acbb, 0.95, 0.978, 0.055, 0.96, -0.003);
      mark(details[a.i][4], 0.393, 0.47, 0.08, 0.8, 0.321);
      mark(0xffffff, 0.532, 0.604, 0.08, 0.796, 0.278);
      mark(0xf8f8ea, 0.678, 0.751, 0.08, 0.762, 0.235);
      mark(0xffffff, 0.592, 0.617, 0.285, 0.656, -0.192, 0.028);
      for (let j = 0; j < 4; j++) {
        const p = at(0.66 + j * 0.071, 1, k);
        rod(g, graphite, p, [p[0], p[1], p[2] + 0.19], 0.012);
      }
    }
  }
  for (let f of [0, 1])
    strip(
      g,
      a.color,
      sections.map(([t]) => at(t, f, -1)),
      sections.map(([t]) => at(t, f, 1)),
    );
  strip(
    g,
    a.color,
    Array.from({ length: count + 1 }, (_, i) => at(1, i / count, 1)),
    Array.from({ length: count + 1 }, (_, i) => at(1, i / count, -1)),
  );
}
function wing(g, animation, a, body, k, simple, tail = false) {
  const { H, r, L } = body,
    half = a.span * 0.5;
  // Nominal span includes the outward cant of each winglet and tip lamp.
  const cant = [0.025, 0.033, 0, 0.038, 0][a.i];
  const span = tail
    ? half * [0.35, 0.36, 0.33, 0.335, 0.378][a.i]
    : (half - (cant ? 0.034 : 0.079)) / (1 + cant);
  const y = tail ? H + r * 0.58 : H - r * 0.515;
  const wingRise = [0.074, 0.092, 0.137, 0.11, 0.073][a.i];
  // Stations give span fraction, leading / trailing edge, dihedral and thickness.
  const stations = tail
    ? [
        [0, 0.306, 0.45, 0, 1],
        [0.17, 0.321, 0.454, 0.024, 0.89],
        [0.89, 0.422, 0.473, 0.156, 0.382],
        [1, 0.445, 0.471, 0.17, 0.19],
      ]
    : [
        [0, -0.151, 0.134, 0, 1],
        [0.13, -0.133, 0.136, 0, 0.927],
        [0.344, -0.079, 0.133, wingRise * 0.22, 0.643],
        [0.56, -0.022, 0.143, wingRise * 0.45, 0.435],
        [0.815, 0.048, 0.161, wingRise * 0.726, 0.235],
        [0.934, 0.081, 0.166, wingRise * 0.876, 0.159],
        [
          1,
          [0.11, 0.103, 0.162, 0.111, 0.102][a.i],
          [0.16, 0.156, 0.194, 0.166, 0.152][a.i],
          wingRise + 0.003,
          0.082,
        ],
      ];
  function point(t, u, dir = 1, offset = 0) {
    const [z0, z1, h, b] = curve(stations, t);
    const thick = (tail ? 0.15 : 0.355) * r * b;
    // Closed trailing edge polynomial for a symmetric airfoil, with a slight camber.
    const foil =
      2.5 *
      (0.2969 * Math.sqrt(u) -
        0.126 * u -
        0.3516 * u * u +
        0.2843 * u ** 3 -
        0.1036 * u ** 4);
    const Y = y + span * h + thick * (dir * foil + 0.101 * Math.sin(PI * u));
    return [k * t * span, Y + dir * offset, L * mix(z0, z1, u)];
  }
  const u = simple
    ? [0, 0.14, 0.47, 1]
    : [
        0, 0.003, 0.008, 0.02, 0.04, 0.062, 0.1, 0.16, 0.22, 0.29, 0.39, 0.51,
        0.65, 0.76, 0.85, 0.945, 1,
      ];
  for (const dir of [-1, 1])
    mesh(
      g,
      grid(
        stations.length - 1,
        u.length - 1,
        (i, j) => [
          ...point(stations[i][0], u[j], dir),
          stations[i][0],
          1 - u[j],
        ],
        dir * k === 1,
      ),
      dir > 0 ? (!simple && !tail ? wingFinish(body, k) : 0xd6dee3) : 0xb5c0ca,
    );
  if (simple) return;
  function emboss(col, t0, t1, u0, u1, dir = 1, off = 0.012, n = 10, m = 1) {
    mesh(
      g,
      grid(n, m, (i, j) =>
        point(mix(t0, t1, i / n), mix(u0, u1, j / m), dir, off),
      ),
      col,
    );
  }
  for (const dir of [-1, 1]) {
    for (let i = 0; i < stations.length - 1; i++) {
      const t0 = stations[i][0],
        t1 = stations[i + 1][0];
      emboss(0x9eaeb9, t0, t1, 0, 0.043, dir, 0.008, 1, 6);
      emboss(0x697985, t0, t1, 0.047, 0.051, dir, 0.016, 1);
      emboss(0x748492, t0, t1, 0.716, 0.72, dir, 0.012, 1);
    }
  }
  if (tail) {
    for (let t = 0.175; t < 1; t += 0.148)
      emboss(steel, t, t + 0.006, 0.15, 0.98);
    return;
  }
  // Slats, spoiler panels and demarcation of movable surfaces.
  for (const [n, t] of [
    0.15, 0.235, 0.343, 0.458, 0.56, 0.655, 0.746, 0.817, 0.875, 0.938, 0.994,
  ].entries()) {
    if (n < 7) {
      const p = [0.235, 0.343, 0.458, 0.56, 0.655, 0.746, 0.817][n];
      emboss(
        n % 2 ? 0xc1cbd5 : 0xc8d2dc,
        t + 0.002,
        p - 0.001,
        0.542,
        0.709,
        1,
        0.014,
        5,
        5,
      );
      emboss(0x65747e, t, p, 0.538, 0.543, 1, 0.02);
      if (n < 6)
        animation.spoilers.push(
          spoiler(animation.parent, k, point, t + 0.002, p - 0.002),
        );
    }
    emboss(0x788994, t, t + 0.0011, 0.01, 0.985, 1, 0.018, 1, 24);
  }
  // Registration stencil, fuel filler caps and the evacuation walkway.
  const stencil = texture(768, 256, (c) => {
    c.fillStyle = "#4f5e68";
    c.font = "bold 160px Arial";
    c.textAlign = "center";
    c.fillText(details[a.i][5], 384, 192);
  });
  const signAt = point(0.697, 0.297, 1, 0.025);
  const label = mesh(
    g,
    new T.PlaneGeometry(a.len * 0.073, a.len * 0.023),
    new T.MeshBasicMaterial({
      map: stencil,
      transparent: true,
      depthWrite: false,
      opacity: 0.87,
    }),
    ...signAt,
  );
  label.rotation.order = "YXZ";
  label.rotation.x = -PI / 2;
  label.rotation.y = -k * 0.345 + (k === 1 ? 0 : PI);
  label.rotateY(-wingRise * 0.94);
  label.castShadow = false;
  for (const t of [0.221, 0.286, 0.398, 0.472]) {
    const pos = point(t, 0.399, 1, 0.018);
    cyl(g, 0x74818c, ...pos, 0.107, 0.107, 0.009, 16);
    cyl(g, 0xd6dce3, pos[0], pos[1] + 0.007, pos[2], 0.092, 0.092, 0.007, 16);
  }
  for (const t of [0.16, 0.344, 0.56, 0.815, 0.934]) {
    for (let i = 0; i < 9; i++)
      emboss(
        0x77858b,
        t + 0.006,
        t + 0.009,
        0.191 + i * 0.038,
        0.195 + i * 0.038,
        1,
        0.021,
      );
  }
  for (const t of [0.22, 0.344, 0.507, 0.664]) {
    const p = point(t, 0.86, -1);
    sphere(
      g,
      0xc8d2dd,
      p[0],
      p[1] - 0.112,
      p[2] + 0.022 * L,
      r * 0.07,
      r * 0.071,
      L * (0.071 - t * 0.034),
    );
  }
  for (const [from, to] of [
    [0.155, 0.337],
    [0.342, 0.505],
    [0.51, 0.657],
    [0.66, 0.744],
  ]) {
    const p0 = point(from, 0.992, -1),
      p1 = point(to, 0.992, -1);
    const dl = L * (0.062 - 0.047 * from);
    const panel = group(animation.parent, ...p0);
    const p = (f, x) =>
      p1.map(
        (v, i) => f * (v - p0[i]) + (i === 2 ? x * dl * (1 - f * 0.23) : 0),
      );
    const hull = [p(0, 0), p(1, 0), p(1, 1), p(0, 1)];
    face(panel, 0xb6c3cb, hull);
    for (let i of [0, 1]) rod(panel, steel, p(i, 0), p(i, 1), 0.016, 5);
    bake(panel);
    animation.flaps.push(panel);
    panel.visible = false;
  }
  const [x, Y, z] = point(1, 0);
  const tipY = Y;
  if (a.i !== 2) {
    // Sharklet, blended winglet, curved tip and split wingtip fence respectively.
    const winglets = [
      [
        [0, 0, 0.11, 0.16],
        [0.016, 0.37, 0.115, 0.165],
        [0.025, 2.11, 0.157, 0.169],
      ],
      [
        [0, 0, 0.103, 0.156],
        [0.018, 0.44, 0.109, 0.158],
        [0.033, 2.49, 0.151, 0.164],
      ],
      null,
      [
        [0, 0, 0.111, 0.166],
        [0.016, 0.42, 0.119, 0.169],
        [0.031, 1.22, 0.137, 0.174],
        [0.038, 2.64, 0.171, 0.178],
      ],
      [
        [0, -1.05, 0.134, 0.145],
        [0, 0, 0.103, 0.152],
        [0, 1.35, 0.131, 0.149],
      ],
    ][a.i];
    for (let i = 1; i < winglets.length; i++) {
      const q = (j, f) => [
        x * (1 + winglets[j][0]),
        tipY + winglets[j][1],
        L * mix(winglets[j][2], winglets[j][3], f),
      ];
      face(g, a.color, [q(i - 1, 0), q(i - 1, 1), q(i, 1), q(i, 0)]);
      rod(g, 0xbbc7ce, q(i - 1, 0), q(i, 0), 0.034);
      rod(g, a.color, q(i - 1, 1), q(i, 1), 0.017);
    }
  }
  sphere(g, k === -1 ? 0xfe1d11 : 0x1de261, x, tipY, z, 0.079, 0.064, 0.13);
  for (let i = 0; i < 4; i++) {
    const p = point(0.889 + i * 0.027, 1);
    rod(g, graphite, p, [p[0], p[1], p[2] + 0.17], 0.011);
  }
  return point;
}
function nacelle(g, animation, a, k, simple, t, wingPoint) {
  const R = a.engine,
    span = a.span / 2,
    x = k * span * t,
    y = R + [0.48, 0.39, 0.64, 0.69, 0.74][a.i] + (t - 0.33) * span * 0.088;
  const z = a.len * (-0.116 + (t - 0.36) * 0.283);
  const body = group(g, x, y, z);
  body.scale.setScalar(R);
  const n = simple ? 12 : 64;
  function shape(X, Y, Z, theta, i) {
    if (a.i === 1 && Y < -0.66) Y = -0.66 + (Y + 0.66) * 0.51;
    if (a.i === 2 && Z > 1.1) Z += 0.148 * (0.5 + 0.5 * Math.cos(16 * theta));
    return [X, Y, Z];
  }
  const top = wingPoint
    ? wingPoint(t, 0.23, -1)
    : [x, y + 1.65 * R, z + 1.9 * R];
  // The pylon follows the lower airfoil surface. Its crown must never
  // project above the wing, even on the small 737 with flattened inlets.
  const intercept = wingPoint ? wingPoint(t, 0.032, -1) : top;
  const edgeZ = (intercept[2] - z) / R;
  const baseH = (top[1] - y) / R;
  const capH = (intercept[1] - y) / R;
  const sections = [
    [-0.68, 0.98, 0.81, 0.018],
    [-0.31, 1.034, 0.82, 0.084],
    [edgeZ * 0.7, Math.min(1.095, capH - 0.04), 0.843, 0.123],
    [edgeZ, capH - 0.005, 0.795, 0.134],
    [edgeZ + 0.38, baseH + 0.025, 0.77, 0.125],
    [(top[2] - z) / R, baseH + 0.038, 0.77, 0.116],
    [(top[2] - z) / R + 0.74, baseH + 0.023, baseH - 0.14, 0.053],
  ];
  for (const side of [-1, 1]) {
    const point = (i, high) => [
      side * sections[i][3],
      sections[i][high ? 1 : 2],
      sections[i][0],
    ];
    for (let i = 1; i < sections.length; i++) {
      face(body, steel, [
        point(i - 1, 1),
        point(i, 1),
        point(i, 0),
        point(i - 1, 0),
      ]);
    }
  }
  for (const row of [1, 2])
    strip(
      body,
      steel,
      sections.map((p) => [p[3], p[row], p[0]]),
      sections.map((p) => [-p[3], p[row], p[0]]),
    );
  revolve(
    body,
    simple ? a.color : nacelleFinish(a, animation.shape),
    [
      [-1.18, 0.956],
      [-1.02, 0.99],
      [-0.754, 1.008],
      [0.47, 0.996],
      [0.823, 0.954],
      [1.13, 0.865],
    ],
    n,
    (x, y, z, theta, i) => [
      ...shape(x, y, z, theta, i),
      theta / (2 * PI),
      (z + 1.18) / 2.31,
    ],
  );
  revolve(
    body,
    0xcad1d8,
    [
      [-1.18, 0.956],
      [-1.242, 0.913],
      [-1.25, 0.876],
      [-1.235, 0.843],
      [-1.181, 0.817],
    ],
    n,
    shape,
  );
  revolve(
    body,
    0x2d363e,
    [
      [-1.182, 0.817],
      [-1.045, 0.799],
      [-0.77, 0.816],
      [-0.621, 0.829],
    ],
    n,
    shape,
  );
  revolve(
    body,
    rubber,
    [
      [-0.609, 0.86],
      [-0.61, 0.001],
    ],
    n,
    shape,
  );
  revolve(
    body,
    0x35414c,
    [
      [1.13, 0.865],
      [1.13, 0.63],
      [0.773, 0.619],
    ],
    n,
    shape,
  );
  revolve(
    body,
    0x555c61,
    [
      [0.784, 0.672],
      [1.27, 0.644],
      [1.65, 0.532],
      [1.68, 0.47],
    ],
    n,
  );
  revolve(
    body,
    0x181d25,
    [
      [1.674, 0.495],
      [1.637, 0.012],
    ],
    n,
  );
  revolve(
    body,
    0x494e51,
    [
      [1.258, 0.383],
      [1.71, 0.348],
      [2.13, 0.124],
      [2.17, 0.018],
    ],
    n,
  );
  if (simple) return;
  for (const [z, r] of [
    [-1.168, 0.962],
    [-0.749, 1.012],
    [0.432, 1.003],
    [0.812, 0.96],
  ])
    revolve(
      body,
      graphite,
      [
        [z, r],
        [z + 0.012, r],
      ],
      n,
      shape,
    );
  for (let i of [-1, 1]) {
    box(body, 0x44545f, i * 1.003, 0, -0.159, 0.009, 0.015, 1.17);
    box(body, steel, i * 1.001, 0.036, -0.239, 0.01, 0.036, 0.14);
  }
  const fan = group(animation.parent, x, y, z);
  fan.scale.setScalar(R);
  fan.name = k < 0 ? "engineLeft" : "engineRight";
  animation.fans.push(fan);
  const blades = [24, 26, 18, 22, 24][a.i];
  for (let i = 0; i < blades; i++) {
    const fin = group(fan);
    fin.rotation.z = (i * PI * 2) / blades;
    function at(v, t) {
      const d = 0.152 + 0.675 * v,
        bend = 0.35 * v * v - 0.33 * v + t * ((2 * PI) / blades) * 1.075;
      return shape(
        d * Math.sin(bend),
        d * Math.cos(bend),
        -0.73 + 0.103 * t + 0.05 * v,
      );
    }
    mesh(
      fin,
      grid(6, 2, (i, j) => at(i / 6, j / 2)),
      0x34404b,
    );
    mesh(
      fin,
      grid(6, 1, (i, j) => at(i / 6, j * 0.067)),
      0x90989c,
    );
  }
  revolve(
    fan,
    0x151b20,
    [
      [-1.012, 0.008],
      [-0.97, 0.094],
      [-0.85, 0.168],
      [-0.685, 0.211],
    ],
    24,
  );
  function swirl(f, d) {
    const r = 0.03 + 0.135 * f,
      t = PI * 2.4 * f;
    return [
      Math.sin(t) * (r + d),
      Math.cos(t) * (r + d),
      curve(
        [
          [0, -1.025],
          [0.094, -0.984],
          [0.168, -0.864],
        ],
        r + d,
      )[0],
    ];
  }
  mesh(
    fan,
    grid(24, 1, (i, j) => swirl(i / 24, j * 0.013)),
    white,
  );
  bake(fan);
}
function wheel(parent, x, y, z, R, w, simple) {
  const base = group(parent, x, y, z);
  base.rotation.y = PI / 2;
  base.scale.set(R, R, w);
  if (simple) {
    revolve(
      base,
      rubber,
      [
        [-0.5, 0.06],
        [-0.5, 1],
        [0.5, 1],
        [0.5, 0.06],
      ],
      12,
    );
    return;
  }
  revolve(
    base,
    0x191e25,
    [
      [-0.41, 0.461],
      [-0.5, 0.57],
      [-0.52, 0.71],
      [-0.48, 0.857],
      [-0.386, 0.972],
      [-0.32, 1],
      [0.32, 1],
      [0.386, 0.972],
      [0.48, 0.857],
      [0.52, 0.71],
      [0.5, 0.57],
      [0.41, 0.461],
    ],
    40,
  );
  for (let dz of [-0.25, -0.08, 0.08, 0.25])
    revolve(
      base,
      0x0b1018,
      [
        [dz - 0.018, 1.002],
        [dz + 0.018, 1.002],
      ],
      40,
    );
  const k = Math.sign(x);
  // Balance mark, bead ridges and valve stem turn about the axle, while
  // the fork and braking assembly stay fixed to the gear leg.
  box(base, 0xb18b55, 0, 0.723, k * 0.519, 0.038, 0.097, 0.016);
  box(base, 0x9398a5, 0.041, 0.724, k * 0.521, 0.018, 0.095, 0.014);
  rod(
    base,
    0x777c7f,
    [0.076, 0.392, k * 0.463],
    [0.086, 0.391, k * 0.572],
    0.016,
    7,
  );
  for (const v of [0.77, 0.812])
    revolve(
      base,
      0x2e343b,
      [
        [k * 0.511, v],
        [k * 0.508, v + 0.014],
      ],
      26,
    );
  revolve(
    base,
    0x8798a6,
    [
      [k * 0.398, 0.53],
      [k * 0.494, 0.498],
      [k * 0.5, 0.39],
      [k * 0.436, 0.34],
      [k * 0.431, 0],
    ],
    40,
  );
  revolve(
    base,
    0xd2d9de,
    [
      [k * 0.408, 0.188],
      [k * 0.54, 0.164],
      [k * 0.555, 0],
    ],
    24,
  );
  revolve(
    base,
    0x646e77,
    [
      [0.518 * k, 0.143],
      [0.562 * k, 0.136],
      [0.576 * k, 0.084],
    ],
    20,
  );
  revolve(
    base,
    0xafbec7,
    [
      [0.568 * k, 0.081],
      [0.585 * k, 0.078],
      [0.592 * k, 0.023],
    ],
    18,
  );
  for (let s of [-1, 1])
    box(base, 0x393c3d, s * 0.103, 0.012, k * 0.563, 0.019, 0.029, 0.034);
  for (let i = 0; i < 9; i++) {
    const angle = (i * PI * 2) / 9;
    const hubBolt = group(
      base,
      0.394 * Math.sin(angle + 0.233),
      0.394 * Math.cos(angle + 0.233),
      k * 0.466,
    );
    cyl(hubBolt, 0x4d585e, 0, 0, 0, 0.022, 0.022, 0.046, 7).rotation.x =
      PI * 0.5;
    cyl(hubBolt, 0xbcc3ca, 0, 0, k * 0.024, 0.016, 0.016, 0.021, 6).rotation.x =
      PI * 0.5;

    if (i % 2 === 0)
      cyl(
        base,
        0x394451,
        0.212 * Math.sin(angle),
        0.212 * Math.cos(angle),
        k * 0.449,
        0.021,
        0.021,
        0.057,
        6,
      ).rotation.x = PI / 2;
    cyl(
      base,
      0x253039,
      0.312 * Math.sin(angle),
      0.312 * Math.cos(angle),
      k * 0.454,
      0.064,
      0.064,
      0.042,
      10,
    ).rotation.x = PI * 0.5;
  }
}
function landingGear(g, a, simple, shape, lights) {
  const gear = group(g),
    legs = [],
    bogies = [];
  const { H, r, L } = shape;
  for (const k of [-1, 0, 1, ...(a.i === 4 ? [-2, 2] : [])]) {
    const main = k !== 0,
      inner = Math.abs(k) > 1;
    const x = main ? (inner ? k * 1.15 : a.span * 0.093 * k) : 0;
    const z = main
      ? L * (inner ? 0.116 : 0.066)
      : -L * 0.5 + [5.06, 5.07, 6.67, 6.64, 7.2][a.i];
    const radius = main ? (a.i < 2 ? 0.543 : 0.68) : 0.396;
    const track = main ? 0.326 : 0.241;
    const wheelWidth = main ? 0.458 : 0.326;
    const y = main ? H - 0.37 * r : H - 0.728 * r;
    const joint = group(gear, x, y, z),
      leg = group(joint, 0, -y, 0);
    legs.push({ joint, k, inner, height: y });
    const axles =
      main && a.i >= 2 ? (inner ? [-1.482, 0, 1.482] : [-0.773, 0.773]) : [0];
    cyl(leg, 0x929da5, 0, y * 0.606, 0, 0.13, 0.18, y * 0.89, 12);
    rod(
      leg,
      steel,
      [0, radius + 0.23, 0],
      [main ? -Math.sign(k) * 1.12 : 0, y, main ? 0 : -1.36],
      0.081,
    );
    if (axles.length > 1)
      rod(leg, alloy, [0, radius, axles[0]], [0, radius, axles.at(-1)], 0.162);
    for (const dz of axles) {
      rod(leg, alloy, [-track, radius, dz], [track, radius, dz], 0.139);
      const axle = group(leg, 0, radius, dz);
      for (const side of [-1, 1])
        wheel(axle, side * track, 0, 0, radius, wheelWidth, simple);
      if (!simple) {
        const rim = bake(axle);
        rollingMaterial(rim.material, radius);
        bogies.push({ axle, radius });
      }
    }
    if (!simple) {
      const h = y * 0.72;
      for (const side of [-1, 1]) {
        const x = side * 0.151;
        cyl(
          leg,
          0x3b4650,
          x,
          (h + radius) * 0.5,
          0.15,
          0.024,
          0.024,
          h - radius + 0.16,
          8,
        );
        rod(
          leg,
          steel,
          [x, radius + 0.101, 0.145],
          [x, radius + 0.163, 0.263],
          0.029,
        );
        const brakeHose = new T.CatmullRomCurve3([
          new T.Vector3(x, h + 0.12, 0.088),
          new T.Vector3(x + 0.034 * side, h + 0.003, 0.246),
          new T.Vector3(x + 0.036 * side, radius + 0.317, 0.347),
          new T.Vector3(x, radius + 0.079, 0.169),
          new T.Vector3(x + 0.04 * side, radius + 0.071, 0.078),
        ]);
        mesh(leg, new T.TubeGeometry(brakeHose, 15, 0.015, 5, false), graphite);
        rod(
          leg,
          0x49515d,
          [x, radius + 0.285, -0.088],
          [x, radius + 0.286, 0.118],
          0.038,
        );
        if (main)
          for (const dz of axles) {
            cyl(
              leg,
              0x323b43,
              side * 0.145,
              radius,
              dz,
              0.231,
              0.231,
              0.069,
              18,
            ).rotation.z = PI / 2;
            rod(
              leg,
              0x2c3034,
              [x, radius + 0.237, 0.083],
              [x, radius + 0.194, dz],
              0.018,
            );
          }
      }
      cyl(leg, white, 0, h + 0.084, 0, 0.198, 0.192, 0.58, 14);
      for (const dy of [-0.219, 0, 0.254]) {
        cyl(leg, alloy, 0, h + dy + 0.084, 0, 0.206, 0.208, 0.044, 14);
      }
      for (const j of [-1, 1]) {
        const side = j * 0.126;
        rod(leg, steel, [side, h - 0.14, 0], [side, h - 0.44, 0.32], 0.043);
        rod(
          leg,
          alloy,
          [side, h - 0.44, 0.32],
          [side, radius + 0.08, 0],
          0.046,
        );
        rod(leg, graphite, [side, h, -0.142], [side, radius, -0.12], 0.021);
      }
      if (main) {
        const sign = Math.sign(k);
        box(leg, 0xc5cdd3, sign * 0.285, h, 0.061, 0.035, 0.755, 0.583);
        rod(leg, alloy, [0, h, 0.034], [-sign * 0.478, h - 0.07, 0.469], 0.053);
      } else {
        noseGuard(leg, a, y, r, details[a.i][5].slice(1, 4));
        for (const side of [-1, 1]) {
          lights?.lamp(
            "taxiLight",
            [0.23 * side, h, z - 0.286],
            "warm",
            1.145,
            -1,
          );
          const lamp = group(leg, 0.23 * side, h, -0.15);
          revolve(
            lamp,
            alloy,
            [
              [-0.11, 0.098],
              [0.12, 0.085],
            ],
            12,
          );
          revolve(
            lamp,
            0xfff7cf,
            [
              [-0.11, 0.098],
              [-0.126, 0],
            ],
            12,
          );
        }
      }
    }
    bake(joint, !simple);
  }
  return { gear, legs, bogies };
}

let occlusion;
function shadow(g, x, z, w, d) {
  if (!occlusion) {
    const map = texture(128, 128, (c) => {
      const grad = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      for (const [t, alpha] of [
        [0, 0.68],
        [0.25, 0.47],
        [0.68, 0.135],
        [1, 0],
      ])
        grad?.addColorStop(t, "rgba(18,22,30," + alpha + ")");
      c.fillStyle = grad;
      c.fillRect(0, 0, 128, 128);
    });
    occlusion = new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
    });
  }
  const m = mesh(g, new T.PlaneGeometry(w, d), occlusion, x, 0.093, z);
  m.rotation.x = -PI / 2;
  m.castShadow = m.receiveShadow = false;
}
function stairs(g, a) {
  const y = a.deck,
    n = Math.ceil(y / 0.17),
    x = -a.dia * 0.5 - 0.86,
    z = -a.door;
  const s = group(g, x, 0, z),
    l = 1 + y * 1.38;
  const body = group(s);
  // 1L is open only while the stairs are docked. Its frame and the swung
  // door are part of the stair assembly and leave with ground equipment.
  const frame = group(body, 0.778, y, 0);
  entry(frame, a);
  stairTrim(body, a, n);
  // Galvanised mobile stairs: folding supports, independent chassis, handrails
  // and an upper platform that opens to port-side door 1L.
  box(body, white, 0, y - 0.084, 0, 1.684, 0.171, 2.136);
  box(body, 0x475969, 0, y + 0.004, 0, 1.63, 0.012, 2.1);
  for (let i = 1; i <= n; i++) {
    const d = 1 + ((n - i + 0.5) * y * 1.38) / n;
    box(
      body,
      0x626f7a,
      0,
      (y * i) / n - 0.082,
      -d,
      1.48,
      0.166,
      (y * 1.38) / n,
    );
    box(body, 0xbdc6cf, 0, (y * i) / n, -d, 1.482, 0.015, (y * 1.38) / n);
    box(body, amber, 0, (y * i) / n + 0.01, -d - 0.096, 1.488, 0.017, 0.051);
    for (let t = 0; t < 3; t++)
      box(
        body,
        graphite,
        0,
        (y * i) / n + 0.012,
        -d - 0.04 + t * 0.053,
        1.42,
        0.009,
        0.024,
      );
  }
  const chassis = 1 + y * 1.13;
  for (const k of [-1, 1]) {
    const side = k * 0.751;
    const X = side + k * 0.018;
    face(body, white, [
      [X, y - 0.53, -1],
      [X, y + 0.176, -1],
      [X, 0.22, -l],
      [X, 0.043, -l],
      [X, 0.043, -l + 0.7],
    ]);
    face(body, 0x617383, [
      [X + k * 0.015, y - 0.18, -1],
      [X + k * 0.015, y - 0.051, -1],
      [X + k * 0.015, 0.126, -l + 0.193],
      [X + k * 0.015, 0.06, -l + 0.313],
    ]);
    box(
      body,
      steel,
      k * 0.58,
      0.406,
      (1 - chassis) / 2,
      0.126,
      0.208,
      chassis + 1,
    );
    box(body, white, k * 0.637, 0.283, 0.2, 0.096, 0.243, 1.52);
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      rod(
        body,
        steel,
        [side, t * y, -l + (l - 1) * t],
        [side, 1.042 + t * y, -l + (l - 1) * t],
        0.031,
      );
      box(
        body,
        alloy,
        side,
        t * y + 0.129,
        -l + (l - 1) * t,
        0.094,
        0.182,
        0.086,
      );
    }
    for (const h of [0.56, 1.042]) {
      rod(body, h > 1 ? amber : steel, [side, h, -l], [side, y + h, -1], 0.039);
    }
    rod(body, amber, [side, 0.34, -l], [side, 1.042, -l], 0.04);
    for (const dz of [-0.647, 0.678]) {
      box(body, steel, side, y * 0.5, dz, 0.092, y - 0.36, 0.102);
    }
    for (const dz of [-0.673, 0.688, -chassis + 0.267])
      wheel(body, k * 0.62, 0.229, dz, 0.235, 0.182, true);
    rod(body, alloy, [side, 0.468, 0.712], [side, y - 0.227, -0.697], 0.046);
    rod(body, 0xc7cfd8, [side, 0.468, -0.697], [side, y - 0.227, 0.712], 0.046);
    rod(
      body,
      steel,
      [k * 0.54, 0.37, -0.276],
      [k * 0.54, y * 0.65, -1 - y * 0.451],
      0.087,
    );
    rod(
      body,
      graphite,
      [k * 0.54, 0.37, -0.276],
      [k * 0.54, y * 0.36, -0.838 - y * 0.257],
      0.119,
    );
    if (k < 0) {
      box(body, white, side, y + 0.385, 0, 0.059, 0.82, 2.015);
      rod(body, amber, [side, y + 1.042, -1], [side, y + 1.042, 1], 0.04);
      for (const dz of [-0.58, 0.162, 0.96])
        rod(body, steel, [side, y + 0.72, dz], [side, y + 1.042, dz], 0.041);
    } else {
      box(body, white, side, y + 0.315, -0.832, 0.059, 0.69, 0.314);
    }
    box(body, white, side, y + 0.318, 0.872, 0.059, 0.7, 0.249);
    box(body, steel, k * 0.59, 0.065, 0.967, 0.23, 0.109, 0.24);
  }
  box(body, white, 0, y + 0.427, 1.017, 1.59, 0.831, 0.07);
  rod(body, amber, [-0.75, y + 1.042, 1], [0.75, y + 1.042, 1], 0.041);
  for (const k of [-1, 1]) {
    rod(body, steel, [k * 0.74, y + 0.74, 1], [k * 0.74, y + 1.042, 1], 0.039);
    box(body, amber, k * 0.633, 0.45, 0.902, 0.162, 0.122, 0.194);
  }
  box(body, 0x47505a, 0, 0.399, -chassis + 0.219, 1.323, 0.167, 0.268);
  box(body, white, 0, 0.64, -1.41, 1.21, 0.479, 1.28);
  box(body, amber, 0, 0.678, -1.41, 1.22, 0.066, 1.29);
  const badge = texture(512, 164, (c) => {
    c.fillStyle = "#153146";
    c.fillRect(0, 0, 512, 164);
    c.fillStyle = "#ffc149";
    c.fillRect(0, 0, 16, 164);
    c.font = "bold 64px Arial";
    c.textAlign = "left";
    c.fillStyle = "white";
    c.fillText("SKYPORT", 50, 80);
    c.font = "bold 33px Arial";
    c.fillStyle = "#a2b6c9";
    c.fillText("SFO   /   STAND    0" + (a.i + 1), 52, 131);
  });
  mesh(
    body,
    new T.PlaneGeometry(1.655, 0.53),
    new T.MeshLambertMaterial({ map: badge }),
    -0.79,
    y + 0.375,
    0,
  ).rotation.y = -PI / 2;
  shadow(body, 0, -l * 0.39, 2.73, l + 3.5);
  finishBatch(body, { r: a.dia * 0.5, H: y, L: a.len }, "stairs");
  return s;
}
const parkedPrototypes = new Map();
export function aircraft(parent, a, simple = false) {
  if (simple && parkedPrototypes.has(a.i)) {
    const g = parkedPrototypes.get(a.i).clone();
    parent.add(g);
    return { g, gear: g.children.at(-1), stairs: null, configure() {} };
  }
  const g = group(parent),
    b = group(g);
  const animation = {
      parent: g,
      flaps: [],
      fans: [],
      spoilers: [],
      shape: null,
    },
    wingPairs = [];
  const shape = fuselage(b, a, simple);
  animation.shape = shape;
  const lights = simple ? null : aircraftLights(parent, g, shape);
  fin(b, a, shape, simple);
  for (const k of [-1, 1]) {
    const pivot = simple ? g : group(g, 0, a.deck, 0);
    const structure = simple ? b : group(pivot, 0, -a.deck, 0);
    animation.parent = simple ? g : group(pivot, 0, -a.deck, 0);
    const wingPoint = wing(structure, animation, a, shape, k, simple);
    wing(b, animation, a, shape, k, simple, true);
    for (const t of details[a.i][2])
      nacelle(structure, animation, a, k, simple, t, wingPoint);
    if (!simple) {
      const tip = wingPoint(1, 0);
      lights.lamp(
        "navLight",
        [tip[0] + k * 0.046, tip[1] + 0.025, tip[2] - 0.085],
        k < 0 ? "red" : "green",
        0.73,
        0,
        pivot,
      );
      lights.lamp(
        "strobe",
        [tip[0] + k * 0.078, tip[1] + 0.085, tip[2] + 0.23],
        "white",
        1.31,
        0,
        pivot,
      );
      const mount = wingPoint(0.18, 0);
      const inner = wingPoint(0.165, 0),
        outer = wingPoint(0.195, 0);
      const pod = group(structure, ...mount);
      pod.rotation.y = -Math.atan(
        (outer[2] - inner[2]) / (outer[0] - inner[0]),
      );
      sphere(pod, 0x687782, 0, -0.012, 0.014, 0.279, 0.089, 0.158);
      sphere(pod, 0x19262f, 0, -0.016, -0.065, 0.212, 0.078, 0.096);
      for (const j of [-1, 1]) {
        const x = j * 0.092;
        sphere(pod, steel, x, -0.014, -0.147, 0.065, 0.058, 0.021);
        sphere(pod, 0xc9dae7, x, -0.019, -0.158, 0.048, 0.041, 0.014);
        const p = new T.Vector3(x, -0.014, -0.193)
          .applyQuaternion(pod.quaternion)
          .add(pod.position);
        lights.lamp("landingLight", p.toArray(), "white", 1.49, -1, pivot);
      }
      finishBatch(structure, shape, "wing");
      wingPairs.push({ pivot, k });
    }
  }
  if (simple) bake(b, false);
  else finishBatch(b, shape, "tail");
  const { gear, legs, bogies } = landingGear(g, a, simple, shape, lights);
  if (simple) parkedPrototypes.set(a.i, g.clone());
  let ladder = null;
  if (!simple) {
    g.position.set(a.x, 3, a.z);
    g.rotation.y = PI;
    ladder = stairs(g, a);
  }
  // A single batched contact layer follows tyre and nacelle positions while
  // taxiing. Keep its plane level when the aircraft rotates on the ground.
  const contact = simple ? null : group(g);
  if (contact) {
    for (const k of [-1, 1])
      for (const t of details[a.i][2])
        shadow(
          contact,
          k * t * a.span * 0.5,
          a.len * (-0.116 + (t - 0.36) * 0.283),
          a.engine * 3.88,
          a.engine * 5.52,
        );
    for (const leg of legs) {
      const { x, z } = leg.joint.position;
      shadow(contact, x, z, 2.32, 3.52);
      for (let k of [-1, 1])
        shadow(
          contact,
          x + k * 0.293,
          z,
          0.863,
          leg.k && a.i > 1 ? 3.72 : 1.31,
        );
    }
    shadow(contact, 0, 0, a.dia * 2.801, a.len * 0.944);
    const parts = contact.children.map((m) => {
      m.updateMatrix();
      return m.geometry.applyMatrix4(m.matrix);
    });
    const merged = mergeGeometries(parts, false);
    contact.clear();
    const patch = mesh(contact, merged, occlusion);
    patch.castShadow = patch.receiveShadow = false;
    for (const geo of parts) geo.dispose();
  }
  let wheelTurn = 0,
    lastTick = 0,
    running = 0,
    wasGround = false;
  let wingAngle = 0,
    spoilerAngle = 0,
    previousAngle = 0;
  // Update the open-door cutout before the renderer uploads the uniform.
  if (ladder) {
    const skin = b.children.find((child) => child.isMesh && child.material.map);
    skin.onBeforeRender = () => {
      shape.doorSlot.x = ladder.visible ? 1 : 0;
    };
  }
  return {
    g,
    gear,
    stairs: ladder,
    configure(gearPos, flapPos, angle, f) {
      // Approximate elastic wing loading. Move both pylons and the deployed flaps
      // with the wing about its root. These visual controls do not change physics.
      const load = f && !f.ground ? T.MathUtils.clamp(f.load, -0.7, 2.3) : 0;
      const target = load * [0.028, 0.026, 0.058, 0.051, 0.038][a.i];
      wingAngle = f ? mix(wingAngle, target, 0.095) : 0;
      for (const { pivot, k } of wingPairs) pivot.rotation.z = k * wingAngle;
      gear.visible = gearPos > 0.025;
      if (contact) {
        const pitch = f?.pitch || 0;
        contact.visible = !f || f.ground;
        contact.rotation.x = -pitch;
        contact.position.set(
          0,
          a.deck * (1 - Math.cos(pitch)),
          a.deck * Math.sin(pitch),
        );
      }
      if (f) {
        const tick = f.simTime || 0,
          dt = Math.max(0, Math.min(0.62, tick - lastTick));
        if (tick < lastTick) {
          wheelTurn = 0;
          running = 0;
          wasGround = false;
        }
        lastTick = tick;
        if (f.ground) running = f.speed || 0;
        else if (!wasGround)
          running = Math.max(0, running - dt * (gearPos < 0.968 ? 35 : 4.5));
        wasGround = f.ground;
        wheelTurn += running * dt;
      } else {
        lastTick = wheelTurn = running = 0;
        wasGround = false;
      }
      for (const { axle, radius } of bogies)
        axle.rotation.x = -(wheelTurn / radius) % (2 * PI);

      for (const { joint, k, height } of legs) {
        const t = 1 - gearPos;
        joint.rotation.y =
          !k && f?.ground
            ? -(f.steering || 0) * Math.min(0.921, 4 / Math.max(1, f.speed))
            : 0;
        joint.rotation.z = k ? -Math.sign(k) * t * 1.425 : 0;
        joint.rotation.x = k ? 0 : -t * 1.51;
        joint.position.y = height + t * 0.392;
      }
      for (const flap of animation.flaps) {
        flap.visible = flapPos > 0.035;
        flap.rotation.x = flapPos * 0.227;
        flap.scale.z = flapPos / 3;
      }
      const delta = (angle - previousAngle + 2 * PI) % (2 * PI);
      previousAngle = angle;
      const systems = f?.systems;
      const spoilerTarget = systems?.spoilers ? (f.ground ? 0.976 : 0.545) : 0;
      spoilerAngle = f ? mix(spoilerAngle, spoilerTarget, 0.162) : 0;
      for (const { panel, axle, k } of animation.spoilers) {
        const assist =
          f && !f.ground ? Math.max(0, (f.rollRate || 0) * k) * 0.71 : 0;
        const deflection = spoilerAngle + assist;
        panel.visible = deflection > 0.022;
        panel.quaternion.setFromAxisAngle(axle, -deflection);
      }
      for (const fan of animation.fans) {
        const progress =
          fan.name === "engineLeft" ? systems?.spoolLeft : systems?.spoolRight;
        const enabled = systems?.[fan.name] !== false;
        const scale = progress ?? (enabled ? 1 : 0);
        fan.rotation.z = f
          ? (fan.rotation.z + delta * scale) % (PI * 2)
          : angle;
      }
      lights?.update(f);
    },
  };
}
