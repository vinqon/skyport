import { tr, bindShell } from "./i18n.js";
import { impactSequence } from "./impact.js";
import { recover } from "./flight.js";
let impact;
import { landingCamera } from "./landing-camera.js";
import { wheelSpray } from "./wheel-spray.js";
let replay, spray, beforeReplay;
import { puddles } from "./puddles.js";
import { createRain } from "./rain.js";
let rain;
import { exterior } from "./inspection.js";
import { ramp } from "./ramp.js";
import {
  cycle,
  changeTime,
  timeSlot,
  lighting,
  darkness,
} from "./time-of-day.js";
import { wetness } from "./rain.js";
let rampTraffic, dayLighting;
import { weather, conditions } from "./cumulus.js";
import { createVisits } from "./visits.js";
let visits;
import { points, chartMarkup, openChart } from "./chart.js";
import { fieldNames, legTitle } from "./routes.js";
let chartState;
import { turn } from "./avionics.js";
import { caption, isDial } from "./panels.js";
let focus = 0,
  heldControl = null;
import { views, makeDeck, pose } from "./views.js";
import { groundGuide, routes, taxiMap } from "./guidance.js";
import { instruction, guide } from "./taxi.js";
let cleanView = false,
  deck,
  showArrows,
  expanded = false,
  zoom = 1,
  nav,
  guideVisible = true,
  sun;
import * as T from "three";
import {
  rad,
  kt,
  ft,
  fleet,
  clamp,
  create,
  engage,
  step,
  air,
  approachData,
  tourPilot,
} from "./flight.js";
import { world, env, blocked, height, destinations, data } from "./world.js";
import { airport } from "./airport.js";
import { stairPos } from "./aircraft.js";
import { heading } from "./instruments.js";
import { V } from "./mesh.js";
const $ = (id) => document.getElementById(id),
  game = $("game"),
  c = $("hud").getContext("2d");
let W,
  H,
  render,
  camera,
  scene,
  planes,
  updateSky,
  player,
  flight,
  near,
  view = 0,
  rate = 1,
  elapsed = 0,
  panel = "",
  last = 0,
  acc = 0,
  notice = 0,
  drag = false,
  look = 0,
  tilt = 0,
  destination = destinations[0];
const key = new Set(),
  held = (k) => +key.has(k);

let audio,
  volume,
  motor,
  wind,
  airflow,
  audioOn = false;
function sound() {
  if (!audio) {
    audio = new AudioContext();
    volume = audio.createGain();
    volume.gain.value = 0;
    volume.connect(audio.destination);
    motor = audio.createOscillator();
    motor.frequency.value = 59;
    motor.connect(volume);
    motor.start();
    const whine = audio.createOscillator(),
      gain = audio.createGain();
    gain.gain.value = 0.064;
    whine.frequency.value = 620;
    whine.connect(gain);
    gain.connect(volume);
    whine.start();
    motor.whine = whine;
    const buffer = audio.createBuffer(
        1,
        audio.sampleRate * 4,
        audio.sampleRate,
      ),
      samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const noise = audio.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    wind = audio.createBiquadFilter();
    wind.type = "lowpass";
    wind.frequency.value = 350;
    airflow = audio.createGain();
    noise.connect(wind);
    wind.connect(airflow);
    airflow.connect(audio.destination);
    noise.start();
  }
  audio.resume();
  audioOn = !audioOn;
  $("waves").setAttribute(
    "d",
    audioOn ? "M16 9q3 3 0 6m3-9q6 6 0 12" : "m17 10 5 5m0-5-5 5",
  );
}
function resize() {
  W = innerWidth;
  H = innerHeight;
  const p = Math.min(1.6, devicePixelRatio);
  render.setPixelRatio(Math.min(1.35, devicePixelRatio));
  render.setSize(W, H);
  c.canvas.width = W * p;
  c.canvas.height = H * p;
  c.setTransform(p, 0, 0, p, 0, 0);
  camera.aspect = W / H;
  camera.updateProjectionMatrix();
}
let currentNotice;
function notify(message, seconds = 3) {
  currentNotice = message;
  $("toast").textContent = message();
  $("toast").hidden = false;
  notice = elapsed + seconds;
}
const stations = [
  [0, 0, 1],
  [0, -0.344, 1.08],
  [0.33, 0.927, 0.968],
  [0.67, -0.734, 1.465],
  [-0.66, -0.58, 1.11],
  [-1.047, -0.176, 3.65],
];
function station(index) {
  if (index !== 0) expanded = false;
  focus = index;
  notice = 0;
  if (index === 4)
    stations[4] =
      flight.a.brand === "BOEING"
        ? [-0.26, -0.615, 1.15]
        : [-0.716, -0.522, 1.17];
  [look, tilt, zoom] = stations[index];
  document.body.classList.toggle("focused", index !== 0);
  $("tip").hidden = true;
  $("stations").hidden = !flight || view !== 0;
  for (const button of $("stations").children)
    button.setAttribute(
      "aria-pressed",
      String(+button.dataset.preset === focus),
    );
}
$("stations").onclick = (e) => {
  if (e.target.dataset.preset) station(+e.target.dataset.preset);
};
function changeView(n) {
  releasePointer();
  view = n;
  station(0);
  look = tilt = 0;
  zoom = 1;
  $("viewName").textContent = tr(views[view]);
  render.shadowMap.needsUpdate = true;
}
function position(i, start = false) {
  impact.reset();
  replay.reset();
  spray(null);
  document.body.classList.remove("combiner");
  $("view").hidden = true;
  expanded = false;
  showArrows(null, false);
  render.shadowMap.needsUpdate = true;
  near = null;
  key.clear();
  if (flight) {
    const p = planes[flight.a.i];
    p.configure(1, 0, 0);
    p.g.position.set(flight.a.x, 3, flight.a.z);
    p.g.rotation.set(0, Math.PI, 0);
    p.g.visible = p.stairs.visible = p.gear.visible = true;
  }
  sun.position.set(-255, 280, -620);
  sun.target.position.set(-540, 0, -830);
  flight = null;
  station(0);
  rate = 1;
  look = tilt = view = 0;
  const a = fleet[i],
    [x, z] = stairPos(a);
  player = start
    ? { x: a.x + 19, z: a.z + 26, h: -0.82, pitch: 0.115 }
    : { x, z: z + 3.2, h: 0, pitch: 0.17 };
  $("tips").hidden = $("fleet").hidden = false;
  $("place").textContent = tr("KSFO　旧金山国际机场");
  $("near").hidden = $("flight").hidden = $("toast").hidden = true;
  camera.up.set(0, 1, 0);
  camera.fov = 60;
  camera.updateProjectionMatrix();
}
function cityFlight(site = "city") {
  board(flight.a, "city");
  const f = flight;
  f.ground = false;
  f.airtime = 60;
  let target = points[site];
  if (site === "terminal") {
    const [x, z] = destination.at(-2200, 870);
    const [X, Z] = destination.at(destination.len * 0.62);
    target = {
      x,
      z,
      y: destination.y + 518,
      h: Math.atan2(X - x, z - Z),
      label: fieldNames[destination.code],
    };
  } else if (site === "drop") target = chartState.pin();
  const { x, z, h, label } = target;
  let y = target.y || height(x, z) + 660;
  for (let l = 0; l < 8600; l += 125)
    y = Math.max(y, height(x + l * Math.sin(h), z - l * Math.cos(h)) + 205);
  Object.assign(f, { x, z, y, h });
  f.speed = y > 8000 ? 232 : 121;
  f.ias = f.speed * Math.sqrt(air(y).rho / 1.225);
  f.gear = false;
  f.gearPos = 0;
  f.park = false;
  f.flaps = 0;
  f.flapPos = 0;
  f.pitch = 0.073;
  f.power = f.throttle = 0.26;
  engage(f, "hold");
  changeView(1);
  notify(
    () =>
      tr(label) +
      (site === "terminal" ? tr("机场") : "") +
      tr("　·　已保持平飞，按 A 或 D 接管"),
    2.6,
  );
}
function quickStart(airborne = false) {
  const a =
    flight?.a ||
    near ||
    fleet.reduce((best, a) =>
      Math.hypot(player.x - a.x, player.z - a.z) <
      Math.hypot(player.x - best.x, player.z - best.z)
        ? a
        : best,
    );
  show("");
  cleanView = false;
  $("hud").hidden = $("layer").hidden = false;
  board(a, "runway");
  if (!airborne) return;
  const f = flight,
    r = destinations[0];
  const [x, z] = r.at(r.len + 3650);
  Object.assign(f, {
    x,
    z,
    y: 1150,
    agl: 1150 - height(x, z),
    speed: 136,
    ias: 128,
    pitch: 0.054,
    flaps: 0,
    flapPos: 0,
    gear: false,
    gearPos: 0,
    ground: false,
    airtime: 55,
    power: 0.42,
    throttle: 0.42,
  });
  f.systems.landingLight = false;
  engage(f, "hold");
  nav = null;
  changeView(1);
  notify(() => tr("已在湾区上空　·　方向键接管，空格辅助改平　·　1 驾驶舱"), 5);
}
function watchImpact() {
  show("");
  key.clear();
  releasePointer();
  rate = 1;
  acc = 0;
  $("layer").hidden = $("hud").hidden = true;
  showArrows(null, false);
  spray(null);
  impact.start(flight);
}
function reportImpact() {
  impact.finish();
  cleanView = false;
  $("layer").hidden = $("hud").hidden = false;
  $("quickStart").hidden = true;
  show("crash");
}
function rewind() {
  const reset = impact.restore();
  if (!reset) return;
  flight = reset;
  show("");
  replay.reset();
  rate = 1;
  acc = 0;
  cleanView = false;
  $("layer").hidden = $("hud").hidden = false;
  changeView(1);
  if (
    !flight.ground &&
    (flight.stall || flight.vs < -12 || Math.abs(flight.bank) > 0.8)
  )
    recover(flight);
  notify(() => tr("已回到撞击前　·　方向键接管，空格辅助改平"), 4);
}
function beginTour() {
  if (
    !flight.systems.bus ||
    !nav?.aligned ||
    flight.landed ||
    flight.park ||
    Math.abs(nav.t) > 5 ||
    nav.sRunway > 600
  ) {
    notify(
      () => tr("先从机位滑到 28R，或按 Enter 直接上跑道，再按 T 自动起飞"),
      4,
    );
    return;
  }
  flight.departure = destinations[0];
  flight.r = destination;
  flight.tour = true;
  notify(
    () =>
      tr("自动飞往") +
      tr(fieldNames[destination.code]) +
      tr("　·　V 加速　·　方向键可随时接管"),
    5,
  );
}
function board(a, mode = "stand", cold = false) {
  impact.reset();
  replay.reset();
  spray(null);
  render.shadowMap.needsUpdate = true;

  flight = create(a, mode === "final" ? destination : destinations[0], mode);
  flight.r = destination;
  acc = 0;
  key.clear();
  document.body.classList.toggle("combiner", a.i === 2);
  $("view").hidden = false;
  changeView(0);
  expanded = false;
  nav = null;
  rate = 1;
  $("near").hidden = $("tips").hidden = $("fleet").hidden = true;
  $("flight").hidden = false;
  $("place").textContent = a.brand + "　" + a.name;
  planes[a.i].stairs.visible = false;
  camera.fov = 65;
  camera.updateProjectionMatrix();
  if (mode === "runway") {
    flight.park = false;
    flight.departure = destinations[0];
    nav = guide(flight, routes[a.i]);
    flight.systems.landingLight = true;
    notice = 0;
    $("toast").hidden = true;
    return;
  }
  if (mode === "city") return;
  if (mode === "stand" && cold) {
    Object.assign(flight.systems, {
      battery: false,
      bus: false,
      engineLeft: false,
      engineRight: false,
      spoolLeft: 0,
      spoolRight: 0,
      navLight: false,
      beacon: false,
    });
    station(2);
    notify(
      () => tr("冷舱练习　·　先合上 BATTERY，再分别启动 ENG L 和 ENG R"),
      6,
    );
    return;
  }
  if (mode === "stand")
    notify(
      () =>
        tr("机位 N0") + (a.i + 1) + tr("　·　经 C、C2 滑向 28R　·　R 查看全程"),
      3,
    );
  else if (mode === "final")
    notify(
      () =>
        tr("已对准 ") +
        destination.code +
        " " +
        destination.id +
        tr("　·　按 P 自动进近，或手动控制下降率"),
      5,
    );
  else notify(() => tr("起飞襟翼 1 已设置　·　松刹车后按住 W 加到全推力"));
}
function walk(dt) {
  const speed = (held("ShiftLeft") || held("ShiftRight") ? 7.4 : 2.8) * dt;
  player.h += (held("ArrowRight") - held("ArrowLeft")) * dt * 1.6;
  player.pitch = clamp(
    player.pitch + (held("ArrowUp") - held("ArrowDown")) * dt,
    -1.2,
    1.35,
  );
  const s = Math.sin(player.h),
    d = Math.cos(player.h),
    u = held("KeyW") - held("KeyS"),
    v = held("KeyD") - held("KeyA");
  const x = player.x + (s * u + d * v) * speed,
    z = player.z + (-d * u + s * v) * speed;
  if (
    !blocked(x, z, 4) &&
    height(x, z) > 0 &&
    !fleet.some(
      (a) =>
        Math.abs(a.x - x) < a.dia / 2 + 0.05 &&
        Math.abs(a.z - z) < a.len * 0.48,
    )
  ) {
    player.x = x;
    player.z = z;
  }
  near = null;
  let up = 0;
  for (const a of fleet) {
    const [x, z] = stairPos(a),
      dx = player.x - x,
      dz = z - player.z;
    if (
      Math.hypot(dx, dz) < 7 ||
      (Math.abs(dx) < 1 && dz >= 0 && dz < a.deck * 1.38 + 2)
    ) {
      near = a;
      if (Math.abs(dx) < 0.9 && dz > 0) {
        up = Math.min(a.deck, dz / 1.38);
        if (dz > a.deck * 1.38 + 0.45 && u > 0) {
          board(a);
          return;
        }
      }
    }
  }
  $("near").hidden = !near;
  if (near && $("near").dataset.i != String(near.i)) {
    $("near").dataset.i = near.i;
    $("near").innerHTML = tr("<kbd>E</kbd> 登机　") + near.name;
  }
  camera.position.set(
    player.x,
    height(player.x, player.z) +
      1.69 +
      up +
      (u || v ? Math.sin(elapsed * 9) * 0.033 : 0),
    player.z,
  );
  camera.rotation.set(player.pitch, -player.h, 0, "YXZ");
}
function fly(dt) {
  const f = flight,
    a = f.a,
    p = planes[a.i];
  const u = {
    pitch: held("ArrowDown") - held("ArrowUp") + f.systems.stickY,
    roll:
      held("KeyD") +
      held("ArrowRight") -
      held("KeyA") -
      held("ArrowLeft") +
      f.systems.stickX,
    thrust: held("KeyW") - held("KeyS"),
    yaw: held("KeyE") - held("KeyQ"),
    brake: f.ground && (held("Space") || heldControl?.id === "brake"),
    reverse: held("KeyX"),
  };
  if (
    (f.tour || f.autopilot) &&
    (u.pitch || u.roll || u.thrust || u.yaw || u.brake || u.reverse)
  ) {
    f.tour = false;
    engage(f, "");
    rate = 1;
    notify(() => tr("已切换到手动驾驶"), 1.5);
  }
  f.wet = weather.value === 3;
  acc += dt * rate;
  while (acc >= 1 / 90) {
    step(f, f.tour ? tourPilot(f) : u, 1 / 90, env);
    impact.remember(f);
    replay.capture(f, weather.value);
    acc -= 1 / 90;
    if (f.crash) {
      watchImpact();
      return;
    }
  }
  nav = f.ground && !f.landed ? guide(f, routes[a.i]) : null;
  if (nav?.phase === "C2" && nav.hold < 24 && nav.hold > -5 && f.speed < 0.25)
    f.checked = true;
  showArrows(f, !cleanView && guideVisible && nav && !nav.onStrip && !f.tour);
  if (!f.tour && rate > 4) rate = 1;
  // Keep the high-resolution sun frustum around the visible aircraft. Do
  // not leave a stale silhouette at the gate or on the runway after rotation.
  if (
    view !== 0 &&
    view !== 7 &&
    (f.agl < 170 || render.shadowMap.needsUpdate)
  ) {
    if (f.speed > 0.08 || render.shadowMap.needsUpdate) {
      sun.position.set(f.x + 285, f.y + 280, f.z + 210);
      sun.target.position.set(f.x, f.y, f.z);
      render.shadowMap.needsUpdate = true;
    }
  } else if (
    f.agl >= 170 &&
    sun.target.position.y < 200 &&
    view !== 0 &&
    view !== 7
  ) {
    sun.target.position.set(f.x, f.y + 400, f.z);
    sun.position.set(f.x + 285, f.y + 680, f.z + 210);
    render.shadowMap.needsUpdate = true;
  }
  f.fanAngle =
    ((f.fanAngle || 0) + dt * rate * (5 + f.power * 31)) % (Math.PI * 2);
  positionJet(p, f);
  spray(f, view !== 0 && view !== 7);
  pose(camera, p, f, view, look, tilt, zoom);
  if (view !== 0)
    camera.position.y = Math.max(
      camera.position.y,
      height(camera.position.x, camera.position.z) + 0.48,
    );
}
function positionJet(p, f) {
  const a = f.a;
  p.configure(f.gearPos, f.flapPos, f.fanAngle || 0, f);
  p.g.rotation.set(f.pitch, -f.h, -f.bank, "YXZ");
  const q = p.g.quaternion;
  p.g.position.set(f.x, f.y, f.z);
  const pivot = V(0, a.deck, 0);
  p.g.position.add(pivot).sub(pivot.applyQuaternion(q));
  // During rotation the main bogies stay on the pavement while the nose rises.
  if (f.gearPos > 0.98 && f.pitch > 0) {
    const bogie = a.len * (a.i === 4 ? 0.116 : 0.066) + (a.i >= 2 ? 0.77 : 0);
    p.g.position.y += Math.max(
      0,
      bogie * Math.sin(f.pitch) - a.deck * (1 - Math.cos(f.pitch)),
    );
  }
}
function action(code) {
  if (impact?.active) {
    if (code === "Space") impact.pause();
    if (code === "Escape") reportImpact();
    if (code === "KeyR") watchImpact();
    if (code === "Backspace") rewind();
    return;
  }
  if (panel === "crash") {
    if (code === "KeyR") watchImpact();
    if (code === "Backspace") rewind();
    if (code === "Enter") quickStart();
    return;
  }
  if (replay?.key(code)) return;
  if (
    !panel &&
    !visits?.active &&
    code === "KeyR" &&
    flight?.landed &&
    flight.park
  ) {
    replay.open();
    return;
  }
  if (code === "BracketRight" && !panel) {
    changeTime(timeSlot() + 1);
    $("timeMode").textContent = tr(cycle[timeSlot()]);
    render.shadowMap.needsUpdate = true;
    return;
  }
  if (code === "KeyK" && !panel) {
    weather.value = (weather.value + 1) % conditions.length;
    $("clouds").lastElementChild.textContent = tr(conditions[weather.value]);
    return;
  }
  if (visits?.key(code)) return;
  if (code === "KeyZ" && !panel) {
    visits.aircraft();
    return;
  }
  if (code === "KeyO" && !panel) {
    visits.select(0);
    return;
  }
  if (code === "Escape" && focus && !panel) {
    station(0);
    return;
  }
  if (code === "Escape") {
    if (!flight?.crash) show(panel ? "" : "pause");
    return;
  }
  if (panel) {
    if ((code === "KeyM" || code === "Slash") && !flight?.crash) show("");
    return;
  }
  if (code === "KeyY" && flight?.a.i === 2 && !view) {
    flight.systems.hudStowed = !flight.systems.hudStowed;
    return;
  }
  if (code === "KeyU") {
    cleanView = !cleanView;
    $("layer").hidden = cleanView;
    $("hud").hidden = cleanView;
    return;
  }
  if (code === "KeyM") {
    show("map");
    return;
  }
  if (code === "Slash") {
    show("help");
    return;
  }
  const f = flight;
  if (
    code === "Enter" &&
    (!f ||
      (f.ground &&
        !f.landed &&
        (!nav?.onStrip || held("ShiftLeft") || held("ShiftRight"))))
  ) {
    quickStart(held("ShiftLeft") || held("ShiftRight"));
    return;
  }
  if (!f) {
    if (/^Digit[1-5]$/.test(code)) position(+code.slice(-1) - 1);
    if (code === "KeyE" && near) board(near);
    return;
  }
  if (code === "Space" && !f.ground) {
    rate = 1;
    recover(f);
    notify(() => tr("正在辅助改平　·　方向键可随时接管"), 2);
    return;
  }
  if (code === "KeyH" || code === "KeyP") f.recovering = false;
  if (f.tour && ["KeyH", "KeyP", "KeyF", "KeyG", "KeyB"].includes(code)) {
    f.tour = false;
    engage(f, "");
    rate = 1;
    notify(() => tr("已接管飞机"));
    return;
  }
  if (code === "BracketLeft") {
    changeView(0);
    station(5);
    return;
  }
  if (["Digit9", "Digit0", "Minus", "Equal"].includes(code)) {
    changeView(0);
    station(
      code === "Digit9" ? 1 : code === "Digit0" ? 2 : code === "Minus" ? 3 : 4,
    );
    return;
  }
  if (/^Digit[1-8]$/.test(code)) {
    changeView(+code.slice(-1) - 1);
    return;
  }
  switch (code) {
    case "KeyT":
      if (f.ground && !f.tour) beginTour();
      break;
    case "KeyC":
      changeView((view + 1) % views.length);
      break;
    case "KeyB":
      if (f.ground && f.speed < 1.5) {
        turn(f, "park");
        notify(() => (f.park ? tr("已设置停机刹车") : tr("已松开停机刹车")));
      }
      break;
    case "KeyR":
      if (nav) expanded = !expanded;
      else notify(() => tr("滑行图在地面出发时可用"));
      break;
    case "KeyN":
      guideVisible = !guideVisible;
      notify(() =>
        guideVisible ? tr("已显示地面引导") : tr("已隐藏地面引导"),
      );
      break;
    case "KeyI":
      if (f.ground && nav && !nav.onStrip) {
        f.taxiAssist = !f.taxiAssist;
        notify(() =>
          f.taxiAssist
            ? tr("滑行限速已开启")
            : tr("已切换为手动推力，注意滑行速度"),
        );
      }
      break;
    case "KeyL":
      board(f.a, "final");
      break;
    case "KeyG":
      if (!f.ground && f.autopilot !== "app") {
        f.gear = !f.gear;
        notify(() => (f.gear ? tr("正在放下起落架") : tr("正在收起起落架")));
      }
      break;
    case "KeyF":
      if (f.autopilot === "app") {
        notify(() => tr("自动进近正在控制襟翼"));
        break;
      }
      f.flaps = (f.flaps + 1) % 4;
      notify(() => tr("襟翼 ") + f.flaps);
      break;
    case "KeyV":
      rate = rate >= (f.tour ? 16 : 4) ? 1 : rate * 2;
      notify(() => tr("模拟速度 ×") + rate);
      break;
    case "KeyH":
      if (f.ground || !f.systems.bus) {
        notify(() => tr("自动驾驶需要离地并接通电源"));
        break;
      }
      engage(f, f.autopilot ? "" : "hold");
      notify(() =>
        f.autopilot
          ? tr("自动驾驶已接通，按面板设定飞行")
          : tr("已改为手动控制"),
      );
      break;
    case "KeyP": {
      if (f.ground || !f.systems.bus) break;
      if (f.autopilot === "app") {
        engage(f, "");
        notify(() => tr("已改为手动控制"));
        break;
      }
      const { s, t, angle, glide } = approachData(f);
      if (
        s < 0 &&
        s > -22000 &&
        Math.abs(t) < Math.min(2500, 150 + 0.2 * -s) &&
        Math.abs(angle) < 0.65 &&
        Math.abs(f.y - f.r.y - glide) < Math.max(70, -s * 0.07)
      ) {
        engage(f, "app");
        notify(() => tr("自动进近已接通，操作方向或推力可随时接管"));
      } else
        notify(
          () =>
            tr("请先对准目标跑道并接近下滑线，或按 L 从最后 8 公里开始练习"),
          5,
        );
      break;
    }
    case "KeyJ":
      if (f.ground && f.speed < 0.4) position(f.a.i);
      break;
  }
}
function drawText(
  text,
  x,
  y,
  size = 13,
  color = "white",
  align = "center",
  font = "Menlo,monospace",
) {
  c.font = "600 " + size + "px " + font;
  c.fillStyle = color;
  c.textAlign = align;
  c.fillText(text, x, y);
}
function pill(x, y, w, h, r = 8, fill = "#0c1f30df") {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
}
function path(points, stroke, width) {
  c.beginPath();
  points.forEach((p) => c.lineTo(...p));
  c.strokeStyle = stroke;
  c.lineWidth = width;
  c.stroke();
}
// Reserve the space actually used by translated buttons and the aircraft name.
let headingCenter = 0,
  headingRadius = 0;
function measureHeading() {
  const left = $("brand").getBoundingClientRect().right + 24;
  const right =
    document.querySelector("header .row:last-child").getBoundingClientRect()
      .left - 24;
  headingRadius = Math.min(162, (right - left) / 2);
  headingCenter = clamp(W / 2, left + headingRadius, right - headingRadius);
}
function compass(h) {
  if (W < 945 || headingRadius < 49) return;
  c.save();
  c.translate(headingCenter, W <= 1050 ? 18 : 28);
  const radius = headingRadius;
  c.shadowColor = "#11243399";
  c.shadowBlur = 5;
  let deg = h / rad;
  for (let i = Math.floor(deg / 5) * 5 - 40; i < deg + 40; i += 5) {
    let x = (i - deg) * 4.35;
    if (Math.abs(x) < 30 || Math.abs(x) > radius) continue;
    c.globalAlpha = clamp((radius - Math.abs(x)) / 40, 0.08, 1);
    path(
      [
        [x, 0],
        [x, i % 15 === 0 ? 11 : 6],
      ],
      "#fff",
      1.5,
    );
    if (i % 15 === 0)
      drawText(
        { 0: "N", 90: "E", 180: "S", 270: "W" }[((i % 360) + 360) % 360] ||
          heading(i * rad),
        x,
        27,
        12,
      );
  }
  c.globalAlpha = 1;
  pill(-28, -5, 56, 30, 7);
  drawText(heading(h) + "°", 0, 16, 16, "#ffe0a2");
  path(
    [
      [-4, 29],
      [0, 33],
      [4, 29],
    ],
    "#ffc45c",
    2,
  );
  c.restore();
}
function drawStands() {
  const marks = [];
  for (const a of fleet) {
    const dx = player.x - a.x,
      dz = player.z - a.z;
    const [x, z] = stairPos(a);
    const d = Math.hypot(player.x - x, player.z - z);
    const v = V(a.x, 3 + a.height + 1.45, a.z).project(camera);
    if (v.z > 1 || v.z < 0 || Math.abs(v.x) > 0.94) continue;
    const X = ((1 + v.x) * W) / 2,
      Y = ((1 - v.y) * H) / 2;
    if (
      (near && near.i === a.i) ||
      Y < 100 ||
      Y > H - 150 ||
      marks.some((p) => Math.abs(p - X) < 128)
    )
      continue;
    marks.push(X);
    c.save();
    c.translate(X, Y);
    const focus = d < 40;
    pill(-63, -16, 126, 32, 8, focus ? "#102132f5" : "#102132bc");
    pill(-57, -10, 21, 20, 5, focus ? "#ffc366" : "#dce5eb");
    drawText(a.i + 1, -46, 5, 13, "#1a2a39");
    drawText(a.name, -28, 5, 13, "white", "left", "Arial");
    path(
      [
        [0, 16],
        [0, 31],
      ],
      "#ffcf84",
      1.4,
    );
    pill(-3, 29, 6, 6, 3, "#ffbd54");
    c.restore();
  }
  const distances = fleet
    .map((a) => {
      const [x, z] = stairPos(a);
      return { a, x, z, d: Math.hypot(x - player.x, z - player.z) };
    })
    .sort((a, b) => a.d - b.d);
  const p = distances[0],
    v = V(p.x, 4.12, p.z).project(camera);
  if (
    !near &&
    v.z < 1 &&
    v.z > 0 &&
    Math.abs(v.x) < 0.94 &&
    Math.abs(v.y) < 0.76
  ) {
    const x = (W * (1 + v.x)) / 2,
      y = (H * (1 - v.y)) / 2;
    c.save();
    c.translate(x, y);
    pill(-49, -14, 98, 28, 14, "#ffd17a");
    drawText(
      tr("登机 ") + Math.round(p.d) + " m",
      0,
      5,
      13,
      "#15232f",
      "center",
      "Arial",
    );
    path(
      [
        [-5, 18],
        [0, 23],
        [5, 18],
      ],
      "#ffce73",
      3,
    );
    c.restore();
  }
  if (W < 810) return;
  c.save();
  c.translate(109, H - 104);
  c.beginPath();
  c.arc(0, 0, 77, 0, Math.PI * 2);
  c.fillStyle = "#102435da";
  c.fill();
  c.strokeStyle = "#e5f1fd70";
  c.lineWidth = 1.3;
  c.stroke();
  c.clip();
  c.scale(0.36, 0.36);
  c.rotate(-player.h);
  c.translate(-player.x, -player.z);
  for (let p of data.apron) {
    path(p, "#768c9a", 3);
    c.fillStyle = "#456073";
    c.fill();
  }
  for (let p of data.taxiway) path(p, "#6f8793", 5);
  for (const a of fleet) {
    c.save();
    c.translate(a.x, a.z);
    c.scale(a.span / 36, a.len / 38);
    path(
      [
        [0, -18],
        [0, 18],
      ],
      "white",
      4.8,
    );
    path(
      [
        [-17, -4],
        [0, 3],
        [17, -4],
      ],
      "white",
      4,
    );
    path(
      [
        [-7, -17],
        [0, -13],
        [7, -17],
      ],
      "white",
      3,
    );
    c.restore();
  }
  c.restore();
  c.save();
  c.translate(109, H - 104);
  path(
    [
      [-7, 7],
      [0, -9],
      [7, 7],
      [0, 4],
      [-7, 7],
    ],
    "#ffcd79",
    2,
  );
  c.fillStyle = "#ffba45";
  c.fill();
  drawText(
    "N",
    -Math.sin(player.h) * 63,
    -Math.cos(player.h) * 63 + 4,
    13,
    "#ffce77",
  );
  c.restore();
}
function drawFlight(f) {
  const a = f.a,
    v = Math.round(f.ias * kt),
    vr = Math.round(a.vr * kt);
  let line = f.ground
    ? f.landed
      ? f.speed < 1
        ? tr("降落完成　·　接地 ") +
          f.landed.vs.toFixed(2) +
          tr(" m/s　　J 返回机坪")
        : tr("按住空格刹车　·　X 反推")
      : v < vr
        ? instruction(f, nav, routes[a.i])
        : tr("按 ↓ 抬头到 10°，然后松开")
    : f.autopilot === "app"
      ? tr("自动进近　") + f.r.code + " " + f.r.id
      : f.autopilot
        ? tr("自动保持高度和航向")
        : f.stall
          ? tr("失速　·　按 ↑ 压低机头")
          : f.mach > a.mmo || v > 350
            ? tr("超速　·　S 减小推力")
            : f.gear && f.vs > 1 && f.agl > 30
              ? tr("G 收起起落架")
              : f.flaps && v > 202
                ? tr("F 循环收回襟翼至 0")
                : f.vs < 0 && f.agl < 450 && !f.gear
                  ? tr("G 放下起落架")
                  : f.r.code +
                    " " +
                    f.r.id +
                    "　" +
                    (Math.hypot(f.x - f.r.x, f.z - f.r.z) / 1000).toFixed(1) +
                    " km";
  if (
    !f.tour &&
    nav?.onStrip &&
    f.speed < 18 &&
    Math.abs(nav.t) < 5 &&
    nav.sRunway < 600 &&
    !f.park
  )
    line +=
      destination === destinations[0]
        ? tr("　·　T 自动起飞环飞")
        : tr("　·　T 飞往") + tr(fieldNames[destination.code]);
  if (f.tour && !f.landed && f.autopilot !== "app")
    line =
      tr(fieldNames[f.r.code]) +
      (f.r === destinations[0] ? tr("环飞") : " " + f.r.id) +
      "　·　" +
      legTitle(f) +
      tr("　·　V 加速");
  if (f.landed && f.landed.hard && f.speed < 1)
    line =
      tr("重着陆　·　接地 ") +
      f.landed.vs.toFixed(2) +
      tr(" m/s　·　J 返回机坪");
  if (!f.tour && !f.ground && f.y > 10500 && !f.stall)
    line =
      tr("高空稀薄空气　·　可用推力 ") +
      Math.round(100 * f.available) +
      tr("%　·　注意空速");
  if (!f.ground && f.vs < 0 && f.agl < 150 && !f.autopilot && !f.stall)
    line =
      tr("离地 ") +
      Math.round(f.agl) +
      tr(" m　·　下降 ") +
      (-f.vs).toFixed(1) +
      tr(" m/s　·　拉平减速");
  if (!f.ground && f.gearPos > 0.1 && v > 255 && !f.stall)
    line = tr("起落架超速　·　按 G 收起");
  if (!f.ground && f.flaps > 0 && v > [0, 238, 215, 185][f.flaps] && !f.stall)
    line = tr("襟翼超速　·　按 F 循环至 0");
  if (!f.ground && f.mach > a.mmo) line = tr("超速　·　按 S 减小推力");
  if (f.landed && !f.park) {
    line =
      (f.wet ? tr("湿跑道") : tr("干跑道")) +
      "　·　" +
      (f.gripLimited
        ? tr("抓地力受限")
        : f.brake
          ? tr("制动中")
          : tr("空格刹车")) +
      tr("　·　滑跑 ") +
      Math.round(f.landed.roll) +
      tr(" m　·　剩余 ") +
      Math.round(f.landed.remaining) +
      " m";
  }
  if (f.wet && !f.ground && f.autopilot === "app") line += tr("　·　湿跑道");
  if (f.landed && f.park)
    line =
      tr(fieldNames[f.landed.runway.code]) +
      "　·　" +
      (f.landed.hard ? tr("重着陆") : tr("已停稳")) +
      "　·　" +
      (f.distance / 1000).toFixed(1) +
      tr(" 公里　·　接地 ") +
      f.landed.vs.toFixed(2) +
      " m/s　·　" +
      (f.landed.wet ? tr("湿") : tr("干")) +
      tr("地滑跑 ") +
      Math.round(f.landed.roll) +
      tr(" m　·　J 返回机坪");
  if (f.landed?.outside)
    line = f.park
      ? tr("场外停稳　·　J 返回机坪")
      : tr("驶离跑道　·　空格刹车，避开障碍物");
  if (f.ground && !f.landed && f.offPavement > 12)
    line = tr("驶离铺装道面　·　减速转回滑行道");
  if (f.warning)
    line = f.ground
      ? tr(f.warning)
      : tr(f.warning) + tr("　·　空格辅助改平，或手动调整");
  if (f.recovering)
    line =
      tr("辅助改平中　·　") +
      (f.stall ? tr("降低迎角，恢复空速") : tr("扶正机翼，稳定高度"));
  $("flight").textContent = (rate !== 1 ? "×" + rate + "　" : "") + line;
  if (f.park && f.ground && !f.systems.bus)
    $("flight").textContent = tr("无供电　·　按 0 查看顶板，接通 BATTERY");
  else if (
    f.ground &&
    Math.min(f.systems.spoolLeft, f.systems.spoolRight) < 0.985
  )
    $("flight").textContent =
      tr("按 0 查看顶板　·　左发 ") +
      Math.round(f.systems.spoolLeft * 100) +
      tr("%　右发 ") +
      Math.round(f.systems.spoolRight * 100) +
      "%";
  if (focus) return;
  const value = [
    [f.ground ? tr("地速") : tr("空速"), v, "kt"],
    [tr("高度"), Math.round(f.y * ft), "ft"],
    [tr("推力"), Math.round(f.throttle * 100), "%"],
    nav && !nav.onStrip
      ? [tr("转向"), Math.round(f.steering * 100), "%"]
      : [tr("俯仰"), (f.pitch / rad).toFixed(1), "°"],
  ];
  for (let i = 0; i < 4; i++) {
    const x = i % 2 ? W - 87 : 16,
      y = H * 0.32 + Math.floor(i / 2) * 65;
    pill(x, y, 71, 56);
    drawText(
      value[i][0] + " " + value[i][2],
      x + 35,
      y + 18,
      11,
      "#c2d0d7",
      "center",
      "Arial",
    );
    drawText(value[i][1], x + 35, y + 44, 19, "#fff");
  }
  if (nav && !f.tour && (!nav.onStrip || expanded) && W > 660) {
    if (view || expanded) taxiMap(c, W, H, f, nav, routes[a.i], expanded);
    if (view && !expanded && W > 800) {
      const status =
        (f.taxiAssist ? tr("滑行限速 15 节") : tr("手动推力")) +
        tr("   ·   R 滑行图");
      pill(W - 246, H - 55, 225, 34);
      drawText(status, W - 134, H - 33, 13, "#fff", "center", "Arial");
    }
  }
  if (view && !f.ground) {
    const at = air(f.y);
    pill(W / 2 - 144, H - 43, 288, 31);
    drawText(
      "M " +
        f.mach.toFixed(2) +
        "   " +
        Math.round(at.temp - 273) +
        "°C   " +
        (at.p / 100).toFixed(0) +
        " hPa   " +
        at.rho.toFixed(2) +
        " kg/m³",
      W / 2,
      H - 22,
      13,
    );
  }
}
function show(name, savedChart) {
  const owner = name
    ? document.querySelector("#screen article")
    : document.body;
  if ($("languageBox").parentNode !== owner) owner.append($("languageBox"));
  panel = name;
  releasePointer();
  key.clear();
  drag = false;
  $("screen").hidden = !name;
  $("screen").classList.toggle("atlas", name === "map");
  if (!name) {
    last = performance.now();
    return;
  }
  const f = flight;
  if (f?.crash) panel = name = "crash";
  const title = (en, cn) =>
    '<div class="eyebrow">' + en + "</div><h1>" + cn + "</h1>";
  const button = (action, label, gold = false) =>
    '<button data-action="' +
    action +
    '" class="' +
    (gold ? "gold" : "") +
    '">' +
    label +
    "</button>";
  const controls = (heading, items) =>
    '<div class="card"><h3>' +
    heading +
    "</h3>" +
    items
      .map(
        ([k, s]) => '<div class="control">' + s + "<kbd>" + k + "</kbd></div>",
      )
      .join("") +
    "</div>";
  let html = "";
  if (name === "help") {
    html =
      title("FLIGHT MANUAL   /   01", tr("飞行操作")) +
      tr(
        "<p>按 1 看前方，9 看仪表，0 看顶板，减号看油门台，等号看驾驶杆。悬停看中文说明，左键增加、右键减少，旋钮可滚动或上下拖动。点仪表屏可切换页面，油门和驾驶杆可以拖动。</p><section>",
      ) +
      controls(tr("停机坪与地面操作"), [
        ["W A S D", tr("步行，按住 Shift 快跑")],
        [tr("拖动鼠标"), tr("环视，驾驶时松开回正")],
        ["1 – 5", tr("前往对应机位")],
        ["E", tr("在梯口登机，也可以走上舷梯")],
        ["R / N", tr("展开滑行图 / 开关绿色路线")],
        ["I", tr("切换地面推力限速")],
        ["O", tr("暂停飞行并近看地标")],
        ["[", tr("查看侧窗平板或参考卡")],
        ["Z", tr("暂停并近看飞机，步行时可用 1 至 5 切换机型")],
        ["]", tr("白天、日落与夜间切换")],
        ["K", tr("切换晴空、散云、多云和阵雨，雨刷可在面板开启")],
        ["Enter", tr("跳过滑行，直接上跑道")],
        ["Shift + Enter", tr("地面出发时直接进入空中")],
        ["T", tr("对正 28R 后飞往所选机场")],
        ["B", tr("停机刹车开关")],
        [tr("空格 / X"), tr("刹车 / 反推")],
        ["J", tr("停稳后返回停机坪")],
        ["M / Esc", tr("选目的地或观景点 / 暂停与重置")],
      ]) +
      controls(tr("驾驶与飞行辅助"), [
        [tr("空格"), tr("空中辅助改平，地面刹车")],
        ["W / S", tr("增加 / 减少推力")],
        ["↓ / ↑", tr("抬头 / 低头")],
        ["A / D", tr("地面转向，空中左右倾斜")],
        ["Q / E", tr("滑行微调 / 空中方向舵")],
        ["G / F", tr("起落架 / 襟翼循环 0 到 3")],
        ["C / V", tr("切换视角 / 自动航线最高 16 倍速")],
        ["1 – 8", tr("选择视角，滚轮缩放")],
        ["U", tr("隐藏或恢复界面与箭头")],
        ["Y", tr("折叠或展开 787 抬头显示器")],
        ["H", tr("自动驾驶，按仪表目标值飞行")],
        ["L", tr("重置到目标跑道前 8 公里")],
        ["P", tr("自动进近与刹停，移动方向键接管")],
      ]) +
      tr(
        "</section><p>登机后按 B 松刹车，W 增加推力，A、D 手动转弯。沿绿色箭头滑到 C，直行约两公里，右转进入 C2，按住空格在等待线前停下。确认跑道空闲后松开空格，按 W 滑入，右转至真航向 298°。对正后滑行限速自动解除，按住 W 加至全推力。等空速达到提示值，按住 ↓ 约两秒，机头抬到 10° 左右就松开。离地后收起落架，加速后收襟翼。按 H 可平飞，按 A 或 D 转弯后要反向操作回正。</p><p>降落时先在航图选机场。按 L 练习手飞，或再按 P 观察自动降落。手飞时用推力稳住速度，沿 3° 下滑，离地约 10 米收推力并轻抬机头，接地后刹车。以上仅适用于本游戏。</p>",
      );
  } else if (name === "map") {
    html = chartMarkup(destination, f);
  } else if (name === "crash") {
    const b = f.crash;
    html =
      title("IMPACT   /   REPLAY", tr("撞击回顾 · ") + tr(b.reason)) +
      "<p>" +
      f.a.name +
      tr("　空速 ") +
      Math.round(b.speed) +
      tr(" 节　垂直速度 ") +
      b.vs.toFixed(1) +
      tr(" 米/秒　海拔 ") +
      Math.round(b.alt) +
      tr(" 米</p><p>按碰撞前速度估算，飞机的动能约为 ") +
      b.energy.toFixed(0) +
      tr(" 兆焦耳，其中垂直方向约为 ") +
      b.normalEnergy.toFixed(1) +
      tr(
        " 兆焦耳。回放使用撞击前的飞行记录，后续滑移、水花和烟尘为模拟效果。</p>",
      );
  } else
    html =
      title("SKYPORT   /   PAUSED", tr("已暂停")) +
      "<p>" +
      (flight
        ? flight.a.name +
          tr("　已飞行 ") +
          (flight.distance / 1000).toFixed(1) +
          tr(" 公里")
        : tr("旧金山国际机场 · 北停机坪")) +
      "</p>";
  if (name === "pause" || name === "crash")
    html +=
      '<div id="list">' +
      (name === "pause"
        ? button("resume", tr("继续"), true) + button("help", tr("操作说明"))
        : "") +
      (name === "crash"
        ? (impact.canRestore ? button("undo", tr("倒回重飞"), true) : "") +
          button("impact", tr("重看撞击"))
        : "") +
      button("runway", tr("直接上跑道")) +
      button("airStart", tr("立即飞行")) +
      (f
        ? button("stand", tr("回到机位")) +
          button("cold", tr("冷舱练习")) +
          button("final", tr("降落练习")) +
          button("walk", tr("返回机坪"))
        : "") +
      "</div>";
  $("content").innerHTML = html;
  $("close").hidden = name === "crash";
  if (name === "map")
    chartState = openChart(
      destination,
      f || player,
      (i) => chooseAirport(i),
      savedChart,
    );
}
function chooseAirport(i) {
  const next = destinations[i];
  if (next !== destination) {
    destination = next;
    if (flight) {
      flight.tour = false;
      flight.leg = undefined;
      flight.r = destination;
      rate = 1;
      if (["tour", "app"].includes(flight.autopilot)) engage(flight, "");
    }
  }
  show("map");
}
$("content").onclick = (e) => {
  const a = e.target.closest("button")?.dataset.action;
  if (!a) return;
  if (a === "undo") return rewind();
  if (a === "impact") return watchImpact();
  if (a === "runway" || a === "airStart") return quickStart(a === "airStart");
  if (a.startsWith("dest")) return chooseAirport(+a.slice(4));
  if (["closer", "further", "fit", "allFields"].includes(a))
    return chartState.command(a);
  if (a === "nearview") {
    show("");
    visits.select(0);
    return;
  }
  if (a === "help") {
    show("help");
    return;
  }
  if (points[a] || a === "drop" || a === "terminal") cityFlight(a);
  if (a === "cold") board(flight.a, "stand", true);
  if (a === "walk") position(flight.a.i);
  if (a === "stand" || a === "final") board(flight.a, a);
  show("");
};
$("view").onclick = () => action("KeyC");
game.addEventListener(
  "wheel",
  (e) => {
    if (!flight || panel || visits.active || replay.active || impact.active)
      return;
    e.preventDefault();
    const id = hitControl(e);
    if (id && isDial(id)) {
      operate(
        id,
        (e.deltaY < 0 ? 1 : -1) *
          (e.shiftKey && ["speed", "heading", "altitude", "vs"].includes(id)
            ? 10
            : 1),
      );
      tooltip(e, id);
      return;
    }
    zoom = clamp(
      zoom * Math.exp(-e.deltaY * 0.0013),
      0.74,
      focus === 5 ? 4.7 : 2.35,
    );
  },
  { passive: false },
);
$("near").onclick = () => action("KeyE");
$("sound").onclick = sound;
$("help").onclick = () => show("help");
$("pause").onclick = () => show("pause");
$("map").onclick = () => show("map");
$("close").onclick = () => show("");
addEventListener("blur", () => {
  key.clear();
  if (!panel && flight && !visits.active && !replay.active && !impact.active)
    show("pause");
});
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (
    e.code === "Space" ||
    e.code === "Enter" ||
    e.code === "Backspace" ||
    e.code.startsWith("Arrow")
  )
    e.preventDefault();
  if (e.repeat) return;
  key.add(e.code);
  action(e.code);
});
addEventListener("keyup", (e) => key.delete(e.code));
function hitControl(e) {
  if (panel || !flight || view || (expanded && nav)) return null;
  return deck.hit((2 * e.clientX) / W - 1, 1 - (2 * e.clientY) / H);
}
function tooltip(e, id) {
  const tip = $("tip");
  tip.hidden = !id || !flight || !!view;
  if (tip.hidden) return;
  tip.textContent = caption(flight, id);
  tip.dataset.control = id;
  tip.style.left = clamp(e.clientX + 14, 4, W - tip.offsetWidth - 6) + "px";
  tip.style.top = clamp(e.clientY - 47, 8, H - tip.offsetHeight - 5) + "px";
}
function operate(id, delta) {
  if (id === "tabletMap") {
    show("map");
    return;
  }
  if (id.startsWith("tablet")) {
    flight.systems.tabletPage = +id.slice(-1);
    return;
  }
  const f = flight;
  if (
    f.tour &&
    ![
      "taxiLight",
      "landingLight",
      "navLight",
      "strobe",
      "wiper",
      "beacon",
      "brightness",
      "dim",
      "standbyPage",
      "enginePage",
      "ndMode",
      "running",
      "range",
      "busTest",
      "flood",
      "backlight",
      "fd",
    ].includes(id)
  ) {
    f.tour = false;
    engage(f, "");
    rate = 1;
    notify(() => tr("已接管飞机"));
    return;
  }
  if (!f.systems.bus && ["ap", "athr", "app"].includes(id)) {
    notify(() => tr("请先在顶板接通电源"));
    return;
  }
  if (id === "ap" || id === "app") {
    if (f.ground) notify(() => tr("离地后才可接通自动驾驶与进近"));
    else action(id === "ap" ? "KeyH" : "KeyP");
    return;
  }
  if (
    f.autopilot === "app" &&
    ["speed", "heading", "altitude", "vs", "flaps", "gear"].includes(id)
  ) {
    notify(() => tr("请先退出自动进近再更改设定"));
    return;
  }
  const result = turn(f, id, delta);
  if (result) notify(() => tr(result), 2);
}
function releasePointer() {
  if (flight) {
    flight.systems.stickX = 0;
    flight.systems.stickY = 0;
  }
  if (drag && flight) [look, tilt] = stations[focus];
  heldControl = null;
  drag = false;
  game.style.cursor = "";
  $("tip").hidden = true;
}
game.oncontextmenu = (e) => e.preventDefault();
game.onpointerdown = (e) => {
  if (visits.active || replay.active || impact.active) return;
  if (panel) return;
  const id = hitControl(e);
  game.setPointerCapture(e.pointerId);
  if (!id) {
    drag = true;
    return;
  }
  const sign = e.button === 2 ? -1 : 1;
  heldControl = { id, x: e.clientX, y: e.clientY, step: 0 };
  if (id !== "stick" && id !== "tiller" && id !== "brake")
    operate(
      id,
      sign *
        (e.shiftKey && ["speed", "heading", "altitude", "vs"].includes(id)
          ? 10
          : 1),
    );
  tooltip(e, id);
};
game.onpointerup = game.onpointercancel = releasePointer;
game.onpointermove = (e) => {
  if (visits.active || replay.active || impact.active) return;
  if (heldControl && flight) {
    const { id, x, y, step } = heldControl;
    if (id === "tiller") {
      if (flight.ground)
        flight.systems.stickX = clamp((e.clientX - x) / 60, -1, 1);
    } else if (id === "stick") {
      flight.systems.stickX = clamp((e.clientX - x) / 68, -1, 1);
      flight.systems.stickY = clamp((e.clientY - y) / 65, -1, 1);
    } else if (isDial(id)) {
      const diff = Math.trunc((y - e.clientY) / (id === "throttle" ? 4 : 6));
      if (diff !== step) {
        operate(id, diff - step);
        heldControl.step = diff;
      }
    }
    tooltip(e, id);
    return;
  }
  if (!drag) {
    const id = hitControl(e);
    game.style.cursor = id
      ? isDial(id)
        ? "ns-resize"
        : id === "stick" || id === "tiller"
          ? "grab"
          : "pointer"
      : "";
    tooltip(e, id);
    return;
  }
  if (flight) {
    look = clamp(
      look + (e.movementX * 0.004) / zoom,
      view ? -6.29 : -1.45,
      view ? 6.29 : 1.45,
    );
    tilt = clamp(
      tilt - (e.movementY * 0.004) / zoom,
      view ? -0.49 : -1.18,
      1.34,
    );
  } else {
    player.h += e.movementX * 0.004;
    player.pitch = clamp(player.pitch - e.movementY * 0.004, -1.32, 1.37);
  }
};
function frame(now) {
  const dt = last ? clamp((now - last) * 0.001, 0, 0.125) : 0;
  last = now;
  if (audio) {
    const engines = flight
        ? (flight.systems.spoolLeft + flight.systems.spoolRight) / 2
        : 0,
      power = (flight?.power || 0) * engines,
      t = audio.currentTime,
      active =
        audioOn && !panel && !visits.active && !replay.active && !impact.active;
    volume.gain.setTargetAtTime(
      active && flight ? 0.025 * engines + power * 0.038 : 0,
      t,
      0.09,
    );
    motor.frequency.setTargetAtTime(42 + power * 42, t, 0.07);
    motor.whine.frequency.setTargetAtTime(317 + power * 1024, t, 0.2);
    airflow.gain.setTargetAtTime(
      active ? 0.035 + Math.min(0.24, (flight?.speed || 0) * 0.0015) : 0,
      t,
      0.12,
    );
    wind.frequency.setTargetAtTime(490 + power * 850, t, 0.18);
  }
  if (impact.active) {
    const sample = impact.advance(dt);
    const target = planes[sample.a.i];
    target.g.visible = true;
    positionJet(target, sample);
    sun.target.position.set(sample.x, sample.y, sample.z);
    sun.position.copy(sun.target.position).add(V(285, 280, 210));
    render.shadowMap.needsUpdate = true;
    rain.light(camera, sample.simTime);
    dayLighting(wetness.value);
    rampTraffic(sample.simTime, camera, sample, darkness.value);
    updateSky(camera, sample.simTime, sample);
    render.render(scene, camera);
    rain.draw(camera, sample, false, 0, 0, sample.simTime);
    if (!impact.active) reportImpact();
  } else if (replay.active) {
    const sample = replay.advance(dt);
    const target = planes[sample.a.i];
    weather.value = sample.condition;
    target.g.visible = true;
    positionJet(target, sample);
    spray(sample);
    replay.pose(sample);
    sun.target.position.set(sample.x, sample.y, sample.z);
    sun.position.copy(sun.target.position).add(V(285, 280, 210));
    render.shadowMap.needsUpdate = true;
    rain.light(camera, sample.simTime);
    dayLighting(wetness.value);
    rampTraffic(sample.simTime, camera, sample, darkness.value);
    updateSky(camera, sample.simTime, sample);
    render.render(scene, camera);
    rain.draw(camera, sample, false, 0, 0, sample.simTime);
  } else if (visits.active) {
    visits.pose();
    rain.light(camera, elapsed);
    dayLighting(wetness.value);
    rampTraffic(elapsed, camera, flight, darkness.value);
    updateSky(camera, elapsed);
    render.render(scene, camera);
  } else if (!panel) {
    elapsed += dt;
    if (flight) fly(dt);
    else {
      walk(dt);
      if (flight) fly(0);
    }
    if (impact.active) {
      requestAnimationFrame(frame);
      return;
    }
    $("quickStart").classList.toggle("deckStart", !!flight);
    $("quickStart").hidden =
      !!flight &&
      (!flight.ground ||
        !!flight.landed ||
        !!flight.tour ||
        flight.speed > 17 ||
        expanded ||
        focus !== 0);
    $("jumpRunway").hidden = !!nav?.onStrip;
    $("assistLevel").hidden =
      !flight ||
      flight.ground ||
      !flight.warning ||
      flight.recovering ||
      focus !== 0;
    if (notice < elapsed) $("toast").hidden = true;
    rain.light(camera, elapsed);
    dayLighting(wetness.value);
    rampTraffic(elapsed, camera, flight, darkness.value);
    updateSky(camera, elapsed, flight);
    render.render(scene, camera);
    rain.draw(camera, flight, !view, look, tilt, elapsed);
    if (flight && !view)
      deck.draw(
        render,
        camera,
        flight,
        look,
        tilt,
        elapsed,
        nav && !nav.onStrip
          ? (ctx) =>
              taxiMap(
                ctx,
                1200,
                900,
                flight,
                nav,
                routes[flight.a.i],
                false,
                true,
              )
          : null,
      );
    c.clearRect(0, 0, W, H);
    if (flight) drawFlight(flight);
    else drawStands();
    if (!focus) compass((flight?.h ?? player.h) + look);
  }
  requestAnimationFrame(frame);
}
function refreshLanguage() {
  $("viewName").textContent = tr(views[view]);
  $("timeMode").textContent = tr(cycle[timeSlot()]);
  $("clouds").lastElementChild.textContent = tr(conditions[weather.value]);
  if (!flight) $("place").textContent = tr("KSFO　旧金山国际机场");
  if (!flight && near)
    $("near").innerHTML = tr("<kbd>E</kbd> 登机　") + near.name;
  if (currentNotice && !$("toast").hidden)
    $("toast").textContent = currentNotice();
  const tip = $("tip");
  if (!tip.hidden && flight && tip.dataset.control)
    tip.textContent = caption(flight, tip.dataset.control);
  visits?.relabel();
  impact?.relabel();
  replay?.relabel();
  if (panel) {
    const article = document.querySelector("#screen article");
    const top = article.scrollTop;
    show(panel, panel === "map" ? chartState?.snapshot() : undefined);
    article.scrollTop = top;
  }
}
function init() {
  bindShell();
  const sizes = new ResizeObserver(measureHeading);
  sizes.observe($("brand"));
  sizes.observe(document.querySelector("header .row:last-child"));
  sizes.observe(document.querySelector("header"));
  window.addEventListener("skyport-language", refreshLanguage);

  render = new T.WebGLRenderer({
    canvas: game,
    antialias: true,
    logarithmicDepthBuffer: true,
    powerPreference: "high-performance",
  });
  render.shadowMap.enabled = true;
  render.shadowMap.autoUpdate = false;
  render.shadowMap.type = T.PCFSoftShadowMap;
  scene = new T.Scene();
  scene.background = new T.Color(0xa6d2eb);
  scene.fog = new T.FogExp2(0xc4dae7, 0.000046);
  camera = new T.PerspectiveCamera(60, 1, 0.12, 430000);
  scene.add(new T.HemisphereLight(0xe1eeff, 0xb7abb0, 1.56));
  sun = new T.DirectionalLight(0xffeed7, 2.36);
  sun.position.set(-255, 280, -620);
  sun.target.position.set(-540, 0, -830);
  scene.add(sun, sun.target);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.bias = -0.00019;
  sun.shadow.normalBias = 0.042;
  Object.assign(sun.shadow.camera, {
    left: -188,
    right: 188,
    top: 152,
    bottom: -152,
    near: 50,
    far: 900,
  });
  sun.shadow.camera.updateProjectionMatrix();
  updateSky = world(scene, render);

  planes = airport(scene);
  dayLighting = lighting(scene, sun, planes);
  rampTraffic = ramp(scene);
  impact = impactSequence(scene, camera, height);
  $("jumpRunway").onclick = () => quickStart();
  $("jumpAir").onclick = () => quickStart(true);
  $("assistLevel").onclick = () => action("Space");
  $("revisitImpact").onclick = watchImpact;
  $("recoverTime").onclick = rewind;
  $("finishImpact").onclick = reportImpact;
  $("filmFrozen").onclick = impact.pause;
  spray = wheelSpray(scene);
  replay = landingCamera(
    camera,
    () => {
      releasePointer();
      key.clear();
      beforeReplay = {
        condition: weather.value,
        layer: $("layer").hidden,
        hud: $("hud").hidden,
      };
      $("layer").hidden = $("hud").hidden = true;
    },
    () => {
      weather.value = beforeReplay.condition;
      $("layer").hidden = beforeReplay.layer;
      $("hud").hidden = beforeReplay.hud;
      key.clear();
      spray(null);
      last = performance.now();
      render.shadowMap.needsUpdate = true;
      camera.up.set(0, 1, 0);
    },
  );
  $("watchLanding").onclick = () => replay.open();
  rain = createRain(render, scene, sun, puddles(scene, planes, destinations));
  deck = makeDeck();
  showArrows = groundGuide(scene);
  resize();
  addEventListener("resize", resize);
  visits = createVisits(
    camera,
    sun,
    render,
    () => {
      key.clear();
      showArrows(null, false);
      releasePointer();
    },
    () => {
      last = performance.now();
      key.clear();
      render.shadowMap.needsUpdate = true;
    },
    (chosen) => exterior(planes, flight, player, chosen),
  );
  $("timeMode").onclick = () => action("BracketRight");
  $("clouds").onclick = () => action("KeyK");
  $("inspect").onclick = () => action("KeyZ");
  $("visit").onclick = () => visits.select(0);
  position(0, true);
  refreshLanguage();
  measureHeading();
  frame(performance.now());
  $("splash").hidden = true;
}
try {
  init();
} catch (e) {
  $("splash").textContent =
    tr("无法加载三维场景，请使用支持 WebGL 2 的桌面浏览器。 ") + e.message;
  console.error(e);
}
