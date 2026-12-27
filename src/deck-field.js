import { tabletChart, tabletMenu } from "./tablet-pages.js";
import { destinations } from "./world.js";
import * as T from "three";
import { group, box, mesh, rod, texture, cyl, bake } from "./mesh.js";
import { pad } from "./aircraft-deck.js";
import { heading } from "./instruments.js";
import { pressureAltitude } from "./avionics.js";
import { kt } from "./flight.js";

const bezel = 0x15212b,
  carbon = 0x11171b,
  frame = 0x394658,
  alloy = 0x8c979d;
const names = ["A320neo", "737-800", "787-9", "A350-900", "A380-800"];

// The paper card is static. The data shown comes from the simulation, not a
// real operator's performance manual or a navigable departure procedure.
function tabletDisplay(ctx, f, firstOfficer) {
  const paper = f.a.i === 1,
    lit = f.systems.bus;
  const dark = paper ? "#e5dfca" : "#0f202f",
    bright = paper ? "#252525" : "#e8f4fc";
  const mark = paper ? "#985234" : "#6be1f9",
    light = paper ? "#666053" : "#8fa5b8";
  const fill = (x, y, w, h, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
  const txt = (
    s,
    x,
    y,
    size,
    color = bright,
    align = "left",
    family = "Arial",
  ) => {
    ctx.font = "600 " + size + "px " + family;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(s, x, y);
  };
  fill(0, 0, 960, 620, paper ? dark : "#070e16");
  if (!lit && !paper) return;
  fill(0, 0, 960, 56, paper ? "#c0bcab" : "#244358");
  txt("SKYPORT", 32, 39, 30);
  txt(names[f.a.i], 473, 39, 28, mark, "center");
  txt("KSFO   /   N0" + (f.a.i + 1), 923, 39, 25, bright, "right");
  if (paper) {
    txt("GROUND   /   737-800", 40, 125, 42);
    for (const [i, [label, value]] of [
      ["PARKING BRAKE", "SET"],
      ["FLAPS", "1"],
      ["RUNWAY", "28R"],
      ["STEERING", "CHECK"],
      ["ROTATE", Math.round(f.a.vr * kt) + " KT"],
      ["V REF", Math.round(f.a.ref * kt) + " KT"],
    ].entries()) {
      const y = 198 + i * 66;
      fill(42, y + 19, 875, 1, light);
      txt(label, 42, y, 35);
      txt(value, 913, y, 35, mark, "right");
    }
    return;
  }
  const page = f.systems.tabletPage ?? (firstOfficer ? 3 : 0);
  tabletMenu(ctx, page);
  if (page === 1 || page === 2) {
    tabletChart(ctx, f, page === 1);
    return;
  }
  firstOfficer = page === 3;
  const state = f.ground && !f.landed ? "DEPARTURE" : "ARRIVAL";
  const route = f.r;
  const goal = state === "DEPARTURE" ? destinations[0] : route;
  const direction = heading(goal.h);
  const km = Math.hypot(f.x - goal.x, f.z - goal.z) / 1000;
  txt(
    firstOfficer ? "AIRCRAFT STATUS" : state + "  /  " + goal.code,
    38,
    115,
    35,
  );
  txt("RWY " + goal.id, 924, 115, 35, mark, "right");
  const rows = firstOfficer
    ? [
        ["AIR DATA", Math.round(f.ias * kt) + " KT"],
        ["ALTITUDE", pressureAltitude(f) + " FT"],
        ["BATTERY", Math.round(f.systems.charge * 100) + " %"],
        ["ENGINE L", Math.round(f.systems.spoolLeft * 100) + " %"],
        ["ENGINE R", Math.round(f.systems.spoolRight * 100) + " %"],
      ]
    : [
        ["RWY LENGTH", Math.round(goal.len) + " M"],
        ["TRUE HDG", direction + "°"],
        ["V ROTATE", Math.round(f.a.vr * kt) + " KT"],
        ["V REF", Math.round(f.a.ref * kt) + " KT"],
        ["MASS", Math.round(f.a.m / 1000) + " T"],
      ];
  for (const [i, [label, value]] of rows.entries()) {
    let y = 145 + 76 * i;
    fill(38, y, 466, 68, i % 2 === 0 ? "#203848" : "#162d3d");
    txt(label, 58, y + 45, 25, light);
    txt(value, 486, y + 46, 31, bright, "right", "Menlo");
  }
  fill(520, 145, 402, 371, "#182f40");
  ctx.save();
  ctx.translate(721, 326);
  ctx.rotate(goal.h);
  fill(-22, -122, 44, 244, "#848f91");
  for (let i = -5; i <= 5; i++) fill(-2, i * 18, 4, 9, "#f2f6ef");
  fill(-19, -118, 38, 6, "#e1eff3");
  fill(-19, 114, 38, 6, "#e1eff3");
  fill(-2, 129, 4, 39, mark);
  ctx.restore();
  txt("N", 721, 179, 24, bright, "center");
  txt(km.toFixed(1) + " KM", 902, 495, 24, mark, "right");
}

function fieldUnit(world, firstOfficer, buttons) {
  const sign = firstOfficer ? 1 : -1;
  const unit = group(
    world,
    firstOfficer ? 0.953 : -0.732,
    firstOfficer ? -0.102 : -0.302,
    firstOfficer ? -0.342 : -0.426,
  );
  unit.rotation.order = "YXZ";
  unit.rotation.y = -sign * 1.161;
  unit.rotation.x = -0.358;
  // Isolated articulated mount, including edge bumpers and retaining jaw.
  pad(unit, blackC, 0, 0, -0.013, 0.339, 0.237, 0.031, 0.013);
  pad(unit, frame, 0, 0, 0.002, 0.331, 0.231, 0.019, 0.009);
  pad(unit, bezel, 0, 0, 0.014, 0.312, 0.206, 0.012, 0.008);
  pad(unit, carbon, 0, 0, -0.045, 0.118, 0.156, 0.065, 0.024);
  rod(
    unit,
    alloy,
    [0, -0.039, -0.06],
    [0.18 * sign, -0.074, -0.163],
    0.014,
    12,
  );
  box(unit, frame, 0.18 * sign, -0.077, -0.163, 0.073, 0.11, 0.035);
  for (let k of [-1, 1]) {
    pad(unit, carbon, k * 0.164, 0, 0.004, 0.021, 0.137, 0.038, 0.005);
    for (let v of [-1, 1]) {
      pad(unit, alloy, 0.152 * k, 0.103 * v, 0.014, 0.018, 0.019, 0.018, 0.003);
      cyl(
        unit,
        0x394355,
        0.152 * k,
        0.103 * v,
        0.024,
        0.004,
        0.004,
        0.002,
        12,
      ).rotation.x = Math.PI / 2;
    }
  }
  for (let i = 0; i < 3; i++)
    box(unit, 0x758491, -0.163, 0.022 * i - 0.02, 0.026, 0.011, 0.014, 0.004);
  const t = texture(960, 620);
  t.minFilter = T.LinearFilter;
  t.generateMipmaps = false;
  const mat = new T.MeshBasicMaterial({ map: t });
  mesh(unit, new T.PlaneGeometry(0.293, 0.189), mat, 0, 0, 0.0201);
  const glass = mesh(
    unit,
    new T.PlaneGeometry(0.298, 0.192),
    new T.MeshBasicMaterial({
      map: reflection(),
      transparent: true,
      opacity: 0.244,
      depthWrite: false,
    }),
    0,
    0,
    0.0206,
  );
  glass.renderOrder = 3;
  glass.userData.resolve = ({ x, y }) => {
    if (!previous || previous.a.i === 1 || !previous.systems.bus) return null;
    if (y < 0.128) return "tablet" + Math.min(3, Math.floor(x * 4));
    return "tabletMap";
  };
  buttons.push(glass);
  bake(unit);
  let prev = -1,
    previous,
    prevPage,
    litBefore;
  return (f, time, look, tilt) => {
    unit.visible = firstOfficer ? look > 0.14 : look < -0.054;
    if (!unit.visible) return;
    const stationary = f.a.i === 1;
    unit.rotation.y = -sign * (stationary ? 1.24 : 1.161);
    mat.color.setScalar(stationary ? 0.839 : 0.53 + f.systems.dim * 0.47);
    if (
      prev < 0 ||
      previous !== f ||
      prevPage !== f.systems.tabletPage ||
      time - prev > 0.18 ||
      !litBefore !== !f.systems.bus
    ) {
      tabletDisplay(t.image.getContext("2d"), f, firstOfficer);
      t.needsUpdate = true;
      prev = time;
      previous = f;
      prevPage = f.systems.tabletPage;
      litBefore = f.systems.bus;
    }
  };
}
let glare;
const blackC = 0x161a20;
function reflection() {
  return (glare ??= texture(512, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, h);
    for (let [k, a] of [
      [0, 0.96],
      [0.18, 0.69],
      [0.39, 0.11],
      [0.405, 0.51],
      [0.42, 0.09],
      [1, 0.36],
    ])
      g.addColorStop(k, "rgba(184,216,240," + a + ")");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }));
}
function paperTray(g, side) {
  const x = side < 0 ? -0.188 : 0.916;
  const tray = group(g, x, -0.793, -0.774);
  pad(tray, 0x212b31, 0, 0, 0, 0.469, 0.107, 0.21, 0.024);
  pad(tray, 0x6d7882, 0, 0, 0.109, 0.417, 0.069, 0.011, 0.004);
  pad(tray, carbon, 0, 0, 0.117, 0.407, 0.061, 0.011, 0.004);
  pad(tray, 0x48535e, 0, 0.001, 0.124, 0.369, 0.053, 0.019, 0.006);
  pad(tray, 0x161e26, 0, 0.003, 0.135, 0.115, 0.022, 0.012, 0.005);
  for (let k of [-1, 1])
    box(tray, 0xa9b3bd, 0.149 * k, 0, 0.135, 0.023, 0.013, 0.004);
}
function utilities(g) {
  for (let k of [-1, 1]) {
    const x = k < 0 ? -0.927 : 1.181;
    const side = group(g, x, -0.314, -0.204);
    side.rotation.y = k < 0 ? 1.521 : -1.521;
    // Oxygen mask hatch, service tags and a ribbed ventilation nozzle.
    pad(side, carbon, 0, -0.21, 0.003, 0.154, 0.138, 0.053, 0.012);
    pad(side, frame, 0, -0.21, 0.026, 0.147, 0.119, 0.014, 0.007);
    pad(side, alloy, 0, -0.21, 0.037, 0.053, 0.038, 0.008, 0.003);
    pad(side, 0x922d26, 0, -0.21, 0.041, 0.044, 0.023, 0.004, 0.002);
    const cup = group(side, -0.27 * k, -0.234, 0.048);
    pad(cup, 0x283441, 0, -0.037, 0, 0.174, 0.063, 0.169, 0.024);
    cyl(cup, alloy, 0, 0, 0, 0.073, 0.063, 0.016, 36);
    cyl(cup, 0x0c141e, 0, 0.008, 0, 0.062, 0.065, 0.007, 36);
    for (let n = 0; n < 4; n++) {
      const a = n * Math.PI * 0.5;
      box(
        cup,
        0x48525c,
        0.059 * Math.sin(a),
        0.013,
        0.059 * Math.cos(a),
        0.026,
        0.012,
        0.014,
      ).rotation.y = a;
    }
    const light = group(side, 0, -0.009, 0.037);
    pad(light, 0x141c26, 0, 0, 0, 0.12, 0.04, 0.031);
    for (let j = 0; j < 8; j++)
      box(
        light,
        0xdac495,
        -0.044 + j * 0.012,
        -0.017,
        0.004,
        0.008,
        0.011,
        0.018,
      );
  }
}
export function deckAccessories(world, body, buttons) {
  const left = fieldUnit(world, false, buttons),
    right = fieldUnit(world, true, buttons);
  const trays = group(world);
  for (let k of [-1, 1]) paperTray(trays, k);
  bake(trays);
  utilities(body);
  return (f, time, look, tilt) => {
    left(f, time, look, tilt);
    right(f, time, look, tilt);
    trays.visible = f.a.brand === "AIRBUS";
  };
}
