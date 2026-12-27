import { tr } from "./i18n.js";
import { clamp, kt, rad, wrap } from "./flight.js";

// The first, fictional connectors let aircraft on the north apron leave nose-first.
// C and C2 thereafter follow the surveyed map polylines, ending on the runway centre.
const length = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
function lerp(a, b, t) {
  return a.map((v, i) => v + (b[i] - v) * t);
}
function roundCorners(points, radius = 48) {
  const line = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1],
      b = points[i],
      c = points[i + 1];
    const r = Math.min(radius, length(a, b) * 0.47, length(b, c) * 0.47);
    const p = lerp(b, a, r / length(a, b)),
      q = lerp(b, c, r / length(b, c));
    for (let j = 0; j <= 14; j++) {
      const t = j / 14;
      line.push(lerp(lerp(p, b, t), lerp(b, q, t), t));
    }
  }
  return [...line, points.at(-1)];
}
export function taxiRoute(a, r, data) {
  const x = a.x,
    origin = [x, a.z];
  const exit = [
    [
      [x, -754],
      [-290, -693],
      [-382, -521],
    ],
    [
      [x, -757],
      [-562, -626],
    ],
    [
      [x, -757],
      [-564, -627],
    ],
    [
      [x, -737],
      [-590, -597],
    ],
    [[x, -646]],
  ][a.i];
  const c2 = data.taxiway[5].slice().reverse();
  const [along] = r.local(...exit.at(-1));
  const line = roundCorners([origin, ...exit, r.at(along - 135, 152.65)], 68);
  const join = line.length - 1;
  const pts = [...line, ...c2, r.at(385)];
  const d = [0],
    segments = [];
  for (let i = 1; i < pts.length; i++) {
    const [x, z] = pts[i - 1],
      [X, Z] = pts[i],
      len = length(pts[i - 1], pts[i]);
    d.push(d[i - 1] + len);
    const dx = (X - x) / len,
      dz = (Z - z) / len;
    segments.push({
      x,
      z,
      dx,
      dz,
      len,
      start: d[i - 1],
      heading: Math.atan2(dx, -dz),
    });
  }
  function at(s) {
    const b = segments.find((v) => v.start + v.len >= s) || segments.at(-1);
    return [b.x + (s - b.start) * b.dx, b.z + (s - b.start) * b.dz];
  }
  function nearest(x, z) {
    let result,
      dist = Infinity;
    for (const b of segments) {
      const t = clamp((x - b.x) * b.dx + (z - b.z) * b.dz, 0, b.len);
      const diff = Math.hypot(x - b.x - b.dx * t, z - b.z - b.dz * t);
      if (diff < dist) {
        dist = diff;
        result = {
          dist,
          s: b.start + t,
          heading: b.heading,
          cross: (z - b.z) * b.dx - (x - b.x) * b.dz,
        };
      }
    }
    return result;
  }
  const crossings = [
    [56.15, -255.45, "19R"],
    [258.35, -149.35, "19L"],
  ].map(([x, z, id]) => ({ id, s: nearest(x, z).s }));
  return {
    pts,
    at,
    nearest,
    crossings,
    join: d[join],
    c2: d[join + 1],
    hold: nearest(1459.5, 561.2).s,
    entry: d.at(-2),
    total: d.at(-1),
    r,
  };
}
export function guide(f, route) {
  const n = route.nearest(f.x, f.z),
    r = route.r,
    [s, t] = r.local(f.x, f.z);
  const aligned =
    s >= 0 &&
    s < r.len &&
    Math.abs(t) < 18 &&
    Math.abs(wrap(f.h - r.h)) < rad * 7;
  const onStrip =
    aligned || (f.speed > 19 && s > 0 && Math.abs(t) < r.width * 0.5);
  const target = route.at(n.s + clamp(18 + f.speed * 2.5, 20, 46));
  const error = wrap(Math.atan2(target[0] - f.x, f.z - target[1]) - f.h);
  const left = route.entry - n.s,
    hold = route.hold - n.s - f.a.len * 0.45;
  return {
    ...n,
    error,
    aligned,
    onStrip,
    left,
    hold,
    t,
    sRunway: s,
    phase: onStrip
      ? "28R"
      : n.s < route.join - 95
        ? "机坪"
        : n.s < route.c2 - 38
          ? "C"
          : "C2",
  };
}
export function instruction(f, n, route) {
  const turn = n.error > 0 ? tr("右转 D") : tr("左转 A");
  if (f.park) return tr("B 松开停机刹车　·　W 增加推力　·　C 切换视角");
  if (n.onStrip && f.speed < 30) {
    const dev = wrap(f.h - route.r.h) / rad;
    if (Math.abs(dev) > 0.9)
      return (
        tr("沿中线调整到 298°　·　") +
        (dev > 0 ? tr("轻按 Q 向左微调") : tr("轻按 E 向右微调"))
      );
    if (Math.abs(n.t) > 5)
      return (
        tr("距跑道中线 ") +
        Math.ceil(Math.abs(n.t)) +
        tr(" 米　·　向") +
        (n.t > 0 ? tr("左") : tr("右")) +
        tr("微调")
      );
  }
  if (n.onStrip)
    return (
      tr("已对正 28R　·　按住 W 全推力，达到 ") +
      Math.round(f.a.vr * kt) +
      tr(" 节时按 ↓ 抬头")
    );
  if (n.dist > 20)
    return (
      tr("偏离引导线 ") +
      Math.round(n.dist) +
      tr(" 米　·　") +
      turn +
      tr(" 返回绿色路线")
    );
  if (n.phase === "C2" && f.checked && n.hold > 0 && f.speed < 0.25)
    return tr("已停稳　·　确认跑道空闲，松开空格后按 W 进入跑道");
  if (n.phase === "C2" && n.hold < 58 && n.hold > 0 && !f.checked)
    return (
      tr("前方等待线 ") + Math.ceil(n.hold) + tr(" 米　·　按空格停稳，检查跑道")
    );
  if (n.phase === "C2" && n.left < 103)
    return tr("进入 28R　·　向右转至真航向 298°，沿跑道中线摆正");
  if (Math.abs(n.error) > rad * 7)
    return turn + tr("　·　沿箭头滑行，Q / E 微调");
  if (n.phase === "C") {
    const cross = route.crossings.find(
      (p) => p.s > n.s - 55 && p.s < n.s + 130,
    );
    if (cross)
      return tr("横穿 ") + cross.id + tr(" 跑道　·　检查两侧后沿 C 直行");
    if (n.s < route.c2 - 125 && Math.abs(n.error) > rad * 0.85)
      return (
        tr("沿 C 滑行　·　轻点 ") +
        (n.error > 0 ? tr("E 向右") : tr("Q 向左")) +
        tr("微调回到中线")
      );
  }
  if (n.phase === "C")
    return (
      tr("沿 C 直行 ") +
      Math.max(0, Math.round(route.c2 - n.s)) +
      tr(" 米　·　前方右转进入 C2")
    );
  if (n.phase === "C2") return tr("沿 C2 滑行　·　进入跑道前先减速");
  return tr("沿绿色箭头滑出机位　·　W 加推力　S 减推力　A / D 转向");
}
