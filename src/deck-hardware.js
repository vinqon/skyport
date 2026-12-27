import * as T from "three";
import {
  bake,
  group,
  box,
  cyl,
  mesh,
  rod,
  texture,
  sphere,
  V,
} from "./mesh.js";
import { pad } from "./aircraft-deck.js";
import { auxPoint, overhead, pedestal, dialList } from "./panels.js";

const iron = 0x272f38,
  seam = 0x101820,
  alloy = 0x83929f,
  trim = 0x435368,
  cast = 0x626f77;

// Engraved guide strips and raised acrylic edges use the same atlas as the
// interactive targets. Transparent reflections never participate in picking.
export function trimPlates(c, f, top) {
  const h = top ? 630 : 440,
    w = 800,
    s = f.systems;
  c.save();
  c.scale(c.canvas.width / w, c.canvas.height / h);
  const entries = top ? overhead : pedestal;
  const lit = s.bus && s.backlight;
  for (let i = 0; i < entries.length; i++) {
    const [X, Y] = auxPoint(top, i);
    const shine = c.createLinearGradient(X - 52, Y - 21, X + 28, Y + 56);
    shine.addColorStop(0, "#eff6ff25");
    shine.addColorStop(0.36, "#ffffff08");
    shine.addColorStop(0.384, "#0000000d");
    shine.addColorStop(1, "#0d1b2c17");
    c.fillStyle = shine;
    c.fillRect(X - 45, Y - 12, 90, 54);
    c.strokeStyle = "#b7c6d47a";
    c.lineWidth = 1.52;
    c.beginPath();
    c.moveTo(X - 46, Y + 38);
    c.lineTo(X - 46, Y - 12);
    c.lineTo(X + 44, Y - 12);
    c.stroke();
    for (let k of [-1, 1]) {
      let x = X + k * 68;
      c.fillStyle = "#1a2631";
      c.beginPath();
      c.arc(x, Y + 39, 4.05, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#697987";
      c.fillRect(x - 2.6, Y + 38, 5.2, 1.4);
    }
  }
  const x0 = top ? 12 : 208,
    x1 = top ? 788 : 592;
  c.strokeStyle = lit ? "#f6e0b597" : "#d3dae66b";
  c.lineWidth = 1.17;
  for (let j of top ? [94, 228, 358, 488, 619] : [46, 331, 401]) {
    c.beginPath();
    c.moveTo(x0, j);
    c.lineTo(x1, j);
    c.stroke();
  }
  if (!top) {
    c.fillStyle = "#dbe1e6";
    c.textAlign = "center";
    c.font = "bold 13px Menlo";
    c.fillText(
      f.a.brand === "AIRBUS" ? "THR LEVERS" : "THRUST LEVERS",
      400,
      428,
    );
  }
  c.restore();
}
export function auxiliaryHardware(g, top) {
  const w = top ? 0.704 : 0.405,
    h = top ? 0.554 : 0.362;
  const rows = top ? 4 : 2;
  const plane = group(g);
  for (let k of [-1, 1]) {
    pad(plane, iron, 0, k * (h * 0.5 + 0.018), 0.008, w + 0.073, 0.025, 0.034);
    box(
      plane,
      alloy,
      0,
      k * (h * 0.5 + 0.016),
      0.024,
      w + 0.032,
      0.0012,
      0.0018,
    );
    pad(
      plane,
      iron,
      k * (w * 0.5 + 0.026),
      0,
      0.008,
      0.026,
      h + 0.053,
      0.039,
      0.006,
    );
    for (let index = 0; index <= rows * 2; index++) {
      const y = -0.48 * h + (index * h * 0.96) / (rows * 2);
      const x = k * (w * 0.5 + 0.026);
      cyl(plane, seam, x, y, 0.03, 0.0051, 0.0053, 0.006, 12).rotation.x =
        Math.PI / 2;
      cyl(plane, alloy, x, y, 0.034, 0.0036, 0.0039, 0.004, 12).rotation.x =
        Math.PI / 2;
      box(plane, iron, x, y, 0.0366, 0.005, 0.0009, 0.001).rotation.z =
        index * 1.9;
    }
  }
  if (top) {
    // Shoulder runners along the overhead electrical/light module.
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * w * 0.237;
      for (let j = 0; j < 4; j++) {
        const y = (0.5 - (163 + j * 130) / 630) * h;
        for (let k of [-1, 1])
          box(
            plane,
            iron,
            x + k * 0.051,
            y - 0.014,
            0.009,
            0.006,
            0.057,
            0.017,
          );
      }
    }
  } else {
    for (const k of [-1, 1]) {
      const x = 0.043 * k;
      pad(plane, 0x191f25, x, 0.023, 0.006, 0.021, 0.196, 0.01, 0.005);
      for (let j = 0; j < 8; j++)
        box(
          plane,
          0x7b8486,
          x + 0.016 * k,
          -0.057 + j * 0.022,
          0.005,
          0.008,
          0.0025,
          0.003,
        );
    }
  }
  bake(plane);
}

export function displayHardware(display) {
  const g = group(display);
  const px = 1.87 / 1600,
    py = 0.446 / 410;
  // The monitor frame casts a narrow contact shadow around the active LCD.
  for (const [x, w] of [
    [375, 287],
    [703, 279],
    [1019, 252],
    [1285, 180],
  ]) {
    const mid = (x - 800) * px;
    for (let k of [-1, 1]) {
      const x = mid + k * (w + 16) * 0.5 * px;
      pad(g, iron, x, -0.064, 0.018, 0.016, 0.309, 0.025, 0.004);
      box(g, cast, x - k * 0.005, -0.064, 0.031, 0.0015, 0.292, 0.001);
      pad(
        g,
        iron,
        mid,
        -0.064 + k * 0.147,
        0.018,
        (w + 25) * px,
        0.016,
        0.023,
        0.005,
      );
      box(
        g,
        0x101924,
        mid,
        -0.064 + k * 0.141,
        0.022,
        (w + 2) * px,
        0.002,
        0.005,
      );
      for (let j of [-1, 1]) {
        cyl(
          g,
          seam,
          x,
          -0.064 + j * 0.145,
          0.032,
          0.004,
          0.004,
          0.002,
          14,
        ).rotation.x = Math.PI / 2;
        box(
          g,
          alloy,
          x,
          -0.064 + j * 0.145,
          0.033,
          0.0047,
          0.0009,
          0.001,
        ).rotation.z = x * 13;
      }
    }
  }
  for (const [id, , x, y] of dialList) {
    const u = (x - 800) * px,
      v = (205 - (y + 28)) * py;
    const major = ["speed", "altitude", "heading", "vs"].includes(id);
    const collar = new T.TorusGeometry(0.0197, 0.0014, 6, 26);
    mesh(g, collar, major ? 0x9c9f98 : 0x74818c, u, v, 0.006);
    if (major) {
      const x0 = u - 0.047,
        z = 0.0035;
      for (const k of [-1, 1]) {
        box(g, 0x707d88, u, 0.1574 + k * 0.015, z, 0.104, 0.00137, 0.003);
        box(g, 0x1c2431, u + k * 0.052, 0.1574, z, 0.0021, 0.029, 0.006);
      }
    }
  }
  bake(g);
}

// Raised map light and windscreen fitting. The two generations of windscreen
// frames can change without moving the control panel or changing hit targets.
export function upperRail(world) {
  const wide = group(world),
    short = group(world);
  for (let k of [-1, 1]) {
    const x = k === -1 ? -0.577 : 0.438;
    const pivot = group(wide, x, 0.34, -0.793);
    pivot.rotation.z = k * -0.17;
    pad(pivot, 0x1f2a32, 0, 0, 0, 0.105, 0.191, 0.084, 0.031);
    pad(pivot, 0x373e49, -k * 0.061, 0.034, 0.013, 0.167, 0.121, 0.071, 0.025);
    pad(pivot, seam, -k * 0.116, 0.023, 0.022, 0.172, 0.056, 0.061, 0.018);
    cyl(
      pivot,
      cast,
      -k * 0.145,
      0.015,
      0.056,
      0.017,
      0.017,
      0.013,
      18,
    ).rotation.x = Math.PI / 2;
    cyl(
      pivot,
      0x17202a,
      -k * 0.145,
      0.015,
      0.064,
      0.012,
      0.012,
      0.009,
      18,
    ).rotation.x = Math.PI / 2;
    const lower = group(short, x * 1.19, -0.125, -0.947);
    pad(lower, iron, 0, 0, 0, 0.087, 0.139, 0.085, 0.016);
    for (let j of [-1, 1]) {
      cyl(lower, seam, 0, j * 0.042, 0.047, 0.009, 0.009, 0.02, 14).rotation.x =
        Math.PI / 2;
      box(lower, alloy, 0, j * 0.042, 0.057, 0.013, 0.002, 0.001);
    }
    pad(lower, cast, 0, 0.004, 0.051, 0.064, 0.028, 0.012);
  }
  bake(short);
  bake(wide);
  return (f) => {
    wide.visible = f.a.i >= 3;
    short.visible = !wide.visible;
  };
}
