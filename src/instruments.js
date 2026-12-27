import { trip } from "./routes.js";
import {
  setting,
  pressureAltitude,
  clockText,
  electrical,
} from "./avionics.js";
import { dialList, autopilotKeys, switches, switchState } from "./panels.js";
import { kt, rad, air } from "./flight.js";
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
  const color = f.a.brand === "AIRBUS" ? "#415566" : "#514f48";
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
  for (let i = 0; i < 4; i++) {
    const x = 512 + i * 159,
      id = selected[i];
    txt(["SPD • KT", "HDG • T", "ALT • FT", "V/S • FPM"][i], x, 17, 11, label);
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
        amber,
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
    txt(name, x, 52, 10, label);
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
  c.save();
  c.translate(375, 221);
  c.beginPath();
  c.rect(-94, -89, 188, 192);
  c.clip();
  c.save();
  c.rotate(-f.bank);
  c.translate(0, (f.pitch / rad) * 3.25);
  rect(-400, -450, 800, 450, grad(-110, 0, "#115ba1", "#58a1d9"));
  rect(-400, 0, 800, 450, grad(0, 110, "#ad6940", "#653b27"));
  line(-300, 0, 300, 0, white, 2.6);
  for (let i = -8; i <= 8; i++)
    if (i) {
      const y = -i * 16.25,
        l = i % 2 ? 12 : 25;
      line(-l, y, l, y, white, 1.6);
      if (!(i % 2)) txt(Math.abs(i * 5), 40, y + 4, 11);
    }
  c.restore();
  for (let i = -6; i <= 6; i++) {
    c.save();
    c.rotate(i * 0.17453);
    line(0, -83, 0, i % 3 ? -77 : -72, white);
    c.restore();
  }
  poly(
    [
      [-6, -72],
      [6, -72],
      [0, -81],
    ],
    amber,
  );
  for (let i of [-1, 1])
    poly(
      [
        [i * 73, -3],
        [i * 26, -3],
        [i * 26, 9],
        [i * 32, 9],
        [i * 32, 3],
        [i * 73, 3],
      ],
      ink,
      amber,
    );
  if (s.fd) {
    const targetBank = Math.max(
      -0.5,
      Math.min(0.5, Math.sin(setting(f, "heading") * rad - f.h) * 1.6),
    );
    const targetPitch = f.ground
      ? 0
      : Math.max(
          -0.18,
          Math.min(
            0.18,
            (setting(f, "altitude") - pressureAltitude(f)) * 0.0001,
          ),
        ) +
        rad * 3;
    const x = Math.max(-66, Math.min(66, (targetBank - f.bank) * 110)),
      y = Math.max(-62, Math.min(62, (f.pitch - targetPitch) * 180));
    line(x, -45, x, 45, lime, 2.3);
    line(-55, y, 55, y, lime, 2.3);
  }
  rect(-3, -3, 6, 6, amber);
  c.restore();
  for (let i of [-1, 1]) {
    const x = i === 1 ? 489 : 257,
      v = i === 1 ? pressureAltitude(f) : f.ias * kt,
      d = i === 1 ? 100 : 10;
    rect(x - 26, 134, 52, 174, "#2e3946");
    for (let j = -3; j <= 3; j++) {
      const value = (Math.floor(v / d) + j) * d,
        y = 221 - ((value - v) * 37) / d;
      if (y < 138 || y > 307 || value < 0) continue;
      txt(value, x, y + 4, 12);
      line(x - i * 20, y, x - i * 26, y, white, 1.4);
    }
    rect(x - 30, 208, 60, 27, ink, 2, amber);
    txt(Math.round(v), x, 228, 17, lime);
  }
  txt(
    f.autopilot
      ? (s.athr ? "SPD  " : "MAN  ") +
          (f.autopilot === "app" ? "G/S   LOC" : "ALT   HDG")
      : "MAN     " + (f.ground ? "GROUND" : "FLIGHT"),
    375,
    124,
    14,
    lime,
  );
  txt("M " + f.mach.toFixed(3), 264, 326, 13, cyan);
  txt("QNH " + s.baro, 479, 326, 13, cyan);
  txt(s.athr ? "A/THR" : "MAN THR", 262, 353, 12, s.athr ? lime : cyan);
  txt(Math.round(f.vs * 197) + " FPM", 469, 353, 12, cyan);
  txt(s.fd ? "FD" : "", 375, 353, 12, lime);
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
    const engines = f.a.i === 4 ? 4 : 2;
    for (let i = 0; i < engines; i++) {
      const x = 902 + ((i + 0.5) * 234) / engines;
      for (let j = 0; j < 2; j++) {
        const y = 159 + j * 77,
          r = engines === 4 ? 23 : 32,
          v =
            (i < engines / 2 ? s.spoolLeft : s.spoolRight) *
            (j ? 0.37 + f.power * 0.51 : 0.2 + f.power * 0.78);
        c.beginPath();
        c.arc(x, y, r, Math.PI, Math.PI * 2.14);
        c.strokeStyle = white;
        c.lineWidth = 2;
        c.stroke();
        line(
          x,
          y,
          x - r * Math.cos(v * Math.PI),
          y - r * Math.sin(v * Math.PI),
          lime,
          3,
        );
        txt(
          j ? Math.round(v * 921) : (v * 100).toFixed(1),
          x,
          y + 19,
          15,
          lime,
        );
      }
    }
    txt("N1 %", 1018, 118, 12, cyan);
    txt("EGT °C", 1018, 200, 12, cyan);
    txt(
      f.a.name + "   " + Math.round(f.a.m / 1000) + " T",
      1018,
      285,
      16,
      white,
    );
    txt(
      "FLAPS  " + f.flaps + "    " + (f.gear ? "GEAR DN" : "GEAR UP"),
      1018,
      313,
      14,
      lime,
    );
    txt("ENG    1 / 3", 1018, 352, 13, cyan);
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
    txt(
      f.park ? "PARK BRK" : f.brake ? "BRAKE" : "STANDBY",
      1285,
      129,
      14,
      f.brake ? amber : white,
    );
    circle(1285, 207, 59, "#141d28", "#5d6870");
    txt(Math.round(f.ias * kt) + " KT", 1285, 203, 18, lime);
    txt(pressureAltitude(f) + " FT", 1285, 230, 17);
    txt(
      "SAT " + Math.round(air(f.y).temp - 273.15) + " °C",
      1285,
      294,
      15,
      cyan,
    );
    for (let i = 0; i < 3; i++)
      rect(
        1233 + i * 42,
        309,
        27,
        11,
        f.gearPos > 0.98 ? lime : f.gearPos > 0 ? amber : ink,
      );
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
