import {
  upperRail,
  auxiliaryHardware,
  displayHardware,
  trimPlates,
} from "./deck-hardware.js";
import { deckAccessories } from "./deck-field.js";
import { combiner } from "./aircraft-combiner.js";
import { glareshield } from "./aircraft-glareshield.js";
import { deckFinish } from "./aircraft-deck-finish.js";
import { cabin, pad } from "./aircraft-deck.js";
import {
  dialList,
  panelTarget,
  overhead,
  pedestal,
  auxPoint,
  auxPanel,
} from "./panels.js";
import { setting } from "./avionics.js";
import * as T from "three";
import {
  group,
  V,
  box,
  rod,
  face,
  sphere,
  mesh,
  bake,
  cyl,
  texture,
} from "./mesh.js";
import { cockpit } from "./instruments.js";
import { darkness, evening } from "./time-of-day.js";
import { clamp } from "./flight.js";

export const views = [
  "驾驶舱",
  "机尾跟随",
  "左舷机翼",
  "右舷机翼",
  "机头前方",
  "垂直俯视",
  "前轮",
  "无遮挡",
];
export function pose(camera, p, f, view, look, tilt, zoom) {
  const { a } = f,
    L = a.len,
    H = a.deck,
    q = p.g.quaternion;
  p.g.visible = view !== 0 && view !== 7;
  function local(x, y, z) {
    return V(x, y, z).applyQuaternion(q).add(p.g.position);
  }
  const fov = (view === 0 ? 65 : view === 5 ? 51 : view === 6 ? 77 : 59) / zoom;
  if (fov !== camera.fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  camera.up.set(0, 1, 0);
  if (view === 0 || view === 7 || view === 6) {
    camera.position.copy(
      view === 6
        ? local(-0.6, 1.04, -L * 0.396)
        : local(-0.55, H + 1.25, -L * 0.435),
    );
    camera.quaternion.copy(q);
    camera.rotateY(-look);
    camera.rotateX((view === 6 ? -0.04 : -0.167) + tilt);
  } else if (view === 2 || view === 3) {
    const k = view === 2 ? -1 : 1;
    camera.position.copy(local(k * (a.dia * 0.52 + 0.08), H + 1.08, -L * 0.18));
    camera.up.applyQuaternion(q);
    camera.lookAt(local(k * a.span * 0.344, H - 0.12, L * 0.055));
    camera.rotateY(-look);
    camera.rotateX(tilt);
  } else if (view === 5) {
    camera.position.set(f.x, f.y + L * (1.89 + tilt), f.z);
    camera.up.set(Math.sin(f.h + look), 0, -Math.cos(f.h + look));
    camera.lookAt(f.x, f.y, f.z);
  } else {
    const az = f.h + look + (view === 1 ? -0.33 : Math.PI - 0.58);
    const d = view === 1 ? 1.6 : 1.22;
    camera.position.set(
      f.x - Math.sin(az) * L * d,
      f.y + L * ((view === 1 ? 0.6 : 0.185) + tilt),
      f.z + Math.cos(az) * L * d,
    );
    camera.position.y = Math.max(camera.position.y, f.y + 1.6);
    camera.lookAt(f.x, f.y + H + 2 + L * 0.042, f.z);
  }
}
// Interior uses its own depth buffer in metres, so scenery never clips through
// the instrument panel and moving the pilot's head reveals the side windows.
export function makeDeck() {
  const world = new T.Scene(),
    cam = new T.PerspectiveCamera(65, 1, 0.018, 6);
  const body = group(world),
    black = 0x131b22,
    panel = 0x425363,
    edge = 0x687886,
    seal = 0x080e14;
  const light = new T.DirectionalLight(0xfff1de, 2.25);
  const cabinFill = new T.HemisphereLight(0xe2f0ff, 0x768697, 1.98);
  world.add(light, cabinFill);
  cabin(body);
  const screen = texture(2400, 615);
  screen.generateMipmaps = false;
  screen.minFilter = T.LinearFilter;
  const front = new T.MeshBasicMaterial({ map: screen });
  front.userData.avionics = true;
  const display = mesh(
    body,
    new T.PlaneGeometry(1.87, 0.446),
    front,
    0,
    -0.493,
    -0.88,
  );
  display.rotation.x = -0.14;
  const beam = (x, y, z, w, h, d, color = panel) =>
    box(body, color, x, y, z, w, h, d);
  beam(0.12, -0.63, -1.081, 2.76, 0.72, 0.29, black);
  beam(0.12, -0.215, -0.904, 2.56, 0.051, 0.33, 0x1e2830);
  pad(body, seal, 0.12, -0.217, -0.741, 2.56, 0.038, 0.034, 0.011);
  beam(0.12, -0.184, -0.89, 2.51, 0.008, 0.255, 0x2c333b);
  const wipers = [];
  for (const k of [-1, 1]) {
    const outer = k < 0 ? -1.049 : 1.265;
    const at = k < 0 ? -0.704 : 0.54;
    const A = [at * 0.814, 0.46, -0.82],
      B = [at, -0.22, -1.018];
    rod(body, black, A, [0, 0.46, -0.84], 0.047);
    rod(body, black, A, [outer, 0.443, -0.12], 0.036);
    rod(
      body,
      seal,
      [outer, 0.43, -0.228 - k * 0.221],
      [outer, -0.349, -0.228 - k * 0.221],
      0.041,
    );

    rod(body, panel, B, [outer, -0.321, -0.12], 0.041);
    rod(body, black, [outer, -0.29, -0.11], [outer, -0.32, 0.78], 0.053);
    rod(body, seal, [outer, 0.42, -0.12], [outer, 0.42, 0.7], 0.05);
    beam(outer, -0.69, -0.11, 0.118, 0.785, 1.78);
    for (const y of [-0.427, -0.454, -0.481])
      beam(outer - k * 0.07, y, -0.34, 0.012, 0.012, 0.43, black);
    const arm = group(world, k * 0.798, -0.205, -1.05);
    wipers.push([k, arm]);
    rod(arm, seal, [0, 0, 0], [-k * 0.391, 0.054, -0.055], 0.007);
    rod(
      arm,
      black,
      [-k * 0.078, 0.025, -0.02],
      [-k * 0.391, 0.054, -0.055],
      0.004,
    );
    rod(
      arm,
      seal,
      [-k * 0.233, 0.061, -0.055],
      [-k * 0.6, 0.035, -0.055],
      0.006,
    );
    sphere(arm, seal, -k * 0.391, 0.054, -0.055, 0.013);
    bake(arm);
  }
  beam(0.135, 0.8, -0.22, 2.7, 0.15, 1.97, 0x344251);
  // Close the shell around the pilot and give the pedestal physical support.
  beam(0, -1.12, -0.1, 3, 0.1, 3, 0x222b31);
  beam(0.345, -1.04, -0.34, 0.465, 0.42, 0.85, 0x293038);
  beam(0.345, -0.94, -0.04, 0.486, 0.27, 0.31, 0x424e59);
  beam(0.345, -0.872, -0.604, 0.486, 0.31, 0.215, 0x26363e);
  beam(0.345, -0.842, -0.758, 0.486, 0.172, 0.175, 0x181f24);
  beam(0.18, -0.939, -0.889, 2.61, 0.38, 0.205, 0x222931);
  const brakePedals = [];
  for (const k of [-1, 1]) {
    const x = k < 0 ? -0.21 : 0.912;
    for (const i of [-1, 1]) {
      const pedal = group(world, x + 0.126 * i, -0.938, -0.738);
      pad(pedal, black, 0, 0, 0, 0.135, 0.174, 0.054, 0.011);
      for (let j = 0; j < 8; j++)
        box(pedal, edge, 0, 0.019 * j - 0.066, 0.032, 0.12, 0.005, 0.006);
      brakePedals.push(pedal);
      pedal.rotation.x = -0.28;
      rod(
        body,
        edge,
        [x + 0.126 * i, -1.08, -0.675],
        [x + 0.126 * i, -0.937, -0.778],
        0.026,
      );
    }
    beam(k < 0 ? -1.049 : 1.265, 0.559, -0.198, 0.11, 0.349, 1.54, 0x3e464f);
    rod(body, black, [k * 0.61, 0.469, -0.84], [k * 0.61, 0.529, -0.56], 0.032);
    beam(k * 0.7, 0.615, -0.787, 0.69, 0.334, 0.1, 0x414e5c);
  }
  beam(0, 0.627, -0.955, 2.2, 0.32, 0.16, 0x32393f);
  beam(0, -0.93, 0.827, 2.85, 3, 0.123, black);
  const buttons = [display],
    knobs = [],
    levers = [];
  display.userData.resolve = ({ x, y }) => panelTarget(x * 1600, (1 - y) * 410);
  function buttonMesh(m, id) {
    m.userData.resolve = () => id;
    buttons.push(m);
    return m;
  }
  for (const pedal of brakePedals) buttonMesh(bake(pedal), "brake");
  const aux = [];
  function plate(top) {
    const w = top ? 0.704 : 0.405,
      h = top ? 0.554 : 0.362;
    const groupPanel = top
      ? group(world, 0.165, 0.46, -0.477)
      : group(world, 0.345, -0.672, -0.43);
    groupPanel.rotation.x = top ? 0.87 : -1.08;
    box(groupPanel, seal, 0, 0, -0.034, w + 0.035, h + 0.032, 0.067);
    const t = texture(1200, top ? 945 : 660);
    t.generateMipmaps = false;
    t.minFilter = T.LinearFilter;
    for (const k of [-1, 1]) {
      box(
        groupPanel,
        edge,
        k * (w * 0.5 + 0.015),
        0,
        0.005,
        0.011,
        h + 0.026,
        0.019,
      );
      box(
        groupPanel,
        panel,
        0,
        k * (h * 0.5 + 0.014),
        0.004,
        w + 0.04,
        0.012,
        0.02,
      );
    }
    const m = mesh(
      groupPanel,
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map: t }),
      0,
      0,
      0.002,
    );
    m.material.userData.avionics = true;
    aux.push({ top, t, m });
    buttons.push(m);
    m.userData.resolve = ({ x, y }) => {
      const X = x * 800,
        Y = (1 - y) * (top ? 630 : 440);
      if (!top && X > 236 && X < 559) return "throttle";
      const entries = top ? overhead : pedestal;
      const index = entries.findIndex((_, i) => {
        const [u, v] = auxPoint(top, i);
        return Math.abs(X - u) < 82 && Math.abs(Y - v) < 59;
      });
      return entries[index]?.[0];
    };
    const entries = top ? overhead : pedestal;
    for (let i = 0; i < entries.length; i++) {
      const [X, Y] = auxPoint(top, i);
      const x = (X / 800 - 0.5) * w,
        y = (0.5 - Y / (top ? 630 : 440)) * h;
      // Each pushbutton cap samples the same atlas as its engraved surround.
      const height = top ? 630 : 440;
      const cap = new T.PlaneGeometry((w * 97) / 800, (h * 62) / height);
      const uv = cap.attributes.uv;
      for (let j = 0; j < uv.count; j++)
        uv.setXY(
          j,
          (X - 48.5 + uv.getX(j) * 97) / 800,
          1 - (Y + 47 - uv.getY(j) * 62) / height,
        );
      pad(
        groupPanel,
        0x111722,
        x,
        y - (h * 16) / height,
        0.008,
        (w * 97) / 800,
        (h * 62) / height,
        0.014,
      );
      const button = mesh(
        groupPanel,
        cap,
        m.material,
        x,
        y - (h * 16) / height,
        0.0155,
      );
      buttonMesh(button, entries[i][0]);
      for (const dir of [-1, 1]) {
        box(
          groupPanel,
          black,
          x + dir * 0.1 * w,
          y,
          0.007,
          0.006,
          0.179 * h * (top ? 1 : 1.46),
          0.012,
        );
        for (const k of [-1, 1])
          cyl(
            groupPanel,
            edge,
            x + dir * 0.091 * w,
            y + 0.073 * h * k,
            0.011,
            0.0028,
            0.003,
            0.006,
            10,
          ).rotation.x = Math.PI / 2;
      }
    }
    auxiliaryHardware(groupPanel, top);
    return groupPanel;
  }
  const overheadBody = plate(true);
  bake(overheadBody);
  const pedestalBody = plate(false);
  box(pedestalBody, 0x22313e, 0, 0, -0.115, 0.455, 0.38, 0.192);
  for (const k of [-1, 1]) {
    box(pedestalBody, 0x4b5660, k * 0.218, 0, -0.032, 0.01, 0.37, 0.095);
  }
  for (const k of [-1, 1]) {
    const x = 0.098 * k;
    const wheel = group(pedestalBody, x, 0.016, -0.004);
    rod(wheel, 0x172029, [-0.008, 0, 0], [0.008, 0, 0], 0.076, 44);
    for (let j = 0; j < 32; j++) {
      const a = (j * Math.PI) / 16;
      rod(
        wheel,
        j % 8 === 0 ? 0xbfcbcb : 0x353a40,
        [-0.008, 0.076 * Math.cos(a), 0.076 * Math.sin(a)],
        [0.008, 0.076 * Math.cos(a), 0.076 * Math.sin(a)],
        0.0034,
        6,
      );
    }
    buttonMesh(bake(wheel), "throttle");
  }
  for (const [id, , x, y] of dialList) {
    const knob = group(
      display,
      (x / 1600 - 0.5) * 1.87,
      (0.5 - (y + 28) / 410) * 0.446,
      0.002,
    );
    for (let j = 0; j < 3; j++) {
      const ring = cyl(
        knob,
        [seal, edge, 0xb1babe][j],
        0,
        0,
        0.006 + j * 0.009,
        0.019 - j * 0.002,
        0.02 - j * 0.002,
        0.012,
        28,
      );
      ring.rotation.x = Math.PI / 2;
    }
    for (let i = 0; i < 18; i++) {
      const a = (i * Math.PI) / 9;
      rod(
        knob,
        0x5e6974,
        [0.016 * Math.sin(a), 0.016 * Math.cos(a), 0.009],
        [0.0152 * Math.sin(a), 0.0152 * Math.cos(a), 0.029],
        0.00085,
        5,
      );
    }
    box(knob, seal, 0, 0.008, 0.031, 0.002, 0.012, 0.003);
    buttonMesh(bake(knob), id);
    knobs.push({ knob, id });
  }
  for (const [x, w] of [
    [375, 287],
    [703, 279],
    [1019, 252],
    [1285, 180],
  ]) {
    for (const side of [-1, 1]) {
      const bx = ((x - 800) * 1.87) / 1600;
      box(
        display,
        0x253440,
        bx + (side * ((w + 19) / 2) * 1.87) / 1600,
        -0.065,
        0.009,
        0.013,
        0.3,
        0.019,
      );
      box(
        display,
        black,
        bx,
        -0.064 + side * 0.147,
        0.009,
        ((w + 26) * 1.87) / 1600,
        0.011,
        0.019,
      );
      for (const j of [-1, 1])
        cyl(
          display,
          edge,
          bx + (((j * (w + 14)) / 2) * 1.87) / 1600,
          -0.064 + side * 0.147,
          0.019,
          0.0032,
          0.003,
          0.002,
          12,
        ).rotation.x = Math.PI / 2;
    }
  }
  for (let i = 0; i < 4; i++) {
    const t = group(pedestalBody, 0, 0.005, 0.006);
    rod(t, panel, [0, 0, 0], [0, 0, 0.087], 0.008);
    rod(t, 0x101214, [-0.016, 0, 0.087], [0.016, 0, 0.087], 0.017, 24);
    for (let n = -2; n <= 2; n++)
      rod(
        t,
        0x343941,
        [-0.015, 0.004 * n, 0.102 - Math.abs(n) * 0.00096],
        [0.015, 0.004 * n, 0.102 - Math.abs(n) * 0.00096],
        0.00078,
        6,
      );
    rod(t, 0x82949a, [0, -0.022, 0.071], [0, 0, 0.077], 0.005);
    rod(t, 0x171f25, [-0.015, -0.025, 0.07], [0.015, -0.025, 0.07], 0.007);
    box(t, 0x859295, 0, 0.004, 0.099, 0.018, 0.004, 0.003);
    buttonMesh(bake(t), "throttle");
    levers.push(t);
  }
  for (let i = 0; i < 21; i++) {
    const x = -0.66 + i * 0.069;
    box(body, seal, x, -0.189, -0.917, 0.04, 0.004, 0.112);
  }
  const trim = texture(1024, 256, (c) => {
    const image = c.createImageData(1024, 256);
    for (let i = 0; i < image.data.length; i += 4) {
      const n = 19 * (0.5 + 0.5 * Math.sin(i * 7.31));
      image.data.set([n + 33, n + 41, n + 49, 255], i);
    }
    c.putImageData(image, 0, 0);
    c.fillStyle = "#10151b";
    for (let i = 0; i < 3; i++) c.fillRect(0, 160 + i * 13, 1024, 7);
    c.strokeStyle = "#75818c";
    c.lineWidth = 1.5;
    c.setLineDash([7, 4]);
    c.strokeRect(3, 218, 1018, 26);
  });
  const glarePad = mesh(
    body,
    new T.PlaneGeometry(2.45, 0.265),
    new T.MeshStandardMaterial({ map: trim, roughness: 0.81 }),
    0.09,
    -0.179,
    -0.892,
  );
  glarePad.rotation.x = -Math.PI / 2;
  const handle = group(world, -0.685, -0.571, -0.61);
  pad(body, panel, -0.719, -0.737, -0.368, 0.332, 0.245, 0.65, 0.044);
  pad(body, 0x26323b, -0.717, -0.618, -0.601, 0.296, 0.092, 0.193, 0.023);
  pad(body, 0x333d46, -0.718, -0.794, -0.355, 0.316, 0.473, 0.66, 0.036);
  pad(body, 0x19252d, -0.711, -0.575, -0.38, 0.342, 0.053, 0.25, 0.014);
  for (const k of [-1, 1])
    for (const m of [-1, 1]) {
      cyl(
        body,
        edge,
        -0.71 + 0.146 * m,
        -0.546,
        -0.38 + 0.104 * k,
        0.006,
        0.006,
        0.004,
        10,
      );
      cyl(
        body,
        0x17212b,
        -0.71 + 0.146 * m,
        -0.542,
        -0.38 + 0.104 * k,
        0.003,
        0.003,
        0.004,
        8,
      );
    }
  cyl(body, edge, -0.685, -0.571, -0.61, 0.078, 0.078, 0.007, 42);
  cyl(body, seal, -0.685, -0.568, -0.61, 0.068, 0.068, 0.007, 42);
  for (let i = 0; i <= 20; i++) {
    const a = (i - 10) * 0.15;
    box(
      body,
      edge,
      -0.685 + 0.083 * Math.sin(a),
      -0.568,
      -0.61 - 0.083 * Math.cos(a),
      0.002,
      0.003,
      i % 5 === 0 ? 0.014 : 0.006,
    );
  }
  const decal = texture(512, 128, (c) => {
    c.fillStyle = "#1a2530";
    c.fillRect(0, 0, 512, 128);
    c.strokeStyle = "#e6e1cc";
    c.lineWidth = 5;
    c.strokeRect(6, 6, 500, 116);
    c.fillStyle = "#e9e5cd";
    c.font = "bold 56px Menlo";
    c.fillText("NOSE WHEEL", 75, 86);
  });
  mesh(
    body,
    new T.PlaneGeometry(0.128, 0.031),
    new T.MeshBasicMaterial({ map: decal }),
    -0.686,
    -0.544,
    -0.532,
  ).rotation.x = -Math.PI / 2;
  rod(handle, seal, [0, -0.01, 0], [0, 0.024, 0], 0.017);
  rod(handle, black, [-0.078, 0.03, 0], [0.078, 0.03, 0], 0.016, 18);
  box(handle, edge, 0, 0.047, 0, 0.008, 0.002, 0.022);
  // Finger grip and mechanical steering release above the rotary base.
  pad(handle, black, -0.009, 0.041, -0.024, 0.056, 0.032, 0.058, 0.012);
  cyl(handle, edge, -0.012, 0.058, -0.032, 0.018, 0.019, 0.007, 20);
  cyl(handle, black, -0.012, 0.063, -0.032, 0.015, 0.015, 0.005, 20);
  box(handle, 0xd1d5ca, -0.012, 0.066, -0.032, 0.002, 0.001, 0.015);
  buttonMesh(bake(handle), "tiller");
  const yoke = group(world, -0.16, -0.603, -0.533);
  for (const k of [-1, 1]) {
    rod(yoke, seal, [0, 0, 0], [k * 0.129, 0.013, 0], 0.025);
    rod(yoke, black, [k * 0.129, 0.013, 0], [k * 0.145, 0.112, 0.035], 0.022);
    sphere(yoke, 0xbd3e30, k * 0.145, 0.116, 0.035, 0.011);
  }
  pad(yoke, black, 0, 0, 0, 0.093, 0.082, 0.078, 0.014);
  for (const k of [-1, 1]) {
    for (let j = 1; j < 6; j++)
      sphere(
        yoke,
        0x242c33,
        k * (0.128 + 0.002 * j),
        0.019 + 0.012 * j,
        0.005 + 0.004 * j,
        0.024,
        0.012,
        0.021,
      );
    pad(yoke, 0x232b32, k * 0.129, 0.11, 0.03, 0.061, 0.045, 0.042, 0.008);
    box(yoke, 0x8b959b, k * 0.11, 0.114, 0.053, 0.013, 0.019, 0.009);
    box(yoke, 0xe2e8ee, k * 0.039, 0.034, 0.042, 0.003, 0.005, 0.006);
  }
  box(yoke, 0x666b6a, 0, 0.031, 0.042, 0.056, 0.005, 0.011);
  box(yoke, 0xb5b4a4, 0, -0.003, 0.042, 0.063, 0.049, 0.003);
  for (let j = 0; j < 7; j++)
    box(
      yoke,
      0x2e3133,
      0,
      0.014 - j * 0.006,
      0.044,
      0.041 + 0.002 * (j % 4),
      0.001,
      0.002,
    );
  rod(yoke, edge, [0, -0.027, 0], [0, -0.42, -0.09], 0.035);
  const stick = group(world, -0.69, -0.529, -0.369);
  for (let i = 0; i < 5; i++)
    sphere(
      stick,
      0x1b2126,
      0.011,
      0.039 + i * 0.012,
      -0.012,
      0.024,
      0.009,
      0.023,
    );
  beam(-0.702, -0.611, -0.144, 0.248, 0.089, 0.219, 0x131a24);
  for (const k of [-1, 1]) {
    beam(-0.702 + 0.098 * k, -0.564, -0.144, 0.004, 0.003, 0.21, edge);
    beam(-0.702, -0.564, -0.144 + k * 0.093, 0.194, 0.003, 0.003, edge);
  }
  for (const x of [-0.83, -0.57])
    for (let j = 0; j < 3; j++)
      beam(x, -0.552, -0.427 + j * 0.057, 0.017, 0.009, 0.029, edge);
  rod(stick, black, [0, -0.04, 0], [0, 0.104, -0.027], 0.027, 16);
  for (let j = 0; j < 5; j++)
    cyl(
      stick,
      0x10161d,
      0,
      -0.011 + j * 0.009,
      0,
      0.062 - j * 0.008,
      0.05 - j * 0.007,
      0.011,
      24,
    );
  pad(stick, black, 0, 0.1, -0.034, 0.079, 0.046, 0.056, 0.016);
  rod(stick, edge, [-0.025, 0.118, -0.025], [-0.012, 0.118, -0.025], 0.008, 18);
  sphere(stick, 0xd34029, 0.017, 0.111, -0.021, 0.014);
  pad(body, 0x35404b, 1.132, -0.775, -0.38, 0.148, 0.455, 0.426, 0.031);
  pad(body, 0x131c22, 1.132, -0.551, -0.38, 0.131, 0.014, 0.247, 0.005);
  displayHardware(display);
  const rails = upperRail(world);
  const updateAccessories = deckAccessories(world, body, buttons);
  const updateGlare = glareshield(body, display, front);
  bake(pedestalBody);
  bake(body);
  buttonMesh(bake(stick), "stick");
  buttonMesh(bake(yoke), "stick");
  const secondYoke = yoke.clone();
  secondYoke.position.x = 0.857;
  world.add(secondYoke);
  const secondStick = stick.clone();
  secondStick.position.x = 1.128;
  secondStick.scale.x = -1;
  world.add(secondStick);
  const updateHUD = combiner(world);
  const updateFinish = deckFinish(world);
  const ctx = screen.image.getContext("2d");
  const pointer = new T.Raycaster();
  let prev = -1,
    previousFlight;
  return {
    hit(x, y) {
      pointer.setFromCamera({ x, y }, cam);
      for (const hit of pointer.intersectObjects(buttons, false)) {
        let obj = hit.object,
          visible = true;
        while (obj) {
          if (!obj.visible) visible = false;
          obj = obj.parent;
        }
        if (visible) return hit.object.userData.resolve(hit.uv);
      }
    },
    draw(renderer, camera, f, look, tilt, time, map) {
      cam.aspect = camera.aspect;
      cam.fov = camera.fov;
      cam.updateProjectionMatrix();
      cam.rotation.set(-0.167 + tilt, -look, 0, "YXZ");
      rails(f);
      updateHUD(f, look, tilt, time);
      updateAccessories(f, time, look, tilt);
      updateGlare(f);
      updateFinish(f, light);
      yoke.visible = f.a.brand === "BOEING";
      stick.visible = !yoke.visible;
      yoke.rotation.z = -(f.steering * 0.41 + f.rollRate * 1.1);
      stick.rotation.z = -f.systems.stickX * 0.31;
      const sys = f.systems;
      for (const pedal of brakePedals)
        pedal.rotation.x = f.brake ? -0.04 : -0.28;
      const leverCount = f.a.i === 4 ? 4 : 2;
      levers.forEach((t, i) => {
        t.visible = i < leverCount;
        t.position.x = (i - (leverCount - 1) / 2) * 0.035;
        t.rotation.x = 0.62 - f.throttle * 1.35 + (sys.reverse ? 0.38 : 0);
      });
      handle.rotation.y = -f.steering * 0.86;
      yoke.rotation.x = stick.rotation.x = -sys.stickY * 0.34;
      secondYoke.visible = yoke.visible;
      secondStick.visible = stick.visible;
      secondYoke.rotation.copy(yoke.rotation);
      for (const [k, arm] of wipers) {
        const upper = f.a.i >= 3;
        const sweep =
          sys.bus && sys.wiper ? 0.71 - 0.71 * Math.cos(f.simTime * 4.7) : 0;
        if (upper) {
          arm.position.set(k < 0 ? -0.586 : 0.453, 0.342, -0.853);
          arm.scale.set(0.762, -0.935, 1);
          arm.rotation.z = k * (0.028 + sweep);
        } else {
          arm.position.set(k * 0.798, -0.205, -1.05);
          arm.scale.set(1, 1, 1);
          arm.rotation.z = -k * sweep;
        }
      }
      for (const { knob, id } of knobs) {
        const val =
          id === "dim" || id === "brightness"
            ? sys[id] * 10
            : id === "autobrake"
              ? sys.autobrake
              : setting(f, id);
        knob.rotation.z =
          -Number(val) * (id === "altitude" || id === "vs" ? 0.002 : 0.22);
      }
      light.intensity =
        sys.bus && sys.flood
          ? 4.4
          : 2.25 * (1 - 0.83 * darkness.value - 0.38 * evening.value);
      cabinFill.intensity =
        1.98 * (1 - 0.8 * darkness.value - 0.26 * evening.value);
      light.color.set(evening.value ? 0xffc38c : 0xfff1de);
      front.color.setScalar(sys.bus ? 0.38 + sys.dim * 0.62 : 1);
      if (time - prev > 0.049 || f !== previousFlight) {
        for (const { top, t, m } of aux) {
          auxPanel(t.image.getContext("2d"), f, top ? "overhead" : "pedestal");
          trimPlates(t.image.getContext("2d"), f, top);
          t.needsUpdate = true;
          m.material.color.setScalar(sys.bus && sys.backlight ? 1 : 0.66);
        }
        ctx.setTransform(1.5, 0, 0, 1.5, 0, 0);
        ctx.clearRect(0, 0, 1600, 410);
        cockpit(ctx, 1600, 890, f);
        if (map && sys.bus && !sys.ndMode) {
          ctx.save();
          ctx.fillStyle = "#060e16";
          ctx.fillRect(560, 134, 290, 264);
          ctx.translate(703, 259);
          ctx.scale(1.205, 1.205);
          ctx.translate(-600, -772);
          map(ctx);
          ctx.restore();
        }
        screen.needsUpdate = true;
        prev = time;
        previousFlight = f;
      }
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(world, cam);
      renderer.autoClear = true;
    },
  };
}
