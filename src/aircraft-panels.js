import * as T from "three";
import { texture, rng, group, bake, rod, face } from "./mesh.js";
import { finishMaterial } from "./aircraft-finish.js";

const upper = new Map(),
  pods = new Map();
function line(c, color, width, points) {
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
function panel(c, x, y, w, h, border, fill, r = 4) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
  c.strokeStyle = border;
  c.lineWidth = 1;
  c.stroke();
}
// Airfoil UVs are span fraction and chord fraction. Reuse one large maintenance
// texture per wing pair. The registration number is a separate surface.
export function wingFinish(shape, k) {
  if (!upper.has(k)) {
    const random = rng(541);
    const map = texture(2048, 1024, (c, w, h) => {
      c.fillStyle = "#dce3e9";
      c.fillRect(0, 0, w, h);
      for (let j = 0; j < 26; j++) {
        const X = (j * w) / 26;
        c.fillStyle = "rgba(98,112,117," + (0.015 + 0.065 * random()) + ")";
        c.fillRect(X, 0, w / 26, h);
        if (j < 3) continue;
        line(c, "#65717852", 1, [
          [X, 116],
          [X, 518],
        ]);
        for (let y = 120; y < 517; y += 8) {
          c.fillStyle = "#374b5d4d";
          c.fillRect(X + 3, y, 1.36, 1.36);
        }
      }
      for (const y of [89, 98, 149, 158, 478, 490, 518, 535, 706, 726, 891]) {
        line(c, "#34434e66", 1, [
          [0, y],
          [w, y],
        ]);
        for (let x = 0; x < w; x += 7) {
          c.fillStyle = "#2f445855";
          c.fillRect(x, y + 4, 1.56, 1.56);
        }
      }
      for (let i = 0; i < 18; i++) {
        const X = 228 + i * 92;
        panel(c, X, 183, 43, 32, "#67747f9e", "#a7b2ba3a", 10);
        for (let j = 0; j < 3; j++) {
          c.fillStyle = "#65717d6f";
          c.fillRect(X + 14 * j + 5, 201, 1.8, 1.8);
        }
        for (let y of [828, 842, 879]) {
          c.fillStyle = "#38465733";
          c.fillRect(X + 18, y, 1.1, 11);
        }
      }
      for (let i = 0; i < 6800; i++) {
        c.fillStyle = random() < 0.57 ? "#273f5210" : "#fffdf714";
        c.fillRect(
          random() * w,
          random() * h,
          0.51 + random() * 1.3,
          4 + random() * 27,
        );
      }
      // The boundary and chevrons are painted on, following the swept airfoil.
      line(c, "#344c5b", 2.4, [
        [198, 507],
        [1105, 507],
        [1105, 278],
        [202, 278],
      ]);
      line(c, "#c9d1d6", 1.35, [
        [200, 511],
        [1108, 511],
        [1108, 275],
        [204, 275],
      ]);
      for (let i = 0; i < 5; i++) {
        const x = 328 + 156 * i;
        line(c, "#4a5f6a", 3, [
          [x + 13, 334],
          [x + 42, 334],
          [x + 42, 413],
        ]);
        c.fillStyle = "#354b59";
        c.beginPath();
        c.moveTo(x + 42, 437);
        c.lineTo(x + 29, 401);
        c.lineTo(x + 56, 401);
        c.fill();
      }
      c.font = "bold 15px Arial";
      c.fillStyle = "#394956";
      c.textAlign = "center";
      for (let i = 0; i < 10; i++) {
        const x = 301 + 158 * i;
        c.save();
        c.translate(x, 751);
        c.rotate((k * Math.PI) / 2);
        c.fillText("NO STEP", 0, 0);
        c.restore();
      }
      for (let i = 0; i < 420; i++) {
        const X = 110 + random() * 1800,
          y = random() < 0.5 ? 151 : 481;
        c.fillStyle = "#54606718";
        c.fillRect(X, y, 0.6 + random() * 1.52, random() * 55);
      }
    });
    upper.set(k, map);
  }
  return finishMaterial(
    new T.MeshStandardMaterial({ map: upper.get(k), side: T.DoubleSide }),
    shape,
    "skin",
  );
}

export function nacelleFinish(a, shape) {
  if (!pods.has(a.i)) {
    const base = "#" + a.color.toString(16).padStart(6, "0"),
      random = rng(318);
    const map = texture(2048, 1024, (c, w, h) => {
      c.fillStyle = base;
      c.fillRect(0, 0, w, h);
      // The fan cowl wraps all the way around the nacelle. Both sides carry an
      // inlet warning, latch pockets, inspection hatches and a small fleet mark.
      for (let k of [-1, 1]) {
        c.save();
        c.translate(k === 1 ? 512 : 1536, 545);
        c.rotate((k * Math.PI) / 2);
        c.scale(1, -1);
        c.fillStyle = "#ffffff12";
        c.fillRect(-492, -204, 960, 207);
        c.fillStyle = "#26334029";
        c.fillRect(-509, 3, 990, 293);
        for (const x of [-396, -388, -214, 267, 273, 423]) {
          line(c, "#192f3c9c", 1.91, [
            [x, -417],
            [x, 376],
          ]);
          line(c, "#d7e0e659", 1.28, [
            [x + 2, -412],
            [x + 2, 372],
          ]);
          for (let y = -384; y < 369; y += 12) {
            c.fillStyle = "#09161b99";
            c.fillRect(x + 7, y, 2.2, 2.2);
          }
        }
        for (let y of [-216, -207, 118, 123, 246]) {
          line(c, "#16303b8a", 1.66, [
            [-385, y],
            [425, y],
          ]);
        }
        for (const [x, y, width, height] of [
          [-155, -156, 108, 76],
          [141, -182, 74, 63],
          [125, 41, 96, 56],
          [16, 56, 76, 47],
        ]) {
          panel(c, x, y, width, height, "#0d1d2ca8", "#0f1a260d", 8);
          for (const n of [-1, 1]) {
            c.fillStyle = "#deebed6a";
            c.fillRect(
              x + width / 2 + n * (width / 2 - 8),
              y + height / 2,
              3,
              3,
            );
          }
        }
        for (let x = -172; x < 255; x += 108) {
          panel(c, x, 139, 73, 24, "#1f313b99", "#101b29b4", 5);
          panel(c, x + 5, 141, 52, 17, "#455161", "#788590", 4);
          c.fillStyle = "#d4dade";
          c.fillRect(x + 11, 144, 35, 3);
        }
        c.fillStyle = "#f3f6f7";
        c.font = "italic 900 52px Arial";
        c.textAlign = "center";
        c.fillText(a.airline, 20, -28, 325);
        c.font = "bold 14px Arial";
        c.fillStyle = "#eff6f8";
        c.fillText(a.name + "   •   " + (k === 1 ? "02" : "01"), 9, -2);
        // Narrow hazard stripe and maintenance details.
        const front = k === -1 ? -347 : 357;
        c.fillStyle = "#fff7de";
        c.fillRect(front, -250, 4, 460);
        c.fillStyle = "#e84831";
        c.fillRect(front + 5, -250, 5, 460);
        c.fillStyle = "#f0f2ed";
        c.beginPath();
        c.moveTo(front - 22, 34);
        c.lineTo(front + 28, 34);
        c.lineTo(front + 4, -8);
        c.fill();
        c.fillStyle = "#dc472b";
        c.beginPath();
        c.moveTo(front - 18, 30);
        c.lineTo(front + 23, 30);
        c.lineTo(front + 4, -1);
        c.fill();
        for (let i = 0; i < 3300; i++) {
          c.fillStyle = random() < 0.55 ? "#1127330d" : "#ffffff09";
          c.fillRect(
            random() * 810 - 400,
            random() * 650 - 320,
            random() * 15,
            0.87,
          );
        }
        c.restore();
      }
    });
    pods.set(a.i, map);
  }
  return finishMaterial(
    new T.MeshStandardMaterial({ map: pods.get(a.i), side: T.DoubleSide }),
    shape,
    "cowling",
  );
}

// Each spoiler rotates around its own swept hinge. The recessed bay and ribs
// are visible through the gap, but do not add draws when the panels are stowed.
export function spoiler(parent, k, point, from, to) {
  const at = (t, u) => new T.Vector3(...point(t, u, 1, 0.027));
  const start = at(from, 0.542),
    end = at(to, 0.542);
  const panel = group(parent, ...start.toArray()),
    axle = end.clone().sub(start).normalize().multiplyScalar(k);
  const p = (t, u, dy = 0) =>
    at(t, u)
      .sub(start)
      .add(new T.Vector3(0, dy, 0))
      .toArray();
  face(panel, 0xd3dbe0, [
    p(from, 0.542),
    p(to, 0.542),
    p(to, 0.705),
    p(from, 0.705),
  ]);
  face(panel, 0x4e5b60, [
    p(from, 0.542, -0.021),
    p(to, 0.542, -0.021),
    p(to, 0.705, -0.021),
    p(from, 0.705, -0.021),
  ]);
  rod(panel, 0x697785, p(from, 0.705), p(to, 0.705), 0.017, 7);
  for (let i = 0; i <= 4; i++) {
    const t = from + ((to - from) * i) / 4;
    rod(panel, 0x85919a, p(t, 0.545, -0.025), p(t, 0.703, -0.025), 0.022, 6);
  }
  bake(panel);
  panel.visible = false;
  return { panel, axle, k };
}
