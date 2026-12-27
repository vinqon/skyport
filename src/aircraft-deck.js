// Mechanical trim uses the cockpit camera's eye-centred coordinates in metres.
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  group,
  V,
  box,
  rod,
  sphere,
  mesh,
  bake,
  cyl,
  texture,
  rng,
} from "./mesh.js";

const rubber = 0x13191d,
  graphite = 0x232c36,
  panel = 0x49596a,
  vinyl = 0x212b34,
  edging = 0x657486,
  alloy = 0x929c9e,
  seam = 0x45515d,
  ivory = 0xd9d5be,
  dark = 0x0e151c,
  cushion = 0x465460,
  trim = 0x3d4854;
const PI = Math.PI;
const forms = new Map();
export function pad(g, col, x, y, z, w, h, d, r = 0.008) {
  const key = [w, h, d, r].join("/");
  if (!forms.has(key)) forms.set(key, new RoundedBoxGeometry(w, h, d, 1, r));
  return mesh(g, forms.get(key), col, x, y, z);
}
function hose(parent, c, path, r = 0.006) {
  const curve = new T.CatmullRomCurve3(path.map((p) => V(...p)));
  return mesh(
    parent,
    new T.TubeGeometry(curve, path.length * 3, r, 8, false),
    c,
  );
}
function bolt(g, x, y, z, r = 0.0054) {
  const bolt = cyl(g, alloy, x, y, z, r, r, 0.003, 12);
  bolt.rotation.x = PI / 2;
  box(g, dark, x, y, z + 0.00169, r * 1.44, r * 0.268, 0.00062).rotation.z =
    x * 16 + y * 36;
}
function line(g, col, path, r = 0.0018) {
  for (let i = 1; i < path.length; i++) rod(g, col, path[i - 1], path[i], r, 5);
}
function seat(g, k, x) {
  const seat = group(g, x, -0.8, 0.049);
  pad(seat, trim, 0, -0.053, 0, 0.482, 0.138, 0.651, 0.039);
  pad(seat, cushion, 0, 0.034, -0.016, 0.435, 0.091, 0.558, 0.042);
  const back = group(seat, 0, 0.35, 0.229);
  back.rotation.x = 0.087;
  pad(back, trim, 0, 0.026, 0.065, 0.466, 0.795, 0.134, 0.056);
  pad(back, cushion, 0, 0.093, -0.009, 0.349, 0.638, 0.134, 0.054);
  for (let row = 0; row < 6; row++) {
    const y = row * 0.079 - 0.091;
    pad(back, 0x566372, 0, y, -0.073, 0.314, 0.079, 0.037, 0.018);
    line(
      back,
      seam,
      [
        [-0.127, y - 0.031, -0.092],
        [0.127, y - 0.031, -0.092],
      ],
      0.001,
    );
  }
  for (const side of [-1, 1]) {
    pad(back, cushion, side * 0.179, 0.097, -0.076, 0.102, 0.588, 0.158, 0.041);
    hose(
      back,
      alloy,
      [
        [side * 0.187, 0.344, -0.15],
        [side * 0.189, 0.298, -0.156],
        [side * 0.192, -0.102, -0.158],
        [side * 0.193, -0.174, -0.134],
      ],
      0.0012,
    );
    pad(seat, cushion, side * 0.199, 0.053, -0.047, 0.073, 0.096, 0.476, 0.029);
    pad(seat, graphite, side * 0.233, 0.119, 0.177, 0.059, 0.148, 0.083, 0.016);
    rod(
      seat,
      edging,
      [side * 0.235, 0.122, 0.175],
      [side * 0.235, 0.198, 0.055],
      0.024,
    );
    pad(seat, vinyl, side * 0.235, 0.19, -0.047, 0.079, 0.059, 0.411, 0.026);
    pad(seat, rubber, side * 0.235, 0.19, -0.258, 0.058, 0.047, 0.045, 0.018);
    rod(
      seat,
      0x131922,
      [side * 0.235, 0.128, -0.126],
      [side * 0.235, 0.128, -0.208],
      0.009,
    );
    line(
      seat,
      alloy,
      [
        [side * 0.27, 0.19, 0.119],
        [side * 0.27, 0.19, -0.211],
      ],
      0.0011,
    );
    // Shoulder webbing, metal cinches and lap restraint.
    const pts = [
      [side * 0.107, 0.443, -0.047],
      [side * 0.103, 0.385, -0.134],
      [side * 0.118, 0.316, -0.172],
      [side * 0.159, 0.126, -0.163],
      [side * 0.172, -0.128, -0.166],
      [side * 0.19, -0.264, -0.148],
    ];
    for (let i = 1; i < pts.length; i++) {
      const p = V(...pts[i - 1]),
        q = V(...pts[i]),
        mid = p.clone().lerp(q, 0.5);
      const belt = box(
        back,
        0x21282e,
        ...mid.toArray(),
        0.039,
        p.distanceTo(q),
        0.007,
      );
      belt.quaternion.setFromUnitVectors(V(0, 1, 0), q.sub(p).normalize());
    }
    pad(back, alloy, side * 0.167, -0.016, -0.175, 0.049, 0.061, 0.009, 0.003);
    pad(back, dark, side * 0.167, -0.015, -0.181, 0.037, 0.041, 0.007, 0.003);
    box(back, alloy, side * 0.167, -0.014, -0.186, 0.037, 0.007, 0.003);
    pad(seat, rubber, side * 0.198, 0.119, -0.198, 0.046, 0.041, 0.081);
    box(seat, 0xc44737, side * 0.198, 0.143, -0.199, 0.031, 0.01, 0.035);
    box(seat, alloy, side * 0.158, -0.222, -0.141, 0.031, 0.037, 0.693);
    box(seat, dark, side * 0.158, -0.198, -0.141, 0.016, 0.014, 0.653);
    pad(
      seat,
      graphite,
      side * 0.159,
      -0.163,
      -0.049,
      0.071,
      0.113,
      0.454,
      0.009,
    );
    rod(
      seat,
      alloy,
      [side * 0.163, -0.183, -0.21],
      [side * 0.166, -0.099, 0.12],
      0.018,
    );
  }
  pad(back, 0x2e3942, 0, 0.481, 0.046, 0.318, 0.251, 0.152, 0.065);
  pad(back, cushion, 0, 0.467, -0.037, 0.299, 0.219, 0.106, 0.048);
  for (let side of [-1, 1])
    hose(
      back,
      0x737c83,
      [
        [side * 0.106, 0.566, -0.08],
        [side * 0.135, 0.543, -0.079],
        [side * 0.135, 0.381, -0.078],
        [side * 0.114, 0.367, -0.081],
      ],
      0.0018,
    );
}

function cockpitSide(g, k) {
  const x = k < 0 ? -1.049 : 1.265;
  const wall = group(g, x - k * 0.066, 0, -0.214);
  wall.rotation.y = (-k * PI) / 2;
  // In local coordinates +z points from the lining toward the crew.
  pad(wall, trim, 0, -0.71, -0.006, 1.62, 0.809, 0.074, 0.025);
  for (const z of [-0.277, -0.258, -0.24])
    pad(wall, graphite, 0, z, 0.013, 1.6, 0.013, 0.064, 0.003);
  pad(wall, panel, 0, -0.312, 0.035, 1.486, 0.065, 0.054, 0.019);
  pad(wall, vinyl, -k * 0.071, -0.335, 0.058, 0.82, 0.031, 0.037, 0.01);
  pad(wall, 0x121b21, 0.154 * k, -0.423, 0.043, 0.397, 0.112, 0.043);
  for (let i = -6; i <= 6; i++)
    box(
      wall,
      edging,
      0.154 * k,
      -0.424 + i * 0.0075,
      0.071,
      0.366,
      0.0028,
      0.027,
    ).rotation.x = 0.24;
  for (const side of [-1, 1]) {
    pad(
      wall,
      trim,
      0.154 * k + side * 0.171,
      -0.422,
      0.086,
      0.016,
      0.098,
      0.022,
    );
    bolt(wall, 0.154 * k + side * 0.171, -0.383, 0.1, 0.0042);
    bolt(wall, 0.154 * k + side * 0.171, -0.458, 0.1, 0.0042);
  }
  const inner = group(wall, -0.265 * k, -0.51, 0.076);
  pad(inner, 0x27313b, 0, 0, 0, 0.273, 0.248, 0.041, 0.011);
  pad(inner, rubber, 0, 0.041, 0.026, 0.229, 0.114, 0.022);
  for (let j = 0; j < 3; j++)
    pad(
      inner,
      [0xebe6cf, 0x908e7b, 0xddd6bf][j],
      0.004 * j,
      0.042 - j * 0.017,
      0.041 + j * 0.006,
      0.201,
      0.088,
      0.007,
    );
  pad(inner, trim, 0, -0.035, 0.066, 0.252, 0.139, 0.054, 0.024);
  line(
    inner,
    alloy,
    [
      [-0.099, 0.012, 0.094],
      [0.099, 0.012, 0.094],
    ],
    0.00136,
  );
  for (let j of [-1, 1]) bolt(inner, 0.119 * j, 0.087, 0.036);
  // Latch track, window handle, hinge and an elastomer perimeter gasket.
  pad(wall, 0x19252f, 0.221, -0.16, 0.072, 0.094, 0.277, 0.074, 0.02);
  rod(wall, edging, [0.223, -0.084, 0.138], [0.223, -0.241, 0.138], 0.014);
  for (const y of [-0.084, -0.241]) {
    rod(wall, alloy, [0.223, y, 0.081], [0.223, y, 0.139], 0.017);
    bolt(wall, 0.223, y, 0.159);
  }
  pad(wall, trim, 0.209, 0.068, 0.02, 0.064, 0.673, 0.065, 0.012);
  for (let i = 0; i < 8; i++)
    bolt(wall, 0.209, 0.06 + i * 0.041, 0.059, 0.0047);
  line(
    wall,
    rubber,
    [
      [-0.694, -0.224, 0.042],
      [0.177, -0.224, 0.042],
      [0.177, 0.371, 0.042],
      [-0.658, 0.371, 0.042],
    ],
    0.012,
  );
  // Corded headset and microphone parked on the observer-side window handle.
  if (k === 1) {
    const set = group(wall, -0.451, -0.414, 0.124);
    hose(
      set,
      dark,
      [
        [-0.078, -0.123, 0],
        [-0.084, 0.011, 0],
        [0, 0.069, 0],
        [0.084, 0.011, 0],
        [0.078, -0.123, 0],
      ],
      0.013,
    );
    for (let j of [-1, 1]) {
      pad(set, rubber, j * 0.077, -0.102, 0, 0.067, 0.112, 0.106, 0.03);
      pad(set, graphite, j * 0.076, -0.113, 0.049, 0.051, 0.077, 0.038, 0.019);
    }
    hose(
      set,
      alloy,
      [
        [0.094, -0.115, 0],
        [0.074, -0.182, 0.043],
        [0.006, -0.214, 0.154],
      ],
      0.004,
    );
    sphere(set, rubber, -0.004, -0.216, 0.149, 0.027, 0.012, 0.012);
    hose(
      set,
      rubber,
      [
        [0.082, -0.138, -0.029],
        [0.134, -0.31, 0.026],
        [0.114, -0.402, 0.025],
        [0.064, -0.41, 0.02],
        [-0.067, -0.264, 0.018],
      ],
      0.004,
    );
  }
}
function headliner(g, k) {
  const x = k < 0 ? -0.55 : 0.865;
  const strip = group(g, x, 0.505, -0.547);
  strip.rotation.x = 0.8;
  pad(strip, trim, 0, 0, -0.04, 0.61, 0.524, 0.096, 0.024);
  pad(strip, 0x1d2833, 0, 0.015, 0.001, 0.544, 0.495, 0.042, 0.019);
  pad(strip, 0x434f5a, 0, 0.017, 0.019, 0.516, 0.456, 0.02, 0.008);
  for (let side of [-1, 1])
    for (let j of [-1, 1]) bolt(strip, side * 0.234, j * 0.186, 0.034);
  const ex = 0.099 * k;
  cyl(strip, dark, ex, 0.067, 0.037, 0.091, 0.091, 0.027, 44).rotation.x =
    PI / 2;
  cyl(strip, edging, ex, 0.067, 0.052, 0.079, 0.082, 0.019, 44).rotation.x =
    PI / 2;
  cyl(strip, rubber, ex, 0.067, 0.067, 0.071, 0.071, 0.022, 44).rotation.x =
    PI / 2;
  for (let i = -6; i <= 6; i++) {
    const d = Math.sqrt(0.068 ** 2 - (i * 0.0095) ** 2);
    box(
      strip,
      edging,
      ex,
      0.067 + i * 0.0095,
      0.08,
      d * 2,
      0.0037,
      0.011,
    ).rotation.x = 0.28;
  }
  pad(strip, sealColor, -ex, 0.064, 0.039, 0.131, 0.17, 0.041, 0.018);
  pad(strip, 0x9aa5a8, -ex, 0.064, 0.062, 0.107, 0.146, 0.027, 0.014);
  for (let j = -5; j <= 5; j++)
    box(strip, 0xc7cfce, -ex + j * 0.008, 0.064, 0.08, 0.0035, 0.129, 0.007);
  pad(strip, graphite, 0, -0.126, 0.036, 0.41, 0.085, 0.038, 0.009);
  for (let j = -14; j <= 14; j++)
    pad(strip, rubber, j * 0.013, -0.126, 0.058, 0.006, 0.059, 0.01, 0.002);
  // Retractable sunshade cassette and retained pull-tab.
  pad(strip, rubber, 0.015, -0.218, 0.018, 0.428, 0.022, 0.021, 0.007);
  pad(strip, alloy, 0.015, -0.221, 0.034, 0.068, 0.017, 0.017, 0.005);
}
const sealColor = 0x090d12;
function footwell(g, x) {
  pad(g, graphite, x, -0.962, -0.869, 0.448, 0.17, 0.152, 0.024);
  for (const k of [-1, 1]) {
    box(g, dark, x + k * 0.126, -0.926, -0.803, 0.161, 0.211, 0.034);
    pad(g, 0x30373e, x + k * 0.126, -1.059, -0.614, 0.179, 0.023, 0.387, 0.008);
    for (let n = 0; n < 14; n++)
      box(
        g,
        rubber,
        x + k * 0.126,
        -1.047,
        -0.778 + n * 0.021,
        0.156,
        0.007,
        0.009,
      );
    rod(
      g,
      alloy,
      [x + k * 0.126, -1.001, -0.731],
      [x + k * 0.126, -1.049, -0.506],
      0.009,
    );
  }
  for (let k of [-1, 1])
    box(g, trim, x + k * 0.211, -0.934, -0.711, 0.028, 0.255, 0.276);
}
function windshield(g) {
  // Low contrast internal reflections in the laminated flight-deck glazing.
  // The display itself remains a separate opaque, interactive surface.
  const layer = new T.MeshBasicMaterial({
    map: texture(1536, 512, (c, w, h) => {
      const grad = c.createLinearGradient(0, 0, 0, h);
      for (const [p, a] of [
        [0, 0.29],
        [0.12, 0.14],
        [0.32, 0.049],
        [0.65, 0.018],
        [0.9, 0.045],
        [1, 0.22],
      ])
        grad.addColorStop(p, "rgba(10,39,55," + a + ")");
      c.fillStyle = grad;
      c.fillRect(0, 0, w, h);
      const random = rng(178);
      c.strokeStyle = "#eaf8ff0a";
      c.lineWidth = 1.4;
      for (let i = 0; i < 58; i++) {
        c.beginPath();
        c.arc(i % 2 ? 153 : 1383, 473, 195 + i * 4.2, 3.42, 6.19);
        c.stroke();
      }
      for (let i = 0; i < 920; i++) {
        c.fillStyle = random() > 0.5 ? "#1834451d" : "#e6f7ff20";
        c.fillRect(random() * w, random() * h, random() * 1.6, random() * 1.7);
      }
      for (const k of [-1, 1]) {
        const offset = k === 1 ? 944 : 253;
        c.fillStyle = "#e1f8ff08";
        c.beginPath();
        c.moveTo(offset, 490);
        c.lineTo(offset + 68, 361);
        c.lineTo(offset + 295, 355);
        c.lineTo(offset + 331, 493);
        c.fill();
        for (let j = 0; j < 12; j++) {
          c.fillStyle = "#a3c8e008";
          c.fillRect(offset + 44 + j * 19, 427, 15, 4);
        }
      }
    }),
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const p = mesh(g, new T.PlaneGeometry(1.735, 0.691), layer, 0, 0.13, -0.932);
  p.rotation.x = 0.225;
  p.castShadow = false;
  p.receiveShadow = false;
}

export function cabin(g) {
  for (const k of [-1, 1]) {
    const x = k < 0 ? -0.21 : 0.912;
    seat(g, k, x);
    cockpitSide(g, k);
    headliner(g, k);
    footwell(g, x);
  }
  windshield(g);
}
