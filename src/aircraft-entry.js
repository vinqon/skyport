import * as T from "three";
import { group, box, rod, cyl, mesh, texture } from "./mesh.js";
const white = 0xe1e5e7,
  metal = 0x929da5,
  hinge = 0x576775,
  seal = 0x262f38;
const warm = new T.MeshBasicMaterial({ color: 0xffefc9 });
const blue = new T.MeshBasicMaterial({ color: 0x52d1ff });

// Entry metalwork and compact galley sit behind the removable 1L door. Geometry
// stays attached to the mobile stairs and is hidden when they are withdrawn.
export function entry(frame, a) {
  const r = a.dia * 0.5;
  const facing = (x, y, z, w, h, paint) => {
    const tex = texture(512, 256, paint);
    const sign = mesh(
      frame,
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map: tex }),
      x,
      y,
      z,
    );
    sign.rotation.y = -Math.PI / 2;
    sign.castShadow = false;
  };
  // Floor, rear pressure door and ceiling lights are physically separated.
  box(frame, 0x35404c, r - 0.07, -0.015, 0, 2 * r - 0.16, 0.055, 1.336);
  box(frame, 0xd4c7b8, r + 0.15, 2.046, 0, 2 * r - 0.52, 0.083, 1.392);
  box(frame, 0x8a847d, 2 * r - 0.72, 1.023, 0, 0.12, 2.083, 1.51);
  box(frame, 0x445261, 2 * r - 0.804, 1, 0, 0.045, 1.88, 0.978);
  box(frame, 0xc8bfb7, 2 * r - 0.842, 1.008, 0, 0.044, 1.818, 0.92);
  box(frame, seal, 2 * r - 0.88, 1.385, 0, 0.046, 0.406, 0.261);
  box(
    frame,
    new T.MeshBasicMaterial({ color: 0xabcde3 }),
    2 * r - 0.915,
    1.385,
    0,
    0.036,
    0.354,
    0.226,
  );
  box(frame, metal, 2 * r - 0.92, 1.02, 0, 0.06, 0.048, 0.41);
  box(frame, 0xbf4134, 2 * r - 0.928, 1.72, 0, 0.048, 0.108, 0.274);
  for (let i = 0; i < 3; i++) {
    const d = 0.72 + (i * (2 * r - 1.79)) / 3;
    box(frame, warm, d, 1.99, 0, 0.177, 0.024, 0.397);
  }
  for (const k of [-1, 1]) {
    box(frame, 0xc4b9ab, r, 1.003, k * 0.6, 2 * r - 0.14, 2.05, 0.063);
    box(frame, 0x595553, r, 0.08, k * 0.551, 2 * r - 0.284, 0.124, 0.035);
    box(frame, warm, r - 0.11, 1.891, k * 0.541, 2 * r - 0.489, 0.032, 0.032);
    box(frame, metal, 0.15, 1.02, k * 0.515, 0.261, 2.02, 0.072);
    box(frame, seal, -0.024, 1.013, k * 0.497, 0.056, 1.991, 0.052);
    box(frame, 0xd4d8dd, 0.21, 0.94, k * 0.459, 0.067, 1.047, 0.055);
    for (let n = 0; n < 6; n++) {
      const h = 0.162 + n * 0.319;
      box(frame, hinge, -0.063, h, 0.517 * k, 0.069, 0.107, 0.062);
      cyl(frame, metal, -0.098, h, 0.517 * k, 0.022, 0.022, 0.124, 12);
    }
    for (let i = 0; i < 3; i++) {
      const x = 0.65 + i * 0.585;
      box(frame, 0x434548, x, 1.326, k * 0.547, 0.544, 0.834, 0.048);
      for (let j = 0; j < 3; j++) {
        const y = 1.069 + j * 0.254;
        box(frame, 0x908c84, x, y, k * 0.516, 0.507, 0.22, 0.027);
        box(frame, 0x27303c, x, y + 0.027, k * 0.499, 0.178, 0.061, 0.029);
        box(frame, metal, x, y + 0.032, k * 0.48, 0.141, 0.031, 0.035);
        box(
          frame,
          0x932b25,
          x + 0.17,
          y + 0.015,
          k * 0.479,
          0.043,
          0.109,
          0.044,
        );
      }
      box(frame, 0x42515b, x, 0.488, k * 0.529, 0.542, 0.765, 0.088);
      box(frame, 0x9d9992, x, 0.475, k * 0.477, 0.491, 0.708, 0.027);
      box(frame, 0x41444a, x, 0.694, k * 0.453, 0.296, 0.062, 0.059);
    }
    box(frame, 0xe6e0d4, 0.93, 1.801, k * 0.479, 1.8, 0.047, 0.13);
  }
  box(frame, metal, 0.03, 2.01, 0, 0.19, 0.095, 1.072);
  box(frame, seal, -0.03, 1.981, 0, 0.087, 0.038, 1.041);
  box(frame, 0x9eacb6, -0.052, 0.029, 0, 0.27, 0.053, 1.039);
  for (let i = 0; i < 3; i++)
    box(
      frame,
      i === 0 ? 0xf2bb34 : seal,
      -0.162 + i * 0.066,
      0.061,
      0,
      0.037,
      0.008,
      1.018,
    );
  // Forward cabin control panel, fixed grab handle and narrow entry jamb.
  box(frame, 0x1b2430, 0.503, 1.41, 0.451, 0.229, 0.33, 0.065);
  box(frame, blue, 0.503, 1.458, 0.417, 0.171, 0.161, 0.014);
  for (let n = 0; n < 3; n++)
    box(frame, white, 0.448 + 0.053 * n, 1.317, 0.415, 0.028, 0.024, 0.014);
  rod(frame, hinge, [0.129, 0.74, 0.39], [0.129, 1.51, 0.39], 0.022);
  for (const y of [0.74, 1.51])
    rod(frame, hinge, [0.129, y, 0.39], [0.129, y, 0.496], 0.022);
  // Door panel with glazing, operating handle, hinges, gaskets and warnings.
  const door = group(frame, -0.063, 0.021, -1.107);
  box(door, white, -0.044, 0.995, 0, 0.146, 1.982, 0.921);
  box(door, seal, -0.123, 0.998, 0, 0.036, 1.913, 0.864);
  box(door, 0xd2d6da, -0.152, 0.998, 0, 0.062, 1.875, 0.835);
  box(door, 0xb8bfc5, -0.188, 0.545, 0, 0.035, 0.735, 0.688);
  box(door, white, -0.218, 0.56, 0, 0.052, 0.566, 0.637);
  box(door, metal, -0.205, 1.325, 0, 0.038, 0.391, 0.287);
  box(door, seal, -0.234, 1.325, 0, 0.047, 0.339, 0.229);
  box(door, 0x59768c, -0.256, 1.325, 0, 0.024, 0.282, 0.188);
  rod(door, metal, [-0.197, 0.961, -0.262], [-0.197, 0.961, 0.194], 0.043, 14);
  rod(door, white, [-0.241, 0.961, -0.267], [-0.241, 0.961, 0.139], 0.026, 14);
  for (const k of [-1, 1]) {
    box(door, metal, -0.197, 0.477, k * 0.371, 0.035, 0.63, 0.037);
    box(door, white, -0.213, 1.325, k * 0.267, 0.051, 0.43, 0.067);
    rod(
      door,
      hinge,
      [-0.247, 1.177, k * 0.267],
      [-0.247, 1.473, k * 0.267],
      0.021,
    );
    for (let i = 0; i < 5; i++)
      cyl(
        door,
        hinge,
        -0.088,
        0.261 + i * 0.349,
        k * 0.455,
        0.022,
        0.022,
        0.111,
        12,
      );
  }
  facing(-0.25, 1.722, -1.107, 0.295, 0.129, (c) => {
    c.fillStyle = "#af2525";
    c.fillRect(0, 0, 512, 256);
    c.fillStyle = "#fff5dc";
    c.font = "bold 162px Arial";
    c.textAlign = "center";
    c.fillText("EXIT", 256, 185);
  });
  facing(-0.309, 0.579, -1.107, 0.341, 0.149, (c) => {
    c.fillStyle = "#f5f1e7";
    c.fillRect(0, 0, 512, 256);
    c.fillStyle = "#9a2229";
    c.font = "bold 58px Arial";
    c.textAlign = "center";
    c.fillText("EMERGENCY", 256, 99);
    c.fillText("USE ONLY", 256, 177);
  });
}
export function stairTrim(body, a, n) {
  const y = a.deck,
    l = 1 + y * 1.38;
  // Small fasteners and edge strips keep the risers readable at close range.
  for (let i = 1; i <= n; i++)
    for (const side of [-1, 1]) {
      const z = -1 - ((n - i + 1) * y * 1.38) / n;
      box(
        body,
        0x455461,
        side * 0.632,
        (i * y) / n - 0.09,
        z - 0.004,
        0.126,
        0.076,
        0.011,
      );
      const lamp = i % 4 === 1;
      box(
        body,
        lamp ? warm : metal,
        side * 0.632,
        (i * y) / n - 0.09,
        z - 0.011,
        lamp ? 0.094 : 0.071,
        0.032,
        0.009,
      );
    }
  for (const k of [-1, 1]) {
    const x = k * 0.751;
    rod(body, metal, [x, 0.408, -l], [x, y + 0.408, -1], 0.016, 10);
    for (let i = 0; i < 7; i++) {
      let t = i / 6,
        z = -l + (l - 1) * t;
      cyl(body, hinge, x, t * y + 0.861, z, 0.038, 0.038, 0.055, 12);
      cyl(body, white, x, t * y + 0.911, z, 0.036, 0.036, 0.045, 12);
    }
    for (let i = 0; i < 4; i++)
      box(
        body,
        hinge,
        k * 0.74,
        y + 0.15,
        0.094 + 0.227 * i,
        0.053,
        0.043,
        0.113,
      );
    box(body, 0x5e6978, k * 0.74, y + 0.086, 0, 0.053, 0.116, 1.99);
    for (const z of [-1, 1]) {
      const block = group(body, x, y + 1.042, z);
      box(block, 0x596978, 0, 0, 0, 0.086, 0.092, 0.09);
    }
  }
  const plate = texture(768, 512, (c) => {
    c.fillStyle = "#263540";
    c.fillRect(0, 0, 768, 512);
    c.fillStyle = "#fbad27";
    c.fillRect(0, 0, 768, 116);
    c.fillStyle = "#28333c";
    c.font = "bold 62px Arial";
    c.fillText("WATCH YOUR STEP", 61, 83);
    c.fillStyle = "#fff";
    c.font = "bold 84px Arial";
    c.fillText(a.airline, 54, 247);
    c.font = "bold 49px Arial";
    c.fillStyle = "#c3d5e2";
    c.fillText(a.brand + "   " + a.name, 54, 338);
    c.strokeStyle = "#57707d";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(54, 377);
    c.lineTo(716, 377);
    c.stroke();
    c.font = "bold 47px Arial";
    c.fillText("SFO    /    N0" + (a.i + 1), 52, 457);
    c.fillStyle = "#ffbf4c";
    c.beginPath();
    c.save();
    c.translate(1285, 0);
    c.scale(-1, 1);
    c.moveTo(718, 421);
    c.lineTo(666, 399);
    c.lineTo(666, 415);
    c.lineTo(567, 415);
    c.lineTo(567, 433);
    c.lineTo(666, 433);
    c.lineTo(666, 451);
    c.fill();
    c.restore();
  });
  const label = mesh(
    body,
    new T.PlaneGeometry(0.773, 0.47),
    new T.MeshLambertMaterial({ map: plate }),
    0,
    y + 0.464,
    0.978,
  );
  label.rotation.y = Math.PI;
  label.castShadow = false;
  box(body, metal, 0, y + 0.454, 0.992, 0.823, 0.522, 0.022);
  for (let i = 0; i < 3; i++)
    box(body, hinge, 0, y + 0.051 + i * 0.035, 0.963, 1.42, 0.018, 0.031);
}
