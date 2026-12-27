import { primary, standby, propulsion } from "./deck-displays.js";
import { trip } from "./routes.js";
import { setting, clockText, electrical } from "./avionics.js";
import { dialList, autopilotKeys, switches, switchState } from "./panels.js";
import { kt, rad } from "./flight.js";
export const heading = (h) =>
  String(((Math.round(h / rad) % 360) + 360) % 360).padStart(3, "0");
const lime = "#70f4b2",
  cyan = "#79dff8",
  amber = "#ffb755",
  ink = "#060e16",
  white = "#e9f2f6",
  magenta = "#fd7afe";
export function cockpit(c, W, H, f) {
  const w = 1600;
  c.save();
  c.scale(W / w, W / w);
  const color = ["#445d73", "#615850", "#394755", "#394e62", "#3c5263"][f.a.i];
  const grad = (y, b, ...stops) => {
    let g = c.createLinearGradient(0, y, 0, b);
    stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
    return g;
  };
  function rect(x, y, w, h, fill, r = 0, stroke) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fillStyle = fill;
    c.fill();
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = 1.5;
      c.stroke();
    }
  }
  function poly(points, fill, stroke) {
    c.beginPath();
    for (let [x, y] of points) c.lineTo(x, y);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = 3;
      c.stroke();
    }
  }
  function line(x, y, X, Y, col, width = 2) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.lineWidth = width;
    c.strokeStyle = col;
    c.stroke();
  }
  function txt(
    s,
    x,
    y,
    size = 15,
    col = white,
    align = "center",
    font = "Menlo, monospace",
  ) {
    c.fillStyle = col;
    c.textAlign = align;
    c.font = "600 " + size + "px " + font;
    c.fillText(s, x, y);
  }
  function circle(x, y, r, fill, stroke) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = fill;
    c.fill();
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = 2;
      c.stroke();
    }
  }
  // Draw the dashboard onto the texture of the 3D instrument console.
  c.translate(0, 28);
  rect(-1100, 38, 3800, 550, grad(28, 430, "#131a22", color, "#1d262f"));
  poly(
    [
      [-1300, 94],
      [98, 2],
      [392, -24],
      [1256, -24],
      [1590, 5],
      [2900, 94],
    ],
    grad(-24, 68, "#394450", "#0b1016", "#121b24"),
  );
  rect(
    187,
    -9,
    1230,
    94,
    grad(-12, 84, "#53606a", "#242f3c", "#121923"),
    14,
    "#0e141c",
  );
  rect(197, 3, 1210, 76, color, 8, "#11191f");
  const hdg = heading(f.h),
    s = f.systems,
    lit = s.backlight && s.bus;
  const label = lit ? "#ffe4b4" : "#d0d8db";
  const selected = ["speed", "heading", "altitude", "vs"];
  const boeing = f.a.brand === "BOEING";
  for (let i = 0; i < 4; i++) {
    const x = 512 + i * 159,
      id = selected[i];
    txt(
      (boeing
        ? ["IAS   KT", "HEADING", "ALTITUDE", "VERT SPEED"]
        : ["SPD • KT", "HDG • T", "ALT • FT", "V/S • FPM"])[i],
      x,
      17,
      11,
      label,
    );
    rect(x - 46, 20, 92, 25, "#0a1118", 3, "#1e2830");
    if (s.bus)
      txt(
        id === "heading"
          ? String(setting(f, id)).padStart(3, "0")
          : id === "vs" && s.vs === null
            ? "-----"
            : setting(f, id),
        x,
        40,
        20,
        boeing ? white : amber,
      );
  }
  for (const [id, name, x, y] of dialList) {
    if (selected.includes(id)) continue;
    txt(name, x, 18, 11, label);
    for (let i = -5; i <= 5; i++)
      line(
        x + Math.sin(i * 0.4) * 21,
        y - Math.cos(i * 0.4) * 21,
        x + Math.sin(i * 0.4) * 25,
        y - Math.cos(i * 0.4) * 25,
        label,
        1.4,
      );
    if (s.bus) txt(setting(f, id), x, 77, 11, cyan);
  }
  for (const [id, name, x] of autopilotKeys) {
    rect(x - 21, 23, 42, 42, "#111d28", 4, "#0c1119");
    rect(x - 19, 24, 38, 36, grad(24, 60, "#45515d", "#19252f"), 4);
    rect(
      x - 13,
      30,
      26,
      5,
      s.bus && (setting(f, id) || s.busTest) ? lime : "#222f38",
    );
    txt(
      boeing
        ? { ap: "CMD", athr: "A/T", app: "APP", fd: "FD" }[id] || name
        : name,
      x,
      52,
      10,
      label,
    );
  }
  for (const [id, name, x, y] of switches) {
    const status = switchState(f, id),
      lit = s.bus && (s.busTest || (status !== "OFF" && status !== "UP"));
    rect(x - 52, y - 28, 104, 57, "#182630", 6, "#536371");
    rect(
      x - 48,
      y - 25,
      96,
      46,
      grad(y - 25, y + 22, "#506273", "#243240"),
      5,
      "#0d1720",
    );
    txt(name, x, y - 7, 13, label);
    rect(x - 37, y - 2, 74, 20, "#0c151e", 3);
    txt(
      status,
      x,
      y + 13,
      13,
      lit ? (status === "TRANSIT" ? amber : lime) : "#86939e",
    );
  }
  txt(f.a.brand, 122, 70, 14, label);
  txt(f.a.name, 122, 89, 14, white);
  txt("EFIS", 1473, 70, 14, label);
  txt("CONTROL", 1473, 89, 11, white);
  for (const x of [209, 1393])
    for (const y of [14, 68]) {
      circle(x, y, 5, "#202a32");
      line(x - 3, y - 2, x + 3, y + 2, "#66717c");
    }
  function screen(x, w) {
    rect(
      x - 17,
      92,
      w + 34,
      292,
      grad(92, 337, "#222d37", "#111920"),
      14,
      "#5a6367",
    );
    rect(x - 5, 103, w + 10, 270, ink, 5, "#04070a");
  }
  screen(231, 287);
  screen(564, 279);
  screen(893, 252);
  screen(1196, 180);
  if (!s.bus) {
    c.restore();
    return;
  }
  primary(c, f);
  c.save();
  c.beginPath();
  c.rect(564, 103, 280, 264);
  c.clip();
  c.translate(703, s.ndMode ? 235 : 276);
  const scale = s.ndMode ? 0.74 : 1;
  c.scale(scale, scale);
  if (s.ndMode)
    for (let r of [40, 85, 126]) circle(0, 0, r, "#00000000", "#557080");
  for (let r of [40, 85, 126]) {
    c.beginPath();
    c.arc(0, 0, r, Math.PI, Math.PI * 2);
    c.strokeStyle = "#557080";
    c.lineWidth = 1;
    c.stroke();
  }
  const flyingRoute = f.tour && f.autopilot !== "app" && !f.landed;
  const waypoints = flyingRoute ? trip(f.r).path.slice(f.leg ?? 0) : [];
  waypoints.push([f.r.x, f.r.z]);
  const [fixX, fixZ] = waypoints[0];
  const aim = Math.atan2(fixX - f.x, f.z - fixZ) - f.h;
  for (let i = -7; i <= 7; i++) {
    c.save();
    c.rotate(i * 10 * rad - (f.h % (10 * rad)));
    line(0, -126, 0, -118, white, 1.5);
    if (i % 2 === 0)
      txt(
        heading(Math.trunc(f.h / (10 * rad)) * 10 * rad + i * 10 * rad),
        0,
        -131,
        12,
      );
    c.restore();
  }
  c.save();
  c.beginPath();
  c.arc(0, 0, 119, 0, Math.PI * 2);
  c.clip();
  let previous;
  for (const [x, z] of waypoints) {
    const factor = 116 / (s.range * 1852);
    const dx = x - f.x,
      dz = z - f.z;
    const a = (dx * Math.cos(f.h) + dz * Math.sin(f.h)) * factor;
    const b = (dz * Math.cos(f.h) - dx * Math.sin(f.h)) * factor;
    if (previous) line(previous[0], previous[1], a, b, magenta, 1.6);
    if (Math.hypot(a, b) < 115) circle(a, b, 3, "#0c1920", white);
    previous = [a, b];
  }
  c.restore();
  c.save();
  c.rotate(aim);
  const dest = Math.min(
    116,
    (Math.hypot(f.x - fixX, f.z - fixZ) / (s.range * 1852)) * 116,
  );
  line(0, 0, 0, -dest, magenta, 2.5);
  poly(
    [
      [0, -dest - 3],
      [-6, -dest + 6],
      [6, -dest + 6],
    ],
    magenta,
  );
  c.restore();
  line(0, -17, 0, 11, amber, 4);
  line(-16, -4, 16, -4, amber, 4);
  line(-6, 10, 6, 10, amber, 3);
  c.restore();
  txt(setting(f, "ndMode") + "   " + s.range + " NM", 703, 350, 14, cyan);
  txt("GS " + Math.round(f.speed * kt), 571, 123, 14, lime, "left");
  txt(
    flyingRoute
      ? "WP " + String(1 + (f.leg ?? 0)).padStart(2, "0")
      : f.r.code + " " + f.r.id,
    838,
    123,
    14,
    magenta,
    "right",
  );
  txt(hdg + "° T", 704, 125, 17, amber);
  txt(
    (Math.hypot(f.x - fixX, f.z - fixZ) / 1852).toFixed(1) + " NM",
    704,
    329,
    16,
    cyan,
  );
  if (s.enginePage === 0) {
    propulsion(c, f);
  } else {
    const rows =
      s.enginePage === 1
        ? [
            ["BUS", electrical(s) ? "GEN" : "BAT"],
            ["BAT", Math.round(s.charge * 100) + "%"],
            ["GEN L", s.genLeft && s.spoolLeft > 0.82 ? "ON" : "OFF"],
            ["GEN R", s.genRight && s.spoolRight > 0.82 ? "ON" : "OFF"],
            ["ENG L", switchState(f, "engineLeft")],
            ["ENG R", switchState(f, "engineRight")],
          ]
        : [
            ["GEAR", switchState(f, "gear")],
            ["FLAPS", f.flapPos.toFixed(1)],
            ["SPLR", s.spoilers ? "EXT" : "RET"],
            ["STEER", Math.round(f.steering * 100) + "%"],
            ["LOAD", f.load.toFixed(2) + " G"],
            ["AOA", ((f.alpha || 0) / rad).toFixed(1) + "°"],
          ];
    txt(
      s.enginePage === 1 ? "ELEC   2 / 3" : "F/CTL   3 / 3",
      1018,
      134,
      16,
      cyan,
    );
    rows.forEach(([name, val], i) => {
      txt(name, 910, 171 + i * 33, 15, white, "left");
      txt(val, 1125, 171 + i * 33, 17, lime, "right");
    });
  }
  if (!s.standbyPage) {
    standby(c, f);
  } else if (s.standbyPage === 1) {
    txt("CHRONO", 1285, 141, 15, cyan);
    txt(clockText(s.chrono), 1285, 214, 33, lime);
    txt(s.running ? "RUN" : "STOP", 1285, 262, 17, white);
    txt("FLIGHT " + clockText(f.airtime), 1285, 324, 14, cyan);
  } else {
    txt("WHEEL BRK", 1285, 141, 15, cyan);
    txt(
      Math.round(s.brakeHeat) + " °C",
      1285,
      201,
      26,
      s.brakeHeat > 300 ? amber : lime,
    );
    txt("AUTO " + setting(f, "autobrake"), 1285, 249, 15, white);
    txt(f.park ? "PARK" : f.brake ? "BRAKE" : "RELEASE", 1285, 311, 16, cyan);
  }
  if (s.brightness < 1)
    rect(215, 102, 1173, 268, "rgba(0,0,0," + (1 - s.brightness) + ")");
  if (s.busTest)
    for (let x of [255, 577, 930, 1210]) rect(x, 151, 142, 21, lime);
  c.restore();
}
