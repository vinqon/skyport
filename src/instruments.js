import { kt, ft, rad, clamp, air, approachData } from "./flight.js";
export const heading = (h) =>
  String(((Math.round(h / rad) % 360) + 360) % 360).padStart(3, "0");
const lime = "#70f4b2",
  cyan = "#79dff8",
  amber = "#ffb755",
  ink = "#060e16",
  white = "#e9f2f6",
  magenta = "#fd7afe";
export function cockpit(c, W, H, f) {
  const w = 1600,
    h = (H / W) * w;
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
  const k = clamp(h / 890, 0.65, 1.18);
  const top = h - 330 * k;
  for (const j of [1, -1]) {
    c.save();
    if (j < 0) {
      c.translate(w, 0);
      c.scale(-1, 1);
    }
    poly(
      [
        [0, 0],
        [100, 0],
        [241, top - 3],
        [150, top + 8],
      ],
      "#191f27",
      "#101820",
    );
    poly(
      [
        [13, 0],
        [72, 0],
        [211, top],
        [171, top],
      ],
      grad(0, top, "#59646b", "#252d38", "#141b23"),
    );
    poly(
      [
        [0, top - 70],
        [281, top + 4],
        [358, h],
        [0, h],
      ],
      "#232c33",
    );
    line(0, top - 75, 279, top, ink, 11);
    line(223, top - 13, 482, top - 37, "#111a20", 6);
    line(353, top - 26, 672, top - 8, "#16202b", 4);
    c.restore();
  }
  poly(
    [
      [0, 0],
      [1600, 0],
      [1600, 45],
      [1310, 19],
      [292, 19],
      [0, 45],
    ],
    "#19222c",
  );
  c.translate(800, top);
  c.scale(k, k);
  c.translate(-800, 0);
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
  function knob(x, y, r) {
    circle(x + 2, y + 3, r + 2, "#151d25");
    circle(x, y, r, grad(y - r, y + r, "#b5bdc0", "#515e6a"), "#a5aeae");
    line(x, y, x, y - r + 1, white, 2);
  }
  const hdg = heading(f.h);
  for (let i = 0; i < 4; i++) {
    let x = 512 + i * 159;
    txt(["SPD • MACH", "HDG • TRK", "ALTITUDE", "V/S   FPA"][i], x, 17, 10);
    rect(x - 42, 20, 84, 25, "#111519", 3);
    txt(
      [
        Math.round(f.ias * kt),
        hdg,
        Math.round((f.y * ft) / 10) * 10,
        Math.round((f.vs * 197) / 10) * 10,
      ][i],
      x,
      40,
      20,
      amber,
    );
    knob(x, 62, 13);
  }
  for (const x of [240, 305, 380, 1125, 1212, 1328]) {
    knob(x, 48, 18);
    txt(x < 400 ? "RANGE" : "BARO", x, 18, 10);
    for (let i = -5; i <= 5; i++)
      line(
        x + Math.sin(i * 0.4) * 22,
        48 - Math.cos(i * 0.4) * 22,
        x + Math.sin(i * 0.4) * 25,
        48 - Math.cos(i * 0.4) * 25,
        white,
        1.1,
      );
  }
  for (const [x, label, on] of [
    [438, "A/THR", f.autopilot],
    [748, "AP 1", f.autopilot],
    [1074, "APPR", f.autopilot === "app"],
    [1269, "FD", true],
  ]) {
    rect(x - 19, 25, 38, 38, "#1a222b", 4, "#111");
    rect(x - 13, 31, 26, 5, on ? lime : "#3e4549");
    txt(label, x, 54, 10);
  }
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
  rect(-3, -3, 6, 6, amber);
  c.restore();
  for (let i of [-1, 1]) {
    const x = i === 1 ? 489 : 257,
      v = i === 1 ? f.y * ft : f.ias * kt,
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
      ? "SPEED   " + (f.autopilot === "app" ? "G/S   LOC" : "ALT   HDG")
      : "MAN     " + (f.ground ? "GROUND" : "FLIGHT"),
    375,
    124,
    14,
    lime,
  );
  txt("M " + f.mach.toFixed(3), 264, 326, 13, cyan);
  txt("QNH 1013", 479, 326, 13, cyan);
  c.save();
  c.translate(703, 276);
  for (let r of [40, 85, 126]) {
    c.beginPath();
    c.arc(0, 0, r, Math.PI, Math.PI * 2);
    c.strokeStyle = "#557080";
    c.lineWidth = 1;
    c.stroke();
  }
  const aim = Math.atan2(f.r.x - f.x, f.z - f.r.z) - f.h;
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
  c.rotate(aim);
  line(0, 0, 0, -116, magenta, 2.5);
  poly(
    [
      [0, -119],
      [-6, -109],
      [6, -109],
    ],
    magenta,
  );
  c.restore();
  line(0, -17, 0, 11, amber, 4);
  line(-16, -4, 16, -4, amber, 4);
  line(-6, 10, 6, 10, amber, 3);
  c.restore();
  txt("GS " + Math.round(f.speed * kt), 571, 123, 14, lime, "left");
  txt(f.r.code + " " + f.r.id, 838, 123, 14, magenta, "right");
  txt(hdg + "° T", 704, 125, 17, amber);
  txt(
    (Math.hypot(f.x - f.r.x, f.z - f.r.z) / 1852).toFixed(1) + " NM",
    704,
    319,
    16,
    cyan,
  );
  const engines = f.a.i === 4 ? 4 : 2;
  for (let i = 0; i < engines; i++) {
    const x = 902 + ((i + 0.5) * 234) / engines;
    for (let j = 0; j < 2; j++) {
      const y = 159 + j * 77,
        r = engines === 4 ? 23 : 32,
        v = j ? 0.37 + f.power * 0.51 : 0.2 + f.power * 0.78;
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
      txt(j ? Math.round(v * 921) : (v * 100).toFixed(1), x, y + 19, 15, lime);
    }
  }
  txt("N1 %", 1018, 118, 12, cyan);
  txt("EGT °C", 1018, 200, 12, cyan);
  txt(f.a.name + "   " + Math.round(f.a.m / 1000) + " T", 1018, 285, 16, white);
  txt(
    "FLAPS  " + f.flaps + "    " + (f.gear ? "GEAR DN" : "GEAR UP"),
    1018,
    313,
    14,
    lime,
  );
  txt("STANDBY", 1285, 129, 14);
  circle(1285, 207, 59, "#141d28", "#5d6870");
  txt(Math.round(f.ias * kt) + " KT", 1285, 203, 18, lime);
  txt(Math.round(f.y * ft) + " FT", 1285, 230, 17);
  txt("SAT " + Math.round(air(f.y).temp - 273.15) + " °C", 1285, 294, 15, cyan);
  for (let i = 0; i < 3; i++)
    rect(
      1233 + i * 42,
      309,
      27,
      11,
      f.gearPos > 0.98 ? lime : f.gearPos > 0 ? amber : ink,
    );
  c.restore();
}
