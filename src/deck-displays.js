// Symbols share the existing interactive atlas and screen boundaries. The
// visual conventions vary by family but all values use the game state.
import { rad, kt, ft, clamp, air } from "./flight.js";
import { pressureAltitude, setting } from "./avionics.js";
const green = "#6dff9b",
  white = "#e6f6fc",
  gold = "#ffc55a",
  magenta = "#f577ff",
  cyan = "#57ddff",
  dark = "#050d14";

function draw(c) {
  function label(s, x, y, size = 14, color = white, align = "center") {
    c.fillStyle = color;
    c.font = "600 " + size + "px Menlo,monospace";
    c.textAlign = align;
    c.fillText(s, x, y);
  }
  function line(x, y, X, Y, color = white, w = 1.6) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke();
  }
  function poly(pts, color, border, width = 1) {
    c.beginPath();
    for (let p of pts) c.lineTo(...p);
    c.closePath();
    c.fillStyle = color;
    c.fill();
    if (border) {
      c.lineWidth = width;
      c.strokeStyle = border;
      c.stroke();
    }
  }
  function fill(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function arc(x, y, r, a, b, color = white, w = 1.7) {
    c.beginPath();
    c.arc(x, y, r, a, b);
    c.lineWidth = w;
    c.strokeStyle = color;
    c.stroke();
  }
  function box(x, y, w, h, color, border) {
    fill(x, y, w, h, color);
    c.strokeStyle = border;
    c.lineWidth = 1.21;
    c.strokeRect(x, y, w, h);
  }
  return { label, line, poly, fill, arc, box };
}

// The attitude horizon rotates opposite the model bank; headings use true north.
function attitude(c, f, scale, boeing, small = false) {
  const { label, line, poly, fill, arc } = draw(c);
  c.save();
  c.scale(scale, scale);
  c.beginPath();
  if (!boeing || small) c.arc(0, 0, 88, 0, Math.PI * 2);
  else c.roundRect(-89, -87, 178, 174, 6);
  c.clip();
  c.save();
  c.rotate(-f.bank);
  c.translate(0, (f.pitch / rad) * 3.25);
  const sky = c.createLinearGradient(0, -100, 0, 0);
  sky.addColorStop(0, boeing ? "#0e438c" : "#086bb1");
  sky.addColorStop(1, boeing ? "#2c73b3" : "#2e9eda");
  fill(-440, -490, 880, 490, sky);
  const earth = c.createLinearGradient(0, 0, 0, 100);
  earth.addColorStop(0, boeing ? "#ad6b36" : "#aa6938");
  earth.addColorStop(1, "#643b24");
  fill(-440, 0, 880, 490, earth);
  line(-400, 0, 400, 0, white, 2.1);
  for (let i = -28; i <= 28; i++) {
    if (!i) continue;
    const y = -i * 8.125,
      w = i % 2 ? 7 : i % 4 ? 14 : 25;
    line(-w, y, w, y, white, i % 4 ? 1.35 : 1.95);
    if (!(i % 4)) {
      for (let s of [-1, 1]) label(Math.abs(i * 2.5), s * 37, y + 4, 11);
    }
  }
  c.restore();
  for (let i of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) {
    c.save();
    c.rotate(i * rad);
    if (i === 0)
      poly(
        [
          [0, -85],
          [-5, -77],
          [5, -77],
        ],
        gold,
      );
    else line(0, -85, 0, i % 30 ? -80 : -74, white, i % 30 ? 1.57 : 2.17);
    c.restore();
  }
  c.save();
  c.rotate(-f.bank);
  poly(
    [
      [0, -74],
      [-5, -66],
      [5, -66],
    ],
    gold,
    "#594511",
    0.8,
  );
  line(-6, -62, 6, -62, gold, 3);
  c.restore();
  const s = f.systems;
  if (s.fd && !small) {
    const desiredBank = clamp(
      Math.sin(setting(f, "heading") * rad - f.h) * 1.6,
      -0.5,
      0.5,
    );
    const desiredPitch = f.ground
      ? 0
      : clamp(
          (setting(f, "altitude") - pressureAltitude(f)) * 0.0001,
          -0.18,
          0.18,
        ) +
        rad * 3;
    let x = clamp((desiredBank - f.bank) * 112, -66, 66),
      y = clamp((f.pitch - desiredPitch) * 181, -62, 62);
    line(x, -46, x, 46, boeing ? magenta : green, 2.4);
    line(-49, y, 49, y, boeing ? magenta : green, 2.4);
  }
  const pointer = boeing ? white : gold;
  for (let dir of [-1, 1])
    poly(
      [
        [dir * 77, -2.3],
        [dir * 25, -2.3],
        [dir * 25, 10],
        [dir * 30, 10],
        [dir * 30, 2.3],
        [dir * 77, 2.3],
      ],
      "#010710",
      pointer,
      1.86,
    );
  fill(-3.8, -3.8, 7.6, 7.6, pointer);
  fill(-2.2, -2.2, 4.4, 4.4, "#0a0d10");
  if (!small && !f.ground && f.agl * ft < 2500) {
    const ra = Math.max(0, Math.round((f.agl * ft) / 5) * 5);
    label(ra, 0, 68, 16, ra < 100 ? gold : green);
  }
  c.restore();
}

function headingTape(c, f, boeing) {
  const { fill, line, label, poly } = draw(c);
  c.save();
  c.beginPath();
  c.rect(288, 319, 173, 32);
  c.clip();
  fill(288, 319, 173, 32, boeing ? "#35414a" : "#283845");
  const h = f.h / rad;
  for (let i = -4; i <= 4; i++) {
    const tick = Math.floor(h / 5) * 5 + i * 5;
    const x = 375 + (tick - h) * 5.1;
    line(x, 320, x, tick % 10 ? 326 : 329);
    if (!(tick % 10))
      label(
        String((((tick % 360) + 360) % 360) / 10).padStart(2, "0"),
        x,
        342,
        12,
        white,
      );
  }
  const sel = setting(f, "heading") * rad - f.h;
  const dx = clamp(
    (Math.atan2(Math.sin(sel), Math.cos(sel)) / rad) * 5.1,
    -78,
    78,
  );
  poly(
    [
      [375 + dx, 326],
      [369 + dx, 320],
      [381 + dx, 320],
    ],
    boeing ? magenta : cyan,
  );
  line(375, 317, 375, 331, gold, 2);
  c.restore();
}

export function primary(c, f) {
  const { label, fill, line, poly, box } = draw(c);
  const s = f.systems,
    boeing = f.a.brand === "BOEING",
    ink = boeing ? white : green;
  const sel = boeing ? magenta : cyan;
  c.save();
  c.beginPath();
  c.rect(230, 106, 290, 263);
  c.clip();
  fill(230, 106, 290, 263, "#030c13");
  const modes = [
    s.athr ? "SPD" : "MAN",
    f.autopilot === "app"
      ? "G/S"
      : f.autopilot
        ? "ALT"
        : f.ground
          ? "GND"
          : "PITCH",
    f.autopilot === "app" ? "LOC" : f.autopilot ? "HDG" : "ROLL",
    f.autopilot ? "AP" : s.fd ? "FD" : "",
  ];
  for (let i = 0; i < modes.length; i++) {
    if (i > 0) line(233 + 72 * i, 109, 233 + 72 * i, 129, "#707f85", 1);
    label(modes[i], 268 + 72 * i, 123, 12.8, i === 3 && boeing ? white : green);
  }
  c.save();
  c.translate(375, 227);
  attitude(c, f, 1, boeing);
  c.restore();
  for (let dir of [-1, 1]) {
    const alt = dir === 1,
      v = alt ? pressureAltitude(f) : f.ias * kt,
      step = alt ? 100 : 10,
      target = alt ? setting(f, "altitude") : setting(f, "speed"),
      x = alt ? 489 : 256;
    fill(x - 24, 148, 48, 160, boeing ? "#343e48" : "#273a49");
    line(x - dir * 24, 148, x - dir * 24, 308, white, 1.16);
    label(target, x, 143, 13.7, sel);
    const increment = alt ? 50 : 5;
    for (let k = -7; k <= 7; k++) {
      const value = (Math.floor(v / increment) + k) * increment;
      const y = 228 - ((value - v) / step) * 32;
      if (y < 148 || y > 306 || (!alt && value < 0)) continue;
      line(x - dir * (value % step ? 20 : 16), y, x - dir * 24, y, white, 1.08);
      if (!(value % step)) label(value, x + dir * 1.8, y + 4, 11.65, white);
    }
    const y = clamp(228 - ((target - v) / step) * 32, 149, 305);
    poly(
      [
        [x - dir * 23, y],
        [x - dir * 17, y - 5],
        [x - dir * 17, y + 5],
      ],
      sel,
    );
    if (!alt) {
      const ref = f.ground ? f.a.vr : f.a.ref,
        refY = 228 - ((ref * kt - v) / step) * 32;
      if (refY > 151 && refY < 302) line(x + 16, refY, x + 27, refY, cyan, 2.6);
    }
    poly(
      [
        [x + dir * 27, 214],
        [x - dir * 20, 214],
        [x - dir * 20, 222],
        [x - dir * 27, 228],
        [x - dir * 20, 234],
        [x - dir * 20, 242],
        [x + dir * 27, 242],
      ],
      dark,
      boeing ? white : gold,
      1.25,
    );
    label(Math.round(v), x, 234, 16.8, ink);
  }
  headingTape(c, f, boeing);
  label("M " + f.mach.toFixed(2), 257, 329, 12.5, cyan);
  label(s.baro, 490, 329, 13, cyan);
  label("QNH", 490, 343, 10, white);
  label(s.athr ? "A/THR" : "MAN THR", 255, 353, 11.6, ink);
  label("V/S " + Math.round(f.vs * ft * 6) * 10, 465, 361, 11.6, cyan);
  c.restore();
}

export function standby(c, f) {
  const { line, label, box, fill, arc, poly } = draw(c);
  const boeing = f.a.brand === "BOEING";
  const s = f.systems;
  label(
    f.park ? "PARK BRK" : f.brake ? "BRAKE" : "STANDBY",
    1285,
    125,
    14.3,
    f.brake ? gold : white,
  );
  c.save();
  c.translate(1285, 192);
  attitude(c, f, 0.671, boeing, true);
  arc(0, 0, 60, 0, Math.PI * 2, "#65747b", 2);
  c.restore();
  box(1203, 258, 73, 22, dark, "#466571");
  box(1287, 258, 79, 22, dark, "#466571");
  label(Math.round(f.ias * kt) + " KT", 1240, 274, 13.4, green);
  label(pressureAltitude(f) + " FT", 1326, 274, 13.1, white);
  label(
    "SAT " + Math.round(air(f.y).temp - 273.15) + "°C",
    1285,
    300,
    13.6,
    cyan,
  );
  const lights =
    f.gearPos > 0.985 ? green : f.gearPos > 0.015 ? gold : "#253038";
  for (let i = 0; i < 3; i++) {
    const x = 1247 + i * 38;
    poly(
      [
        [x - 10, 310],
        [x + 10, 310],
        [x, 326],
      ],
      lights,
    );
  }
  label(
    s.busTest
      ? "TEST"
      : f.gearPos > 0.985
        ? "GEAR DOWN"
        : f.gearPos > 0.015
          ? "IN TRANSIT"
          : "GEAR UP",
    1285,
    348,
    11.8,
    s.busTest ? gold : cyan,
  );
}

export function propulsion(c, f) {
  const { line, label, box, fill, arc } = draw(c);
  const s = f.systems,
    boeing = f.a.brand === "BOEING",
    count = f.a.i === 4 ? 4 : 2,
    greenInk = boeing ? white : green;
  const supported = boeing ? "EICAS" : "ECAM";
  c.save();
  c.beginPath();
  c.rect(890, 106, 257, 265);
  c.clip();
  const gauge = (x, y, r, v, n) => {
    const start = Math.PI * 0.951,
      end = Math.PI * 2.131;
    const a = start + (end - start) * v;
    c.beginPath();
    c.moveTo(x, y);
    c.arc(x, y, r - 3, start, a);
    c.closePath();
    c.fillStyle = boeing ? "#454d55" : "#234344";
    c.fill();
    arc(x, y, r, start, end, "#d7e6e6", 1.51);
    arc(x, y, r, end - 0.23, end, "#ff6251", 2.51);
    for (let i = 0; i <= 10; i++) {
      const ang = start + ((end - start) * i) / 10;
      const t = r - (i % 5 === 0 ? 0.198 : 0.103) * r;
      line(
        x + Math.cos(ang) * r,
        y + Math.sin(ang) * r,
        x + Math.cos(ang) * t,
        y + Math.sin(ang) * t,
        white,
        1.19,
      );
    }
    line(x, y, x + r * Math.cos(a), y + r * Math.sin(a), greenInk, 2.34);
    box(
      x - r * 0.712,
      y + 3,
      r * 1.424,
      19,
      dark,
      boeing ? "#86959f" : "#44636b",
    );
    label(n, x, y + 18, count === 2 ? 15.7 : 13.4, greenInk);
  };
  const labels = ["N1 %", "EGT °C"];
  for (let j = 0; j < 2; j++) {
    const y = 165 + j * 75,
      r = count === 4 ? 23 : 34;
    label(labels[j], 1018, y - r - 6, 12.4, cyan);
    for (let i = 0; i < count; i++) {
      const x = 902 + ((i + 0.5) * 234) / count;
      const ratio =
        (i < count / 2 ? s.spoolLeft : s.spoolRight) *
        (j ? 0.37 + f.power * 0.51 : 0.2 + f.power * 0.78);
      gauge(
        x,
        y,
        r,
        ratio,
        j ? Math.round(ratio * 921) : (ratio * 100).toFixed(1),
      );
    }
  }
  line(905, 273, 1131, 273, "#314c5d", 1);
  label("FLAPS  " + f.flaps, 912, 295, 13.5, white, "left");
  for (let k = 0; k < 4; k++)
    line(1013 + 36 * k, 282, 1013 + 36 * k, 294, white, 1.1);
  line(1013, 288, 1121, 288, "#8899a1", 1.3);
  const fx = 1013 + 36 * f.flapPos;
  fill(fx - 3, 281, 6, 14, green);
  label(
    "GW  " + Math.round(f.a.m / 1000) + " T",
    912,
    321,
    13.4,
    white,
    "left",
  );
  label(
    s.reverse
      ? "REV"
      : s.spoilers
        ? "SPLR"
        : "THR " + Math.round(f.throttle * 100) + "%",
    1128,
    321,
    13.5,
    s.reverse ? gold : green,
    "right",
  );
  label((f.a.i === 1 ? "ENGINE" : supported) + "  1 / 3", 1018, 350, 13, cyan);
  c.restore();
}
