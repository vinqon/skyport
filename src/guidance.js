import { tr } from "./i18n.js";
import * as T from "three";
import { group, box, bake } from "./mesh.js";
import { taxiRoute } from "./taxi.js";
import { fleet } from "./flight.js";
import { data, strips, destinations } from "./world.js";
export const routes = fleet.map((a) => taxiRoute(a, destinations[0], data));
export function groundGuide(scene) {
  const base = group(scene);
  const guides = routes.map((route) => {
    const g = group(base);
    const arrows = [];
    for (let s = 0; s < route.join; s += 4) {
      const [x, z] = route.at(s),
        [X, Z] = route.at(s + 4);
      for (const off of [-1, 1]) {
        const h = Math.atan2(X - x, Z - z),
          dx = Math.cos(h),
          dz = -Math.sin(h);
        const w = 0.17;
        const strip = box(
          g,
          0xe7b338,
          (x + X) * 0.5 + off * 11.65 * dx,
          3.078,
          (z + Z) * 0.5 + off * 11.65 * dz,
          w,
          0.008,
          4.12,
        );
        strip.rotation.y = h;
      }
    }
    bake(g, false);
    for (
      let s = 7;
      s < route.total - 55;
      s += s < route.join || s > route.c2 ? 10 : 19
    ) {
      const [x, z] = route.at(s),
        [X, Z] = route.at(s + 1);
      const a = Math.atan2(X - x, Z - z),
        dx = Math.sin(a),
        dz = Math.cos(a);
      const pt = (u, v) => [x + dx * u + dz * v, 3.184, z + dz * u - dx * v];
      for (const side of [-1, 1]) {
        const b = pt(0, 0),
          p = pt(-2.35, side * 1.58),
          q = pt(-3.25, side * 1.58),
          t = pt(-0.9, 0);
        arrows.push(...b, ...p, ...q, ...q, ...t, ...b);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(arrows, 3));
    const m = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({
        color: 0x55ffd4,
        transparent: true,
        opacity: 0.91,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    );
    scene.add(m);
    m.visible = false;
    return m;
  });
  return (f, show) =>
    guides.forEach((m, i) => (m.visible = !!show && i === f?.a.i));
}
export function taxiMap(
  c,
  w,
  h,
  f,
  n,
  route,
  expanded = false,
  instrument = false,
) {
  const r = expanded
    ? Math.min(w * 0.45, h * 0.4)
    : Math.min(105, h * 0.13, w * 0.115);
  const x = expanded ? w / 2 : instrument ? w / 2 : r + 23,
    y = expanded ? h / 2 : h - r - 23;
  c.save();
  c.translate(x, y);
  const scale = expanded
    ? r / 1990
    : r /
      ((n.phase === "C" ? 338 : 197) *
        (instrument ? Math.sqrt(f.systems.range / 20) : 1));
  c.beginPath();
  c.roundRect(-r, -r, r * 2, r * 2, 14);
  c.fillStyle = "#0c1e2bef";
  c.fill();
  c.strokeStyle = "#cfedff52";
  c.lineWidth = 1.3;
  c.stroke();
  c.clip();
  c.save();
  if (!expanded) {
    c.translate(0, r * 0.36);
    c.rotate(-f.h);
  }
  c.scale(scale, scale);
  if (!expanded) c.translate(-f.x, -f.z);
  function line(p, stroke, width, fill) {
    c.beginPath();
    for (const [x, z] of p) c.lineTo(x, z);
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke();
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
  }
  for (const p of data.apron) line(p, "#516876", 2, "#364b56");
  for (const [, , p] of data.buildings) line(p, "#7791a1", 1, "#69818d");
  for (const p of data.taxiway) line(p, "#60757c", 22);
  for (const s of strips.filter((r, i) => r.code === "KSFO" && i % 2 === 0)) {
    line([s.at(0), s.at(s.len)], "#dfebed", 64);
    line([s.at(0), s.at(s.len)], "#263f52", 51);
  }
  line(route.pts, "#052636", 6 / scale);
  line(route.pts, "#55f4c5", 2.5 / scale);
  c.save();
  c.translate(1459.5, 561.2);
  c.rotate(0.484);
  line(
    [
      [-25, 0],
      [25, 0],
    ],
    "#ffb54a",
    3 / scale,
  );
  c.restore();
  c.translate(f.x, f.z);
  c.rotate(f.h);
  c.scale(1 / scale, 1 / scale);
  line(
    [
      [0, -12],
      [2, -5],
      [10, 1],
      [10, 4],
      [2, 1],
      [1, 7],
      [4, 10],
      [-4, 10],
      [-1, 7],
      [-2, 1],
      [-10, 4],
      [-10, 1],
      [-2, -5],
      [0, -12],
    ],
    "#122738",
    1.4,
    "white",
  );
  c.restore();
  c.font = "bold 12px Menlo,monospace";
  c.textAlign = "left";
  c.fillStyle = "#0b1d2ce6";
  c.fillRect(-r, -r, r * 2, 27);
  c.fillStyle = "#8cffe2";
  c.fillText("N0" + (f.a.i + 1) + "   C   C2   28R", -r + 10, -r + 18);
  c.fillStyle = "#fff";
  c.textAlign = "right";
  c.fillText(Math.max(0, Math.ceil(n.left)) + " m", r - 10, -r + 18);
  if (expanded) {
    c.textAlign = "center";
    c.fillStyle = "#ffbe58";
    c.fillText("28R", scale * 1535, scale * 717 + 17);
    c.fillStyle = "#fff";
    c.fillText(tr("R  收起滑行图"), 0, r - 17);
  }
  c.restore();
}
