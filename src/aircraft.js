import * as T from "three";
import {
  group,
  mesh,
  cyl,
  rod,
  face,
  box,
  sphere,
  bake,
  texture,
  sign,
} from "./mesh.js";
const white = 0xe7ecf1,
  light = 0xb7c4d0,
  dark = 0x19222c,
  glass = 0x132638,
  silver = 0x82909f;
export const stairPos = (a) => [
  a.x + a.dia / 2 + 0.86,
  -830 + a.door + 1 + a.deck * 1.38,
];
function stairs(g, a) {
  const y = a.deck,
    n = Math.ceil(y / 0.17),
    x = -a.dia / 2 - 0.86,
    z = -a.door;
  const s = group(g, x, 0, z);
  box(s, white, 0, y - 0.09, 0, 1.6, 0.18, 2.1);
  for (let i = 1; i <= n; i++) {
    const d = 1 + ((n - i + 0.5) * y * 1.38) / n;
    box(s, 0x71818b, 0, (y * i) / n - 0.085, -d, 1.47, 0.17, (y * 1.38) / n);
    box(s, 0xffb832, 0, (y * i) / n, -d - 0.1, 1.49, 0.019, 0.04);
  }
  for (const k of [-1, 1]) {
    const a = k * 0.75;
    const l = 1 + y * 1.38;
    face(s, white, [
      [a, y - 1, -1],
      [a, y + 0.2, -1],
      [a, 0.22, -l],
      [a, 0.04, -l],
      [a, 0.045, -l + 1],
    ]);
    for (let i = 0; i <= 5; i++) {
      let d = i / 5;
      rod(
        s,
        light,
        [a, d * y, -l + (l - 1) * d],
        [a, 1 + d * y, -l + (l - 1) * d],
        0.035,
      );
    }
    for (const h of [0.52, 1])
      rod(s, 0xffad16, [a, h, -l], [a, y + h, -1], 0.044);
    box(s, white, a, y + 0.45, 0, 0.06, 0.91, 2);
    rod(s, 0xffad16, [a, y + 1, -1], [a, y + 1, 1], 0.045);
    for (const j of [-0.7, 0.7]) {
      box(s, silver, a, y * 0.5, j, 0.08, y, 0.09);
      cyl(s, dark, a, 0.22, j, 0.22, 0.22, 0.18).rotation.z = Math.PI / 2;
    }
    rod(s, silver, [a, 0.4, 0.7], [a, y - 0.22, -0.7], 0.06);
  }
  bake(s);
  return s;
}
function fuselage(g, a, simple) {
  const L = a.len,
    r = a.dia / 2,
    cy = a.deck + 0.31,
    stretch = a.i === 4 ? 1.16 : 1;
  const profile = [
    [-0.5, 0.032, -0.26],
    [-0.498, 0.16, -0.24],
    [-0.491, 0.34, -0.2],
    [-0.48, 0.51, -0.16],
    [-0.465, 0.65, -0.12],
    [-0.453, 0.73, -0.078],
    [-0.436, 0.84, 0.01],
    [-0.41, 0.944, 0.018],
    [-0.38, 0.99, 0],
    [-0.34, 1, 0],
    [0.265, 1, 0],
    [0.31, 0.957, 0.045],
    [0.35, 0.84, 0.155],
    [0.392, 0.666, 0.31],
    [0.441, 0.447, 0.51],
    [0.49, 0.147, 0.74],
    [0.5, 0.055, 0.8],
  ];
  const n = simple ? 16 : 64;
  const pts = [],
    indices = [],
    uv = [];
  for (let i = 0; i < profile.length; i++) {
    const [z, k, o] = profile[i];
    for (let j = 0; j <= n; j++) {
      const t = (j / n - 0.5) * 2 * Math.PI;
      pts.push(
        r * k * Math.sin(t),
        cy + r * (o + stretch * k * Math.cos(t)),
        L * z,
      );
      uv.push(0.5 + z, 1 - j / n);
      if (i && j) {
        let b = i * (n + 1) + j;
        indices.push(b - n - 2, b - 1, b, b - n - 2, b, b - n - 1);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  if (simple) {
    mesh(g, geo, white);
    return;
  }
  const ink = "#" + a.color.toString(16).padStart(6, "0");
  const map = texture(4096, 1024, (c, w, h) => {
    c.fillStyle = "#f6f8fb";
    c.fillRect(0, 0, w, h);
    for (let side of [-1, 1]) {
      c.save();
      c.translate(0, 512);
      // Work with the nose at the left; mirror lettering on the starboard side.
      c.scale(1, side);
      c.fillStyle = ink;
      c.beginPath();
      c.moveTo(0, 513);
      c.bezierCurveTo(350, 345, 1150, 366, 1740, 354);
      c.bezierCurveTo(2700, 343, 3220, 265, 3680, -100);
      c.lineTo(w, -100);
      c.lineTo(w, 512);
      c.lineTo(0, 512);
      c.fill();
      c.strokeStyle = "#efa93d";
      c.lineWidth = 7;
      c.stroke();
      c.fillStyle = "#ccd6e0";
      c.fillRect(0, 382, w, 130);
      c.strokeStyle = "#74899733";
      c.lineWidth = 1;
      for (let x = 0; x < w; x += (0.92 * w) / L) {
        c.beginPath();
        c.moveTo(x, -255);
        c.lineTo(x, 420);
        c.stroke();
      }
      const doors = [
        0.5 - a.door / L,
        ...(a.i < 2 ? [0.462, 0.49] : [0.31, 0.565, 0.718]),
        0.79,
      ];
      function windowAt(x, y, b, d, corner, fill, stroke) {
        c.beginPath();
        c.roundRect(x - b / 2, y - d / 2, b, d, corner);
        c.fillStyle = fill;
        c.fill();
        c.strokeStyle = stroke;
        c.lineWidth = 2.4;
        c.stroke();
      }
      for (const row of a.i === 4 ? [0, -119] : [0]) {
        for (let x = 0.16; x < 0.796; x += 0.77 / L)
          if (doors.every((v) => Math.abs(v - x) * L > 0.88)) {
            windowAt(
              x * w,
              224 + row,
              (0.335 * w) / L,
              (66 / a.dia) * 2.2,
              10,
              "#192b3c",
              "#97a7b6",
            );
          }
        for (const d of doors) {
          const doorH = (2.02 * 161) / (r * stretch),
            dw = (1.08 * w) / L;
          windowAt(d * w, 207 + row, dw, doorH, 10, "#ecf0f4", "#697d8a");
          windowAt(
            d * w,
            191 + row,
            (0.23 * w) / L,
            36 / r,
            5,
            "#12293b",
            "#718796",
          );
          c.fillStyle = "#72808b";
          c.fillRect(d * w - dw * 0.34, 218 + row, dw * 0.36, 3);
          c.fillStyle = "#c33d26";
          c.fillRect(d * w - dw * 0.34, 211 + row, dw * 0.31, 2);
        }
      }
      c.fillStyle = ink;
      c.font = "italic 900 " + (a.i === 4 ? 49 : 66) + "px Arial";
      c.save();
      c.translate(0.176 * w, a.i === 4 ? 45 : 163);
      if (side === 1) {
        c.translate(w * 0.23, 0);
        c.scale(-1, 1);
      }
      c.scale((w * 0.23) / c.measureText(a.airline).width, 1);
      c.fillText(a.airline, 0, 0);
      c.restore();
      c.fillStyle = "#102331";
      c.beginPath();
      c.moveTo(0.041 * w, -2);
      c.lineTo(0.055 * w, -2);
      c.lineTo(0.083 * w, 176);
      c.lineTo(0.082 * w, 209);
      c.lineTo(0.054 * w, 169);
      c.lineTo(0.041 * w, -2);
      c.fill();
      c.strokeStyle = a.i === 3 ? "#253549" : "#c7d3dc";
      c.lineWidth = 5;
      for (const [x, y, X, Y] of [
        [0.035, 4, 0.061, 4],
        [0.039, 96, 0.076, 96],
        [0.049, 149, 0.079, 148],
      ]) {
        c.beginPath();
        c.moveTo(x * w, y);
        c.lineTo(X * w, Y);
        c.stroke();
      }
      c.restore();
    }
  });
  mesh(
    g,
    geo,
    new T.MeshStandardMaterial({ map, side: T.DoubleSide, roughness: 0.39 }),
  );
}
export function aircraft(parent, a, simple = false) {
  const flaps = [],
    fans = [];
  const g = group(parent),
    b = group(g),
    L = a.len,
    r = a.dia / 2,
    H = a.deck + 0.31,
    span = a.span / 2;
  fuselage(b, a, simple);
  const tailY = H + 1.18 * r;
  for (const k of [-1, 1]) {
    const profile = [
      [0.265, tailY],
      [0.361, tailY + 0.17 * (a.height - tailY)],
      [0.456, a.height],
      [0.502, a.height - 0.13],
      [0.47, tailY],
    ];
    if (k === 1)
      for (let i = 0; i < profile.length - 1; i++) {
        const [z0, y0] = profile[i],
          [z1, y1] = profile[i + 1];
        face(b, a.color, [
          [-0.11, y0, z0 * L],
          [0.11, y0, z0 * L],
          [0.11, y1, z1 * L],
          [-0.11, y1, z1 * L],
        ]);
      }
    face(
      b,
      a.color,
      profile.map(([z, y]) => [k * 0.11, y, z * L]),
    );
    for (let j = 0; j < 3; j++) {
      const h = a.height - tailY,
        d = 0.35 + j * 0.16;
      face(b, j === 2 ? 0xffb132 : white, [
        [k * 0.12, tailY + d * h, L * (0.34 + d * 0.112)],
        [k * 0.12, tailY + (d + 0.058) * h, L * (0.35 + d * 0.112)],
        [k * 0.12, tailY + (d + 0.18) * h, 0.487 * L],
        [k * 0.12, tailY + (d + 0.152) * h, 0.487 * L],
      ]);
    }
    function wing(x0, y, z, width, chord, sweep, rise, thick) {
      const section = (t, i) => [
        k * (x0 + t * width),
        y + rise * t - (i ? thick * (1 - 0.8 * t) : 0),
        z + sweep * t,
      ];
      const p = [];
      for (let i = 0; i < 2; i++) {
        let a = section(0, i),
          b = section(1, i);
        const row = [
          a,
          b,
          [b[0], b[1], b[2] + chord * 0.19],
          [
            k * (x0 + width * 0.32),
            y + rise * 0.32 - (i ? thick * 0.7 : 0),
            z + chord * 1.01,
          ],
          [a[0], a[1], z + chord],
        ];
        face(bdy, i ? light : white, row);
        p.push(row);
      }
      for (let i = 0; i < 4; i++)
        face(bdy, i === 0 ? silver : light, [
          p[0][i],
          p[1][i],
          p[1][i + 1],
          p[0][i + 1],
        ]);
    }
    const bdy = b;
    wing(
      0.2,
      H - 0.46 * r,
      -L * 0.155,
      span - 0.2,
      L * 0.298,
      L * 0.263,
      span * 0.085,
      r * 0.405,
    );
    wing(
      0,
      H + 0.52 * r,
      L * 0.321,
      span * 0.343,
      L * 0.135,
      L * 0.103,
      span * 0.051,
      r * 0.135,
    );
    const tip = H - 0.46 * r + span * 0.085;
    if (!simple) {
      // leading-edge slats, spoiler breaks and flap-track fairings
      const w0 = H - 0.46 * r;
      for (let i = 0; i < 5; i++) {
        let u = 0.14 + i * 0.158,
          v = u + 0.154;
        function panel(t, offset) {
          return [
            k * (0.2 + t * (span - 0.2)),
            w0 + span * 0.085 * t + 0.016,
            L * (-0.155 + 0.263 * t + offset),
          ];
        }
        face(b, 0xa8b5c3, [
          panel(u, 0.006),
          panel(v, 0.006),
          panel(v, 0.014),
          panel(u, 0.014),
        ]);
        rod(b, 0x708193, panel(u, 0.012), panel(u, 0.17 - 0.128 * u), 0.017, 5);
      }
      for (const [from, to] of [
        [0.155, 0.32],
        [0.33, 0.52],
        [0.53, 0.7],
      ]) {
        const flap = group(g, 0, w0, L * 0.144);
        const at = (t, d) => [
          k * (0.2 + t * (span - 0.2)),
          span * 0.085 * t - 0.06,
          L * (Math.max(0, t - 0.32) * 0.026 + d),
        ];
        face(flap, light, [
          at(from, 0),
          at(to, 0),
          at(to, 0.039),
          at(from, 0.039),
        ]);
        flap.visible = false;
        flaps.push(flap);
      }
      for (let t of [0.28, 0.43, 0.58, 0.72]) {
        sphere(
          b,
          0xa4b0bc,
          k * t * span,
          w0 + span * 0.085 * t - r * 0.32,
          L * (0.098 + 0.048 * t),
          r * 0.093,
          r * 0.103,
          L * 0.077,
        );
      }
    }
    if (a.i !== 2)
      face(b, a.color, [
        [k * span, tip, 0.108 * L],
        [k * (span + 0.6), tip + 2.15, 0.156 * L],
        [k * (span + 0.6), tip + 2.15, 0.168 * L],
        [k * span, tip, 0.164 * L],
      ]);
    sphere(b, k < 0 ? 0xff2812 : 0x17ca5d, k * span, tip, 0.112 * L, 0.105);
    for (const factor of a.i === 4 ? [0.325, 0.63] : [0.36]) {
      const R = a.engine,
        x = k * span * factor,
        y = R + 0.56 + (factor - 0.33) * span * 0.09,
        z = L * (-0.117 + (factor - 0.36) * 0.28);
      const engine = group(b, x, y, z);
      box(engine, light, 0, R * 0.97, 0.56 * R, 0.33 * R, R * 0.98, 2.48 * R);
      function tube(c, z, front, back, len) {
        const m = cyl(
          engine,
          c,
          0,
          0,
          z * R,
          front * R,
          back * R,
          len * R,
          simple ? 14 : 48,
        );
        m.rotation.x = -Math.PI / 2;
      }
      tube(a.color, 0, 0.99, 0.94, 2.16);
      tube(silver, -1.1, 0.964, 1, 0.18);
      tube(dark, -1.197, 0.879, 0.89, 0.018);
      tube(0x4b5359, 1.22, 0.76, 0.57, 0.98);
      tube(dark, 1.77, 0.57, 0.15, 0.81);
      if (!simple) {
        const fan = group(g, x, y, z);
        fans.push(fan);
        for (let i = 0; i < 28; i++) {
          const fin = group(fan);
          fin.rotation.z = (Math.PI * i) / 14;
          face(fin, 0x374454, [
            [0.1 * R, 0.08 * R, -1.21 * R],
            [0.21 * R, 0.82 * R, -1.21 * R],
            [0.07 * R, 0.84 * R, -1.21 * R],
            [-0.04 * R, 0.25 * R, -1.21 * R],
          ]);
        }
        bake(fan);
        sphere(
          engine,
          0x151a21,
          0,
          0,
          -1.22 * R,
          0.255 * R,
          0.255 * R,
          0.33 * R,
        );
      }
    }
  }
  bake(b, !simple);
  const gear = group(g);
  for (const k of [-1, 0, 1, ...(a.i === 4 ? [-2, 2] : [])]) {
    const x = k === 0 ? 0 : Math.abs(k) === 2 ? k * 1.1 : span * 0.188 * k,
      z = k ? L * (Math.abs(k) === 2 ? 0.114 : 0.064) : -L * 0.366;
    const R = k ? (a.i < 2 ? 0.55 : 0.68) : 0.415;
    cyl(gear, light, x, H * 0.41, z, 0.136, 0.157, H * 0.82);
    rod(
      gear,
      silver,
      [x, 0.71, z],
      [x, H * 0.75, z + (k ? -1.4 : 1.35)],
      0.082,
    );
    for (const dz of k && a.i >= 2 ? [-0.8, 0.8] : [0])
      for (const j of [-1, 1]) {
        cyl(
          gear,
          0x1d222b,
          x + 0.27 * j,
          R,
          z + dz,
          R,
          R,
          0.423,
          20,
        ).rotation.z = Math.PI / 2;
        cyl(
          gear,
          silver,
          x + 0.49 * j,
          R,
          z + dz,
          R * 0.54,
          R * 0.54,
          0.044,
          12,
        ).rotation.z = Math.PI / 2;
      }
  }
  bake(gear, !simple);
  if (!simple) {
    g.position.set(a.x, 3, a.z);
    g.rotation.y = Math.PI;
  }
  return {
    g,
    gear,
    stairs: simple ? null : stairs(g, a),
    configure(gearPos, flapPos, angle) {
      gear.position.y = a.deck * (1 - gearPos);
      gear.visible = gearPos > 0.07;
      for (const flap of flaps) {
        flap.visible = flapPos > 0.03;
        flap.rotation.x = 0.215 * flapPos;
        flap.scale.z = flapPos / 3;
      }
      for (const fan of fans) fan.rotation.z = angle;
    },
  };
}
