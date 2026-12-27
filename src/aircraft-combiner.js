import * as T from "three";
import { group, mesh, texture, box, rod, bake } from "./mesh.js";
import { heading } from "./instruments.js";
import { kt, ft, rad, clamp } from "./flight.js";
import { pressureAltitude } from "./avionics.js";
import { pad } from "./aircraft-deck.js";

// 787 flight-director symbology on a partially reflective combiner.
// Screen scale is derived from its physical distance to the pilot's eye.
const width = 0.379,
  height = 0.224,
  depth = 0.538;
const W = 1024,
  H = 600,
  mid = H * 0.5,
  px = (depth * H) / height;
function line(c, x, y, X, Y, d = 3) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(X, Y);
  c.lineWidth = d;
  c.stroke();
}
function text(c, v, x, y, size = 34, align = "center") {
  c.font = "bold " + size + "px Menlo,monospace";
  c.textAlign = align;
  c.fillText(v, x, y);
}
function hud(c, f) {
  c.clearRect(0, 0, W, H);
  c.save();
  c.fillStyle = "#122c2e47";
  c.fillRect(0, 0, W, H);
  const reflected = c.createLinearGradient(0, 0, W, H);
  reflected.addColorStop(0, "#8ac0b851");
  reflected.addColorStop(0.23, "#a4ead91a");
  reflected.addColorStop(0.8, "#74b2b45a");
  reflected.addColorStop(1, "#0b3e4369");
  c.fillStyle = reflected;
  c.fillRect(0, 0, W, H);
  if (!f.systems.fd || !f.systems.bus) {
    c.restore();
    return;
  }
  c.shadowColor = "#022e1f";
  c.shadowBlur = 6;
  c.fillStyle = c.strokeStyle = "#86ff93";
  const headingTrue = heading(f.h),
    pitch = f.pitch,
    ias = f.ias * kt,
    alt = pressureAltitude(f);
  const cg = f.systems;
  for (let j = -4; j <= 4; j++) {
    const x = W * 0.5 + px * Math.tan((j * 2.5 - ((f.h / rad) % 2.5)) * rad);
    line(c, x, 64, x, 64 + (j % 2 ? 9 : 15));
  }
  text(c, headingTrue + "°", W * 0.5, 54, 38);
  text(c, cg.athr ? "A/T" : "MAN", 148, 59, 26);
  text(c, f.autopilot ? "AP" : "FD", 870, 59, 26);
  c.save();
  c.beginPath();
  c.rect(247, 88, 530, 429);
  c.clip();
  c.translate(W * 0.5, mid);
  c.rotate(-f.bank);
  const horizon = px * Math.tan(clamp(pitch, -1.25, 1.25));
  line(c, -266, horizon, -47, horizon, 3.8);
  line(c, 47, horizon, 266, horizon, 3.8);
  for (let a = -65; a <= 65; a += 5) {
    if (!a) continue;
    const y = px * Math.tan(clamp(pitch - a * rad, -1.4, 1.4));
    for (let k of [-1, 1]) {
      if (a < 0) c.setLineDash([13, 5]);
      line(c, k * 58, y, k * 125, y, 3.2);
      c.setLineDash([]);
      line(c, k * 125, y, k * 125, y + Math.sign(a) * 12, 3);
      text(c, Math.abs(a), k * 155, y + 9, 24);
    }
  }
  c.restore();
  const pathAngle = Math.atan2(f.vs, Math.max(1, f.speed)),
    yPath = mid + px * Math.tan(clamp(pitch - pathAngle, -1, 1));
  if (!f.ground && yPath > 97 && yPath < 511) {
    c.beginPath();
    c.arc(W * 0.5, yPath, 14, 0, Math.PI * 2);
    c.stroke();
    line(c, 471, yPath, 498, yPath);
    line(c, 526, yPath, 553, yPath);
    line(c, 512, yPath - 14, 512, yPath - 34);
  }
  for (let k of [-1, 1]) {
    const x = k < 0 ? 139 : 883;
    const v = k < 0 ? ias : alt,
      d = k < 0 ? 10 : 100;
    c.lineWidth = 3.4;
    c.strokeRect(x - 77, mid - 32, 154, 64);
    text(c, Math.round(v), x, mid + 16, 43);
    for (let j = -4; j <= 4; j++) {
      const y = mid - 49 * (j - ((v / d) % 1));
      if (y < 90 || y > 507 || Math.abs(y - mid) < 33 || v + j * d < 0)
        continue;
      line(c, x - 77 * k, y, x - (j % 2 ? 64 : 55) * k, y, 2.9);
      if (j % 2 === 0) text(c, (Math.floor(v / d) + j) * d, x, y + 10, 26);
    }
    line(c, 512 + 16 * k, mid, 512 + 44 * k, mid, 4);
  }
  line(c, 512, mid - 9, 512, mid + 9, 3);
  text(c, "GS " + Math.round(f.speed * kt), 136, 558, 30);
  text(c, Math.round(f.vs * ft * 6) * 10 + " FPM", 880, 558, 29);
  if (f.ground) text(c, f.park ? "PARK BRK" : "TAXI", 512, 558, 28);
  else if (f.agl < 762) text(c, "RA " + Math.round(f.agl * ft), 512, 558, 30);
  c.restore();
}
export function combiner(scene) {
  const panel = group(scene, 0, 0, -depth);
  const sheet = texture(W, H);
  sheet.generateMipmaps = false;
  sheet.minFilter = T.LinearFilter;
  const visor = mesh(
    panel,
    new T.PlaneGeometry(width, height),
    new T.MeshBasicMaterial({
      map: sheet,
      transparent: true,
      depthWrite: false,
    }),
  );
  visor.renderOrder = 4;
  const ink = 0x222a2e,
    edge = 0x657574;
  const h = height * 0.5,
    w = width * 0.5;
  for (let k of [-1, 1]) {
    box(panel, edge, w * k, 0.002, 0, 0.0033, height, 0.004);
    pad(panel, ink, w * k, 0.085, 0, 0.012, 0.064, 0.013, 0.004);
    pad(panel, ink, w * 0.856 * k, 0.115, 0, 0.066, 0.01, 0.014, 0.005);
    rod(
      panel,
      ink,
      [w * 0.888 * k, 0.115, 0],
      [w * 0.762 * k, 0.283, -0.058],
      0.0065,
      10,
    );
    rod(
      panel,
      edge,
      [w * 0.888 * k, 0.115, 0.002],
      [w * 0.764 * k, 0.276, -0.053],
      0.0029,
    );
    pad(panel, 0x374048, k * 0.167, 0.095, 0.001, 0.042, 0.019, 0.019, 0.005);
  }
  box(panel, edge, 0, -h, 0, width, 0.002, 0.004);
  pad(panel, ink, 0, h + 0.007, 0.001, width * 0.92, 0.013, 0.024, 0.005);
  bake(panel);
  let prev = -1;
  return (f, look, tilt, time) => {
    // Fold out of the way when the overhead or side console is selected.
    panel.visible =
      f.a.i === 2 &&
      !f.systems.hudStowed &&
      Math.abs(look) < 0.56 &&
      tilt < 0.27 &&
      tilt > -0.28;
    if (!panel.visible) return;
    if (time - prev > 0.035 || prev < 0) {
      hud(sheet.image.getContext("2d"), f);
      sheet.needsUpdate = true;
      prev = time;
    }
  };
}
