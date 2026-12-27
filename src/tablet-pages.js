import { data, destinations, strips } from "./world.js";
import { trip } from "./routes.js";
import { routes } from "./guidance.js";
import { guide } from "./taxi.js";

export const pages = ["性能", "滑行", "航线", "状态"];
export function tabletMenu(ctx, current) {
  ctx.save();
  ctx.textAlign = "center";
  ctx.font = "600 28px Arial";
  for (const [i, label] of ["PERF", "TAXI", "ROUTE", "STATUS"].entries()) {
    ctx.fillStyle = i === current ? "#4dd3dd" : "#1e354a";
    ctx.fillRect(10 + i * 240, 542, 220, 66);
    ctx.fillStyle = i === current ? "#081721" : "#b7c8dc";
    ctx.fillText(label, 120 + i * 240, 585);
  }
  ctx.restore();
}

export function tabletChart(c, f, taxi) {
  const active = f.ground && !f.landed,
    arrival = f.r,
    dep = destinations[0];
  const route = routes[f.a.i],
    plan = trip(f.r);
  const path = [[dep.x, dep.z], ...plan.path, [arrival.x, arrival.z]];
  const x = path.map((p) => p[0]),
    z = path.map((p) => p[1]);
  const scale = taxi
    ? 0.098
    : Math.min(
        489 / (Math.max(...x) - Math.min(...x)),
        355 / (Math.max(...z) - Math.min(...z)),
      );
  const cx = taxi ? 0 : (Math.max(...x) + Math.min(...x)) / 2;
  const cz = taxi ? 0 : (Math.max(...z) + Math.min(...z)) / 2;
  c.save();
  c.fillStyle = "#102631";
  c.fillRect(16, 72, 559, 452);
  c.save();
  c.beginPath();
  c.rect(16, 72, 559, 452);
  c.clip();
  c.translate(298, 295);
  c.scale(scale, scale);
  c.translate(-cx, -cz);
  function line(pts, color, width, fill) {
    c.beginPath();
    for (const [x, z] of pts) c.lineTo(x, z);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
  }
  if (taxi) {
    for (const p of data.apron) line(p, "#527180", 3, "#354957");
    for (const [, , p] of data.buildings) line(p, "#728c94", 3, "#637882");
    for (const path of data.taxiway) line(path, "#718587", 29);
    for (const strip of strips.filter(
      (r, i) => r.code === "KSFO" && i % 2 === 0,
    ))
      line([strip.at(0), strip.at(strip.len)], "#acc3cf", 53);
    line(route.pts, "#62feab", 43);
    const hold = route.r.at(55);
    c.fillStyle = "#ffba5e";
    c.font = "bold 227px Arial";
    c.textAlign = "center";
    c.fillText("28R", hold[0] + 60, hold[1] + 340);
  } else {
    const step = Math.max(5000, Math.ceil(60 / scale / 5000) * 5000);
    for (let i = -6; i <= 6; i++) {
      line(
        [
          [cx + i * step, cz - 6 * step],
          [cx + i * step, cz + 6 * step],
        ],
        "#233f50",
        1.5 / scale,
      );
      line(
        [
          [cx - 6 * step, cz + i * step],
          [cx + 6 * step, cz + i * step],
        ],
        "#233f50",
        1.5 / scale,
      );
    }
    line(path, "#de83ef", 4 / scale);
    for (const [X, Z] of path) {
      c.fillStyle = "#f6e6fd";
      c.beginPath();
      c.arc(X, Z, 4 / scale, 0, Math.PI * 2);
      c.fill();
    }
    c.strokeStyle = "#ffca6a";
    c.lineWidth = 3 / scale;
    c.strokeRect(
      arrival.x - 9 / scale,
      arrival.z - 9 / scale,
      18 / scale,
      18 / scale,
    );
  }
  c.translate(f.x, f.z);
  c.rotate(f.h);
  c.scale(1 / scale, 1 / scale);
  line(
    [
      [0, -20],
      [4, -7],
      [17, 3],
      [17, 7],
      [4, 4],
      [3, 13],
      [8, 17],
      [8, 20],
      [0, 17],
      [-8, 20],
      [-8, 17],
      [-3, 13],
      [-4, 4],
      [-17, 7],
      [-17, 3],
      [-4, -7],
      [0, -20],
    ],
    "#07101b",
    2,
    "#fff",
  );
  c.restore();
  c.font = "bold 23px Menlo";
  c.textAlign = "left";
  c.fillStyle = "#87c3d5";
  c.fillText("N ↑", 33, 108);
  const n = taxi && active ? guide(f, route) : null;
  const rows = taxi
    ? [
        ["KSFO", "N0" + (f.a.i + 1)],
        ["VIA", "C / C2"],
        ["RWY", "28R"],
        ["TO GO", n ? Math.round(Math.max(0, n.left)) + " M" : "—"],
        ["GS", Math.round(f.speed * 1.94384) + " KT"],
      ]
    : [
        ["FROM", "KSFO"],
        ["TO", arrival.code],
        ["RWY", arrival.id],
        ["PLAN", plan.km + " KM"],
        [
          "DIRECT",
          Math.round(Math.hypot(f.x - arrival.x, f.z - arrival.z) / 1000) +
            " KM",
        ],
      ];
  c.font = "bold 29px Arial";
  c.fillStyle = "#61eade";
  c.fillText(taxi ? "KSFO   /   TAXI" : "FLIGHT PLAN", 602, 119);
  for (const [i, [k, v]] of rows.entries()) {
    c.fillStyle = i % 2 ? "#192f3f" : "#243b4b";
    c.fillRect(595, 147 + i * 74, 345, 66);
    c.fillStyle = "#a3b8c3";
    c.textAlign = "left";
    c.font = "bold 25px Arial";
    c.fillText(k, 609, 188 + i * 74);
    c.fillStyle = "#f3f6fb";
    c.textAlign = "right";
    c.font = "bold 29px Menlo";
    c.fillText(v, 921, 188 + i * 74);
  }
  c.restore();
}
