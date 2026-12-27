import { tr } from "./i18n.js";
import { fieldNames, trip } from "./routes.js";
import { clamp, rad } from "./flight.js";
import { height, destinations, strips } from "./world.js";
import reliefImg from "../data/relief-chart.png";
import bay from "../data/city-aerial-bay.jpg";

const u = (x, z, y, h, label) => ({ x, z, y, h, label });
export const points = {
  sanDiego: u(458700, 546230, 448, 0.528, "圣迭戈湾"),
  coronado: u(461180, 548260, 316, -0.626, "科罗纳多"),
  laguna: u(441300, 529720, 812, 1.54, "拉霍亚"),
  dtla: u(362120, 397655, 617, 0.76, "洛杉矶市中心"),
  hollywood: u(357900, 387952, 694, -0.116, "好莱坞山"),
  longbeach: u(369600, 431180, 618, 1.27, "长滩港"),
  barbara: u(228100, 356400, 418, 0.89, "圣巴巴拉海滨"),
  bigsur: u(39750, 136460, 772, 2.69, "大苏尔海岸"),
  bixby: u(41150, 138120, 377, 2.52, "比克斯比桥"),
  morro: u(131800, 251650, 478, 0.55, "莫罗湾"),
  pismo: u(149500, 279500, 483, 0.94, "皮斯莫海滩"),
  yosemite: u(236500, -10700, 2700, 1.225, "优胜美地谷"),
  halfdome: u(246350, -13190, 3040, 1.29, "半圆顶"),
  fresno: u(224400, 98800, 522, 0.6, "弗雷斯诺市区"),
  high: u(111600, -44050, 10400, 1.13, "万米巡航"),
  city: u(-2370, -17210, 395, 0.264, "市区上空"),
  bridge: u(-8410, -20120, 298, -0.375, "金门大桥"),
  sj: u(44820, 33020, 468, -0.74, "圣何塞市区"),
  port: u(5020, -18740, 246, 1.03, "奥克兰港"),
  oak: u(7830, -18830, 382, 0.578, "奥克兰市区"),
  berkeley: u(8790, -27270, 445, 1.089, "伯克利"),
  sac: u(75130, -107400, 323, 1.968, "萨克拉门托市区"),
  capitol: u(76650, -106710, 257, 2.036, "州议会大厦"),
  delta: u(93300, -34900, 375, 0.838, "斯托克顿港"),
  ocean: u(44200, 110600, 398, -2.608, "蒙特雷湾"),
  marina: u(43240, 111990, 223, -2.318, "蒙特雷码头"),
  cruz: u(29920, 74590, 302, 0.855, "圣克鲁斯"),
  tahoe: u(205700, -147520, 2385, -1.92, "翡翠湾"),
  ridge: u(187100, -191800, 3160, 1.23, "唐纳山口"),
  reno: u(226900, -207100, 2130, 0.061, "里诺市区"),
  napa: u(11000, -75500, 880, -0.29, "纳帕谷"),
  rosa: u(-35000, -93300, 471, 2.46, "圣罗莎"),
  modesto: u(123200, -230, 444, -0.754, "莫德斯托市区"),
};
let background = null;
const layers = [];
for (const [url, x, z, l, depth = l] of [
  [reliefImg, -661000, -327600, 1672000, 1003200],
  [bay, -28000, -42000, 88000],
]) {
  const img = new Image();
  img.src = url;
  layers.push({ img, x, z, l, depth });
}
const $ = (id) => document.getElementById(id);
const w = 720,
  h = 438;
export function chartMarkup(r, f) {
  const route = trip(r),
    initial = destinations[0],
    depart = !f || (f.ground && !f.landed);
  const name = tr(fieldNames[r.code]);
  const direction = String((Math.round(r.h / rad) + 360) % 360).padStart(
    3,
    "0",
  );
  const dot = r.at(-10000);
  const inbound = String(
    (Math.round(Math.atan2(dot[0] - (f?.x ?? 0), (f?.z ?? 0) - dot[1]) / rad) +
      360) %
      360,
  ).padStart(3, "0");
  return `<div class="eyebrow">CALIFORNIA · NEVADA　 /　 ${destinations.length} AIRPORTS</div>
 <h1>${tr("区域航图")}<span>${tr("加州 · 内华达")}</span></h1>
 <div class="geoGrid"><div class="mapStage"><canvas width="1440" height="876" id="chart" aria-label="${tr("加州地形与机场，滚轮可缩放，拖动可平移")}"></canvas>
 <div class="zoomTools"><button data-action="closer" aria-label="${tr("放大")}">＋</button><button data-action="further" aria-label="${tr("缩小")}">−</button><button data-action="fit">${tr("航线")}</button><button data-action="allFields">${tr("全区")}</button></div>
 <div id="coords">${tr("拖动平移　·　滚轮缩放　·　点击地图放置观景点")}</div></div>
 <div class="fields" style="--fields:${destinations.length}"><div>${tr("目的机场")} <small>${tr("跑道 / 长度")}</small></div>
 ${destinations.map((a, i) => `<button class="field" data-action="dest${i}" aria-pressed="${r === a}"><b>${a.code}</b>${tr(fieldNames[a.code])}<em>${a.id}　${Math.round(a.len)} m</em></button>`).join("")}</div></div>
 <div class="infoBar"><div><b>${depart ? tr("旧金山出发") : f?.tour ? tr("正在飞行") : tr("当前目标")}　/　${name}${r === initial && (depart || f?.tour) ? tr("环飞") : ""}　${r.id}</b>
 <span>${depart || f?.tour ? tr("计划约 ") + route.km + tr(" 公里") : tr("距跑道 ") + (Math.hypot(f.x - r.x, f.z - r.z) / 1000).toFixed(1) + tr(" 公里")}${tr("　·　真航向 ")}${direction}${tr("°　·　海拔 ")}${r.y}${tr(" 米")}</span></div>
 <button data-action="nearview">${tr("地标近看")}</button><button class="gold" data-action="resume">${f ? tr("返回驾驶") : tr("返回机坪")}</button>
 ${f ? `<button data-action="final">${tr("练习降落")}</button><button data-action="terminal">${tr("机场上空")}</button>` : ""}</div>
 <p id="mapHint">${f?.tour ? tr("选择其他机场会解除当前自动飞行。") : depart ? tr("在机位选好目的地，再自行滑到旧金山 28R，对正后按 T 沿图中航线飞行。") : tr("黄色虚线指向跑道前 10 公里的进近点，航向 ") + inbound + tr("°。抵达后对准 ") + direction + tr("°，建议海拔约 ") + Math.round((r.y + 539) * 3.28084) + tr(" 英尺。")}${f ? tr(" 选择练习或观景点会重置飞行。") : tr(" 登机后可使用空中观景点。")}</p>
 ${
   f
     ? `<div class="locations"><button data-action="drop" id="drop" disabled>${tr("自选观景点")}</button>${Object.entries(
         points,
       )
         .map(([k, v]) => `<button data-action="${k}">${tr(v.label)}</button>`)
         .join("")}</div>`
     : ""
 }
 <small>${tr("地图 © ")}<a target="_blank" href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · OurAirports · Mapzen · USGS / USDA NAIP · NOAA · Microsoft</small>`;
}

export function openChart(r, player, select, saved) {
  const canvas = $("chart"),
    ctx = canvas.getContext("2d");
  ctx.scale(2, 2);
  let cx,
    cz,
    meters,
    drag,
    pin = null;
  const X = (x) => w / 2 + (x - cx) / meters,
    Z = (z) => h / 2 + (z - cz) / meters;
  const xy = (e) => {
    const b = canvas.getBoundingClientRect();
    return [
      ((e.clientX - b.left) * w) / b.width,
      ((e.clientY - b.top) * h) / b.height,
    ];
  };
  const geo = (a, b) => [cx + (a - w / 2) * meters, cz + (b - h / 2) * meters];
  const route = trip(r);
  const path =
    player.speed !== undefined && !player.ground && !player.tour
      ? [[player.x, player.z], r.at(-10000), [r.x, r.z]]
      : [[destinations[0].x, destinations[0].z], ...route.path, [r.x, r.z]];
  const frame = (list) => {
    const xs = list.map(([x]) => x),
      zs = list.map(([, z]) => z);
    cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    meters = Math.max(
      45,
      (Math.max(...xs) - Math.min(...xs)) / (w - 216),
      (Math.max(...zs) - Math.min(...zs)) / (h - 122),
    );
  };
  const clip = () => {
    cx = clamp(cx, -793000, 793000);
    cz = clamp(cz, -793000, 793000);
  };
  function text(s, x, y, style = "white", size = 12, align = "center") {
    ctx.textAlign = align;
    ctx.fillStyle = style;
    ctx.font = "600 " + size + "px -apple-system, sans-serif";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#0a1b24b3";
    ctx.strokeText(s, x, y);
    ctx.fillText(s, x, y);
  }
  function line(pts, col, width) {
    ctx.beginPath();
    for (const [x, z] of pts) ctx.lineTo(X(x), Z(z));
    ctx.strokeStyle = col;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  const anchors = [];
  function relief() {
    if (!background) {
      const off = document.createElement("canvas");
      off.width = 640;
      off.height = 640;
      const c = off.getContext("2d"),
        im = c.createImageData(640, 640);
      for (let z = 0; z < 640; z++)
        for (let x = 0; x < 640; x++) {
          const a = Math.min(
            1,
            height((x - 320) * 2500, (z - 320) * 2500) / 3260,
          );
          im.data.set(
            a > 0
              ? [50 + a * 73, 77 + a * 46, 75 + a * 48, 255]
              : [12, 45, 65, 255],
            (z * 640 + x) * 4,
          );
        }
      c.putImageData(im, 0, 0);
      background = off;
    }
    ctx.drawImage(
      background,
      X(-800000),
      Z(-800000),
      1600000 / meters,
      1600000 / meters,
    );
  }
  function draw() {
    ctx.fillStyle = "#113952";
    ctx.fillRect(0, 0, w, h);
    const [l, t] = geo(0, 0),
      [right, bottom] = geo(w, h);
    const base = layers[0];
    if (
      !base.img.naturalWidth ||
      l < base.x ||
      right > base.x + base.l ||
      t < base.z ||
      bottom > base.z + base.depth
    )
      relief();
    ctx.globalCompositeOperation = "source-over";
    for (const layer of layers) {
      if (!layer.img.naturalWidth) continue;
      if (layer.img === layers[0].img) {
        ctx.globalAlpha = 1;
      } else {
        if (meters >= 180) continue;
        ctx.globalAlpha = clamp((180 - meters) / 210, 0, 0.6);
        ctx.globalCompositeOperation = "soft-light";
      }
      ctx.drawImage(
        layer.img,
        X(layer.x),
        Z(layer.z),
        layer.l / meters,
        layer.depth / meters,
      );
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#02172737";
    ctx.fillRect(0, 0, w, h);
    const increment =
      meters > 1000
        ? 100000
        : meters > 260
          ? 25000
          : meters > 65
            ? 10000
            : meters > 17
              ? 2000
              : 500;
    for (
      let x = Math.floor(l / increment) * increment;
      x < right;
      x += increment
    )
      line(
        [
          [x, t],
          [x, bottom],
        ],
        "#cee6fb26",
        0.74,
      );
    for (
      let z = Math.floor(t / increment) * increment;
      z < bottom;
      z += increment
    )
      line(
        [
          [l, z],
          [right, z],
        ],
        "#cee6fb26",
        0.74,
      );
    const shown = [];
    if (meters < 260)
      for (const a of Object.values(points)) {
        const x = X(a.x),
          y = Z(a.z);
        if (
          destinations.some(
            (b) => Math.abs(X(b.x) - x) < 105 && Math.abs(Z(b.z) - y) < 23,
          )
        )
          continue;
        if (
          shown.some(([a, b]) => Math.abs(x - a) < 100 && Math.abs(y - b) < 20)
        )
          continue;
        shown.push([x, y]);
        text(
          tr(a === points.city ? "旧金山市区" : a.label),
          x,
          y,
          "#d1e2edb5",
          11,
        );
      }
    for (const a of strips)
      line([a.at(0), a.at(a.len)], "#b4d0da", Math.max(1, a.width / meters));
    line(path, "#032232ba", 5);
    ctx.setLineDash([7, 4]);
    line(path, "#ffbf56", 2.1);
    ctx.setLineDash([]);
    for (const [x, z] of path.slice(1, -1)) {
      ctx.fillStyle = "#ffcf75";
      ctx.fillRect(X(x) - 2, Z(z) - 2, 4, 4);
    }
    anchors.length = 0;
    const order = [r, ...destinations.filter((v) => v !== r)];
    for (const a of order) {
      const x = X(a.x),
        y = Z(a.z),
        on = r === a;
      if (x < 0 || y < 0 || x > w || y > h) continue;
      ctx.beginPath();
      ctx.arc(x, y, on ? 6 : 4.1, 0, Math.PI * 2);
      ctx.fillStyle = on ? "#ffc360" : "#ecf8ff";
      ctx.fill();
      const label =
        meters > 300 ? a.code : tr(fieldNames[a.code]) + " " + a.code;
      ctx.font = "600 12px -apple-system,sans-serif";
      const len = Math.ceil(ctx.measureText(label).width) + 5;
      for (let [dx, dy] of [
        [10, -10],
        [-10 - len, -9],
        [10, 17],
        [-10 - len, 18],
        [10, -28],
        [-10 - len, -28],
        [9, 34],
      ]) {
        const u = x + dx,
          v = y + dy;
        if ((v < 50 && u + len > w - 195) || (v > h - 41 && u + len > w - 264))
          continue;
        if (
          destinations.some(
            (other) =>
              X(other.x) > u - 8 &&
              X(other.x) < u + len + 8 &&
              Math.abs(Z(other.z) - v + 4) < 13,
          )
        )
          continue;
        if (
          u < 3 ||
          u + len > w - 1 ||
          v < 16 ||
          v > h - 12 ||
          anchors.some(
            (b) =>
              u < b.u + b.len + 3 &&
              u + len > b.u - 3 &&
              Math.abs(b.v - v) < 18,
          )
        )
          continue;
        text(label, u, v, on ? "#ffd181" : "white", 12, "left");
        anchors.push({ u, v, len, a });
        break;
      }
    }
    ctx.save();
    ctx.translate(X(player.x), Z(player.z));
    ctx.rotate(player.h);
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(8, 9);
    ctx.lineTo(0, 5);
    ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.fillStyle = "#70ffcf";
    ctx.fill();
    ctx.strokeStyle = "#132739";
    ctx.lineWidth = 1.7;
    ctx.stroke();
    ctx.restore();
    if (pin) {
      ctx.beginPath();
      ctx.arc(X(pin.x), Z(pin.z), 9, 0, Math.PI * 2);
      ctx.strokeStyle = "#70ffcf";
      ctx.lineWidth = 2;
      ctx.stroke();
      text("＋", X(pin.x), Z(pin.z) + 5, "#70ffcf", 16);
    }
    text("N ↑", 26, 25);
    ctx.fillStyle = "white";
    ctx.fillRect(19, h - 20, increment / meters, 2);
    text(
      increment >= 1000 ? increment / 1000 + " km" : increment + " m",
      18,
      h - 27,
      "white",
      11,
      "left",
    );
  }
  function zoom(scale, x = w / 2, y = h / 2) {
    const before = geo(x, y);
    meters = clamp(meters * scale, 6, 3800);
    const after = geo(x, y);
    cx += before[0] - after[0];
    cz += before[1] - after[1];
    clip();
    draw();
  }
  function command(k) {
    if (k === "closer" || k === "further")
      return zoom(k === "closer" ? 0.6 : 1.65);
    if (k === "allFields") frame(destinations.map((a) => [a.x, a.z]));
    else frame([...path, [player.x, player.z]]);
    draw();
  }
  if (saved) {
    ({ cx, cz, meters, pin } = saved);
    if (pin) markPin();
    draw();
  } else command("fit");
  for (const layer of layers)
    if (!layer.img.complete)
      layer.img.addEventListener("load", draw, { once: true });
  canvas.onwheel = (e) => {
    e.preventDefault();
    zoom(Math.exp(clamp(e.deltaY * 0.002, -0.6, 0.6)), ...xy(e));
  };
  canvas.onpointerdown = (e) => {
    const [a, b] = xy(e);
    drag = { a, b, cx, cz };
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    const [a, b] = xy(e);
    if (drag) {
      cx = drag.cx + (drag.a - a) * meters;
      cz = drag.cz + (drag.b - b) * meters;
      clip();
      draw();
    }
    const [x, z] = geo(a, b);
    $("coords").textContent =
      (37.62 - z / 111000).toFixed(3) +
      "° N　" +
      (122.375 - x / 88250).toFixed(3) +
      "° W　" +
      Math.round(height(x, z)) +
      " m";
  };
  canvas.onpointercancel = () => (drag = null);
  canvas.onpointerup = (e) => {
    if (!drag) return;
    const [a, b] = xy(e),
      moved = Math.hypot(a - drag.a, b - drag.b);
    drag = null;
    if (moved > 5) return;
    const apt =
      destinations.find((v) => Math.hypot(X(v.x) - a, Z(v.z) - b) < 10) ||
      anchors.find(
        (v) => a > v.u && a < v.u + v.len && b > v.v - 14 && b < v.v + 4,
      )?.a;
    if (apt) {
      select(destinations.indexOf(apt));
      return;
    }
    if (!$("drop")) return;
    const [x, z] = geo(a, b);
    if (Math.max(Math.abs(x), Math.abs(z)) > 780000) {
      $("coords").textContent = tr("超出可选范围");
      return;
    }
    pin = u(x, z, 0, Math.atan2(r.x - x, z - r.z), "自选观景点");
    markPin();
    draw();
  };
  function markPin() {
    $("drop").disabled = false;
    $("mapHint").textContent = tr(
      "已标记观景点。点击「自选观景点」从上空开始，或继续点击地图换位置。",
    );
  }
  return { command, pin: () => pin, snapshot: () => ({ cx, cz, meters, pin }) };
}
