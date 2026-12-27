import { tr } from "./i18n.js";
// Label, position, pointer target and control code share one definition.
import { setting, clockText } from "./avionics.js";
export const dialList = [
  ["baro", "BARO", 240, 48, "高度表气压", "hPa"],
  ["range", "RANGE", 305, 48, "导航显示半径", "海里"],
  ["brightness", "DISPL", 380, 48, "主仪表亮度", ""],
  ["speed", "SPD", 512, 63, "目标空速", "节"],
  ["heading", "HDG", 671, 63, "目标真航向", "°"],
  ["altitude", "ALT", 830, 63, "目标高度", "英尺"],
  ["vs", "V/S", 989, 63, "垂直速度", "英尺/分"],
  ["autobrake", "A/BRK", 1125, 48, "着陆自动刹车", ""],
  ["flaps", "FLAPS", 1212, 48, "襟翼档位", ""],
  ["dim", "PANEL", 1328, 48, "面板照明", ""],
];
export const autopilotKeys = [
  ["athr", "A/THR", 438, 43, "自动推力"],
  ["ap", "AP 1", 748, 43, "自动驾驶"],
  ["app", "APPR", 1074, 43, "自动进近"],
  ["fd", "FD", 1269, 43, "飞行指引"],
];
export const switches = [
  ["park", "PARK BRK", 123, 141, "停机刹车"],
  ["taxiLight", "TAXI", 123, 205, "滑行灯"],
  ["landingLight", "LAND", 123, 269, "着陆灯"],
  ["wiper", "WIPER", 123, 333, "雨刷"],
  ["gear", "GEAR", 1473, 141, "收放起落架"],
  ["spoilers", "SPD BRK", 1473, 205, "减速板"],
  ["reverse", "REV", 1473, 269, "反推"],
  ["running", "CHRONO", 1473, 333, "计时器，右键清零"],
];
export const overhead = [
  ["battery", "BATTERY", "蓄电池"],
  ["genLeft", "GEN L", "左发电机"],
  ["genRight", "GEN R", "右发电机"],
  ["busTest", "LAMP TEST", "指示灯自检"],
  ["engineLeft", "ENG L", "左侧发动机组"],
  ["engineRight", "ENG R", "右侧发动机组"],
  ["flood", "FLOOD", "驾驶舱泛光灯"],
  ["backlight", "INTEG", "仪表背光"],
  ["navLight", "NAV", "航行灯"],
  ["beacon", "BEACON", "红色防撞灯"],
  ["strobe", "STROBE", "白色频闪灯"],
  ["wiper", "WIPER", "雨刷"],
  ["taxiLight", "TAXI", "滑行灯"],
  ["landingLight", "LAND", "着陆灯"],
  ["park", "PARK BRK", "停机刹车"],
  ["gear", "GEAR", "收放起落架"],
];
export const pedestal = [
  ["spoilers", "SPD BRK", "减速板"],
  ["park", "PARK BRK", "停机刹车"],
  ["reverse", "REVERSE", "反推"],
  ["flaps", "FLAPS", "襟翼档位"],
];
export const screenKeys = [
  ["fd", 375, 286, "飞行指引"],
  ["ndMode", 703, 285, "切换扇形和罗盘导航图"],
  ["enginePage", 1018, 253, "发动机、电气与飞行操纵页"],
  ["standbyPage", 1285, 182, "备用仪表、秒表与刹车温度"],
];
export const tipNames = Object.fromEntries([
  ...dialList.map(([id, , , , text, unit]) => [id, [text, unit]]),
  ...autopilotKeys.concat(switches).map(([id, , , , text]) => [id, [text, ""]]),
  ...overhead.concat(pedestal).map(([id, , text]) => [id, [text, ""]]),
  ...screenKeys.map(([id, , , text]) => [id, [text, ""]]),
  ["tiller", ["前轮手柄", ""]],
  ["throttle", ["推力手柄", ""]],
  ["stick", ["驾驶杆", ""]],
  ["brake", ["轮刹", ""]],
]);
export function isDial(id) {
  return dialList.some((d) => d[0] === id) || id === "throttle";
}
export function caption(f, id) {
  if (id === "tabletMap") return tr("打开区域航图");
  if (id.startsWith("tablet"))
    return (
      tr("切换至") +
      [tr("起降性能"), tr("机坪滑行图"), tr("航线计划"), tr("系统状态")][
        +id.slice(-1)
      ]
    );
  const [title, unit] = tipNames[id];
  if (id === "tiller") return tr("前轮手柄 · 左右拖动转向");
  if (id === "brake") return tr("按住刹车，松开释放");
  if (id === "stick") return tr("拖动控制方向和俯仰，松开回中");
  const value = setting(f, id);
  const text =
    typeof value === "boolean" ? (value ? tr("开") : tr("关")) : value;
  return (
    tr(title) +
    "　" +
    text +
    tr(unit) +
    (isDial(id) ? tr("　滚轮调节 · 左加右减") : tr("　点击切换"))
  );
}
export function switchState(f, id) {
  const s = f.systems;
  if (id === "gear")
    return f.gearPos >= 0.985 ? "DOWN" : f.gearPos <= 0.015 ? "UP" : "TRANSIT";
  if (id === "running") return clockText(s.chrono);
  if (id === "genLeft" || id === "genRight") {
    return s[id] && s[id === "genLeft" ? "spoolLeft" : "spoolRight"] > 0.82
      ? "ON"
      : "OFF";
  }
  if (id === "engineLeft" || id === "engineRight") {
    const n = s[id === "engineLeft" ? "spoolLeft" : "spoolRight"];
    return s[id] ? (n > 0.98 ? "RUN" : "START") : n > 0.02 ? "STOP" : "OFF";
  }
  if (id === "flaps") return String(f.flaps);
  return setting(f, id) ? "ON" : "OFF";
}
export function auxPanel(ctx, f, type) {
  const top = type === "overhead";
  const { width: w, height: h } = ctx.canvas;
  const s = f.systems;
  ctx.save();
  ctx.scale(w / 800, h / (top ? 630 : 440));
  const mid = top ? 630 : 440;
  const g = ctx.createLinearGradient(0, 0, 0, mid);
  g.addColorStop(0, "#475969");
  g.addColorStop(0.5, "#394a5a");
  g.addColorStop(1, "#243647");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 800, mid);
  function text(str, x, y, size = 18, color = "#e6ece9") {
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.font = "bold " + size + "px Menlo, monospace";
    ctx.fillText(str, x, y);
  }
  function frame(x, y, w, h, color, border, r = 7) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = color;
    ctx.fill();
    if (border) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = border;
      ctx.stroke();
    }
  }
  for (let x of [15, 785])
    for (let y of [14, mid * 0.5, mid - 14]) {
      frame(x - 7, y - 7, 14, 14, "#172635", "#869096", 7);
      frame(x - 4, y - 1, 8, 2, "#748492");
    }
  if (top) {
    text("ELECTRICAL    /    LIGHTS", 400, 33, 20);
    frame(47, 48, 706, 44, "#0c1923", "#8b9599");
    text(
      "BUS " +
        (s.bus ? "28 V" : "OFF") +
        "    BAT " +
        Math.round(s.charge * 100) +
        "%    L " +
        Math.round(s.spoolLeft * 100) +
        "%    R " +
        Math.round(s.spoolRight * 100) +
        "%",
      400,
      77,
      21,
      s.bus ? "#88fac4" : "#dfa750",
    );
  } else {
    text("THRUST", 400, 33);
    for (const x of [315, 485]) {
      frame(x - 24, 64, 48, 240, "#0c151d", "#607380", 21);
      for (let j = 0; j <= 10; j++)
        frame(x - 38, 68 + j * 22, 10, 2, "#e7e7e4");
    }
    for (const [y, label] of [
      [82, "TOGA"],
      [142, "CL"],
      [229, "IDLE"],
      [291, "REV"],
    ])
      text(label, 400, y, 19);
    frame(304, 344, 192, 60, "#0f1821", "#718597");
    text("THR " + Math.round(f.throttle * 100) + "%", 400, 383, 27, "#8cf4dc");
  }
  const controls = top ? overhead : pedestal;
  controls.forEach(([id, label], i) => {
    const [x, y] = auxPoint(top, i);
    const state = switchState(f, id);
    frame(x - 81, y - 56, 162, 113, "#354657", "#81919d");
    text(label, x, y - 30, 19, s.backlight && s.bus ? "#f9e5ba" : "#ccd6dd");
    frame(x - 53, y - 18, 106, 69, "#14212e", "#647787");
    frame(x - 46, y - 12, 92, 54, "#23303c", "#081119", 4);
    const changing = ["TRANSIT", "START", "STOP"].includes(state);
    const active = state !== "OFF" && state !== "UP";
    const color =
      s.busTest && s.bus
        ? "#9bffb6"
        : !s.bus
          ? "#868d8e"
          : changing
            ? "#ffb954"
            : active
              ? "#77f9c1"
              : "#8594a1";
    frame(x - 34, y - 6, 68, 5, color);
    text(state, x, y + 29, state.length > 5 ? 16 : 20, color);
  });
  ctx.restore();
}
export function auxPoint(top, i) {
  return top
    ? [115 + 190 * (i % 4), 163 + Math.floor(i / 4) * 130]
    : [i < 2 ? 117 : 683, 118 + (i % 2) * 195];
}
export function panelTarget(x, y) {
  y -= 28;
  for (const [id, , X, Y] of dialList)
    if (
      Math.abs(x - X) < 30 &&
      Math.abs(y - Y) < (X > 400 && X < 1050 ? 58 : 35)
    )
      return id;
  for (const [id, , X, Y] of autopilotKeys)
    if (Math.abs(x - X) < 25 && Math.abs(y - Y) < 30) return id;
  for (const [id, , X, Y] of switches)
    if (Math.abs(x - X) < 49 && Math.abs(y - Y) < 31) return id;
  for (const [id, X, width] of screenKeys)
    if (Math.abs(x - X) < width * 0.5 && y > 97 && y < 365) return id;
}
