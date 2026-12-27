import * as T from "three";
import {
  mesh,
  group,
  texture,
  bake,
  box,
  rod,
  cyl,
  sphere,
  V,
} from "./mesh.js";
import { pad } from "./aircraft-deck.js";
import { switches, autopilotKeys } from "./panels.js";

const charcoal = 0x1a222a,
  black = 0x10161d,
  rubber = 0x0d1319,
  metal = 0x818d91,
  panel = 0x374452;
const PI = Math.PI;
function placard(g, x, y, z, w, h, map, lit = false) {
  const material = lit
    ? new T.MeshBasicMaterial({ map })
    : new T.MeshLambertMaterial({ map });
  return mesh(g, new T.PlaneGeometry(w, h), material, x, y, z);
}
function bolt(g, x, y, z, r = 0.0044) {
  cyl(g, metal, x, y, z, r, r, 0.002, 12).rotation.x = PI / 2;
  const slit = box(g, rubber, x, y, z + 0.00108, r * 1.39, r * 0.266, 0.0003);
  slit.rotation.z = 13 * x - 11 * y;
}
function windscreen(g) {
  // Sloped window posts, rubber channel, demister duct and sight datum.
  for (let k of [-1, 1]) {
    const x = k < 0 ? -0.704 : 0.54;
    const A = V(x * 0.814, 0.463, -0.822),
      B = V(x, -0.215, -1.007);
    const m = group(g, ...A.clone().lerp(B, 0.5).toArray());
    m.quaternion.setFromUnitVectors(V(0, 1, 0), A.clone().sub(B).normalize());
    const wide = k < 0 ? 0.057 : 0.065;
    pad(m, rubber, 0, 0, -0.015, wide + 0.03, 0.761, 0.051, 0.01);
    pad(m, charcoal, 0, 0, 0.007, wide + 0.014, 0.763, 0.047, 0.013);
    pad(m, panel, 0, 0, 0.025, wide, 0.756, 0.044, 0.013);
    for (const dir of [-1, 1]) {
      const u = wide * 0.5 * dir;
      box(m, 0x596876, u, 0.002, 0.039, 0.003, 0.694, 0.004);
      box(m, 0x182128, u * 0.79, 0.002, 0.046, 0.002, 0.715, 0.002);
    }
    for (let j = -3; j <= 3; j++) {
      for (let s of [-1, 1]) {
        const x = s * wide * 0.326;
        cyl(
          m,
          black,
          x,
          j * 0.091,
          0.047,
          0.00386,
          0.0046,
          0.0032,
          12,
        ).rotation.x = PI / 2;
        box(
          m,
          metal,
          x,
          j * 0.091,
          0.049,
          0.0042,
          0.00066,
          0.00042,
        ).rotation.z = 0.83 * j;
      }
    }
    pad(m, 0x262f38, 0, -0.285, 0.016, wide + 0.047, 0.081, 0.081, 0.015);
    pad(m, 0x28323b, 0, 0.294, 0.014, wide + 0.026, 0.114, 0.075, 0.011);
    pad(m, 0x161e23, 0, 0.066, 0.048, wide * 0.559, 0.117, 0.016, 0.005);
    if (k === 1) {
      for (let j of [-1, 0, 1]) {
        const d = group(m, j * 0.009, 0.062, 0.059);
        sphere(d, j === 0 ? 0xd44e33 : 0xdddddc, 0, 0, 0, 0.0053);
      }
      lineTrim(m, -0.019);
    } else {
      for (let i = 0; i < 9; i++)
        box(m, 0x323f49, 0, 0.025 + i * 0.01, 0.057, 0.024, 0.003, 0.004);
    }
    const duct = group(g, x - k * 0.174, -0.174, -0.941);
    pad(duct, black, 0, 0, 0, 0.271, 0.009, 0.074, 0.003);
    for (let j = 0; j < 12; j++) {
      const u = j * 0.02 - 0.11;
      box(duct, 0x353e46, u, 0.007, 0, 0.006, 0.004, 0.061).rotation.y = 0.49;
    }
  }
}
function lineTrim(g, y) {
  for (const i of [-1, 1]) {
    box(g, 0x71797e, i * 0.014, y, 0.049, 0.014, 0.002, 0.002);
    for (let j = 1; j < 4; j++)
      box(g, metal, i * 0.011, y - 0.01 * j, 0.049, 0.007, 0.0013, 0.002);
  }
}
// Actual instruments stay at the same calibrated UV coordinates as the mouse
// picking plane. Relief and cap artwork share the display texture.
function caps(display, front) {
  const sw = 0.00116875,
    sh = 0.446 / 410;
  const trim = group(display);
  for (const [id, name, x, y] of switches.concat(autopilotKeys)) {
    const small = x > 200 && x < 1375;
    const X = (x - 800) * sw,
      Y = (205 - y - 28) * sh;
    const w = small ? 39 : 93,
      h = small ? 38 : 47;
    pad(
      trim,
      0x1b2227,
      X,
      Y,
      0.0038,
      (w + 6) * sw,
      (h + 4) * sh,
      0.008,
      0.0032,
    );
    const geom = new T.PlaneGeometry(w * sw, h * sh);
    const uv = geom.attributes.uv;
    for (let j = 0; j < uv.count; j++)
      uv.setXY(
        j,
        (x + (uv.getX(j) - 0.5) * w) / 1600,
        1 - (28 + y - 2 + (0.5 - uv.getY(j)) * h) / 410,
      );
    mesh(display, geom, front, X, Y, 0.00825);
    box(
      trim,
      metal,
      X,
      Y + 0.5 * h * sh,
      0.00826,
      (w - 5) * sw,
      0.00082,
      0.00077,
    );
    for (let k of [-1, 1])
      box(
        trim,
        charcoal,
        X + k * (w * 0.5 + 1.8) * sw,
        Y,
        0.0045,
        0.002,
        h * sh,
        0.003,
      );
    if (!small) {
      for (let j = 0; j < 3; j++)
        box(
          trim,
          0x3b4853,
          X + (j - 1) * 0.011,
          Y - h * 0.52 * sh,
          0.008,
          0.006,
          0.0016,
          0.0012,
        );
    }
  }
  for (let side of [-1, 1]) {
    const x = side < 0 ? -0.79 : 0.78;
    for (const j of [-1, 1]) {
      pad(
        trim,
        0x15202a,
        x + j * 0.081,
        -0.027,
        0.006,
        0.006,
        0.363,
        0.009,
        0.002,
      );
      for (const y of [0.133, -0.003, -0.19])
        bolt(trim, x + j * 0.081, y, 0.011, 0.0028);
    }
  }
  for (const x of [-0.4535, 0.2936])
    box(trim, 0x26303a, x, 0.142, 0.002, 0.002, 0.079, 0.004);
  bake(trim);
}

function rowOfFlags(g, x, k) {
  const shell = group(g, x, -0.2025, -0.716);
  pad(shell, black, 0, 0, 0, 0.353, 0.046, 0.035, 0.006);
  pad(shell, 0x353d45, 0, 0, 0.014, 0.346, 0.042, 0.008, 0.003);
  for (let d of [-1, 1]) bolt(shell, d * 0.164, 0, 0.019, 0.0029);
  for (let n = 0; n < 5; n++)
    pad(shell, rubber, (n - 2) * 0.061, 0, 0.018, 0.057, 0.035, 0.007, 0.003);
  const map = texture(1024, 128);
  map.generateMipmaps = false;
  map.minFilter = T.LinearFilter;
  const surface = placard(shell, 0, 0, 0.02225, 0.303, 0.033, map, true);
  const context = map.image.getContext("2d");
  let old = "";
  return (f) => {
    const s = f.systems;
    const entries =
      k < 0
        ? [
            ["WARNING", f.stall || f.mach > f.a.mmo, 0],
            [
              "CAUTION",
              !s.genLeft || !s.genRight || (f.ias * 1.944 > 265 && f.gear),
              1,
            ],
            ["PARK BRK", f.park, 1],
            ["SPEED BRK", s.spoilers, 1],
            ["REV", s.reverse, 2],
          ]
        : [
            ["AP", f.autopilot, 2],
            ["A/THR", s.athr || f.autopilot === "app", 2],
            ["FD", s.fd, 2],
            ["GEAR DN", f.gearPos >= 0.985, 2],
            ["LAND", s.landingLight, 2],
          ];
    const signature =
      entries.map(([, v]) => Number(!!v)).join("") + s.bus + s.busTest;
    if (old === signature) return;
    old = signature;
    const c = context;
    c.clearRect(0, 0, 1024, 128);
    c.fillStyle = "#0c1318";
    c.fillRect(0, 0, 1024, 128);
    c.textAlign = "center";
    for (let i = 0; i < entries.length; i++) {
      const [name, on, colour] = entries[i],
        active = (on || s.busTest) && s.bus;
      const left = i * 204.8,
        ink = active ? ["#ff5542", "#ffae42", "#89f4bf"][colour] : "#5c666b";
      const grad = c.createLinearGradient(0, 0, 0, 128);
      grad.addColorStop(
        0,
        active ? ["#924034", "#875528", "#325951"][colour] : "#303639",
      );
      grad.addColorStop(
        0.7,
        active ? ["#611911", "#55351d", "#173e30"][colour] : "#161e22",
      );
      grad.addColorStop(1, "#151b20");
      c.fillStyle = grad;
      c.fillRect(left + 6, 5, 192, 117);
      c.fillStyle = ink;
      c.font = "bold 42px Arial";
      c.fillText(name, left + 102, 73, 169);
      c.fillRect(left + 61, 93, 82, 6);
    }
    map.needsUpdate = true;
  };
}
function plaque(g) {
  const badge = texture(1024, 128);
  const middle = group(g, 0, -0.2015, -0.72);
  pad(middle, 0x192128, 0, 0, 0.002, 0.292, 0.045, 0.036, 0.006);
  for (const side of [-1, 1]) bolt(middle, side * 0.134, 0, 0.022, 0.0032);
  placard(middle, 0, 0, 0.0206, 0.249, 0.03, badge, true);
  const c = badge.image.getContext("2d");
  let previous = -1;
  return (f) => {
    if (previous === f.a.i) return;
    previous = f.a.i;
    const a = f.a;
    const color = a.brand === "BOEING" ? "#393633" : "#253340";
    c.fillStyle = "#0b1116";
    c.fillRect(0, 0, 1024, 128);
    c.fillStyle = color;
    c.fillRect(6, 4, 1012, 120);
    c.fillStyle = "#d8d6c8";
    c.font = "bold 62px Menlo";
    c.textAlign = "left";
    c.fillText(["N321PF", "N738CR", "N789MD", "N359SR", "N388HZ"][a.i], 23, 87);
    c.fillStyle = "#75818a";
    c.fillRect(289, 23, 3, 81);
    c.fillStyle = "#e7e6dc";
    c.textAlign = "center";
    c.font = "bold 51px Arial";
    c.fillText(a.brand + "  " + a.name, 524, 81, 385);
    c.fillStyle = "#75818a";
    c.fillRect(740, 23, 3, 81);
    c.font = "bold 49px Menlo";
    c.fillStyle = "#e5d9b6";
    c.fillText("M " + a.mmo.toFixed(2), 882, 82);
    badge.needsUpdate = true;
  };
}

function rail(g) {
  for (let side of [-1, 1]) {
    const x = side * 0.696;
    pad(g, 0x1e262d, x, -0.213, -0.71, 0.225, 0.044, 0.039, 0.009);
    pad(g, 0x11191d, x, -0.213, -0.688, 0.202, 0.027, 0.008, 0.004);
    for (let j = 0; j < 19; j++)
      box(
        g,
        0x424a4d,
        x - 0.091 + j * 0.01,
        -0.214,
        -0.683,
        0.004,
        0.018,
        0.003,
      );
    for (let j of [-1, 1]) bolt(g, x + j * 0.107, -0.212, -0.687, 0.0032);
  }
  pad(g, 0x111b20, 0, -0.243, -0.747, 1.495, 0.021, 0.046, 0.009);
  pad(g, 0x283137, 0, -0.176, -0.757, 1.815, 0.023, 0.026, 0.008);
  box(g, 0x0d161b, 0, -0.177, -0.74, 1.812, 0.003, 0.003);
  for (let j = 2; j < 7; j++) {
    const x = -0.608 + j * 0.152;
    pad(g, 0x172027, x, -0.173, -0.876, 0.099, 0.018, 0.056, 0.004);
    for (let l = -4; l <= 4; l++)
      box(
        g,
        0x394046,
        x + l * 0.009,
        -0.163,
        -0.879,
        0.0024,
        0.002,
        0.034,
      ).rotation.y = 0.34;
  }
}
export function glareshield(body, display, front) {
  windscreen(body);
  caps(display, front);
  rail(body);
  const left = rowOfFlags(body, -0.355, -1),
    right = rowOfFlags(body, 0.355, 1),
    name = plaque(body);
  return (f) => {
    left(f);
    right(f);
    name(f);
  };
}
