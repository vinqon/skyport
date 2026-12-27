// Game-level electrical, engine and flight control state. Values in the
// selector panel are in cockpit units. Internal motion uses SI throughout.
const limit = (v, min, max) => Math.max(min, Math.min(max, v));
const deg = Math.PI / 180,
  knots = 1.943844,
  feet = 3.28084;
export function systems() {
  return {
    battery: true,
    bus: true,
    charge: 1,
    genLeft: true,
    genRight: true,
    engineLeft: true,
    engineRight: true,
    spoolLeft: 1,
    spoolRight: 1,
    navLight: true,
    beacon: true,
    landingLight: false,
    strobe: false,
    taxiLight: false,
    wiper: false,
    flood: false,
    backlight: true,
    fd: true,
    athr: false,
    spoilers: false,
    autobrake: 0,
    brightness: 1,
    baro: 1013,
    range: 20,
    heading: null,
    speed: null,
    altitude: null,
    vs: null,
    ndMode: 0,
    enginePage: 0,
    standbyPage: 0,
    chrono: 0,
    running: false,
    busTest: false,
    reverse: false,
    dim: 1,
    brakeHeat: 24,
    stickX: 0,
    stickY: 0,
  };
}
export function electrical(s) {
  return (
    (s.genLeft && s.spoolLeft > 0.82) || (s.genRight && s.spoolRight > 0.82)
  );
}
export function powerStep(f, dt) {
  const s = f.systems;
  f.simTime += dt;
  if (s.running) s.chrono += dt;
  const powered = electrical(s);
  s.charge = limit(
    s.charge + dt * (powered ? 1 / 900 : s.bus ? -1 / 2400 : 0),
    0,
    1,
  );
  s.bus = powered || (s.battery && s.charge > 0);
  for (const side of ["Left", "Right"]) {
    const t = "spool" + side;
    s[t] = limit(
      s[t] +
        dt * (s["engine" + side] && (s.bus || s[t] > 0.84) ? 1 / 7 : -1 / 5),
      0,
      1,
    );
  }
  if (!s.bus) {
    s.athr = false;
    f.tour = false;
    f.autopilot = "";
  }
  const count = (s.spoolLeft ** 2 + s.spoolRight ** 2) * 0.5;
  if (count < 0.2) {
    s.athr = false;
    f.tour = false;
    f.autopilot = "";
  }
  return count;
}
export const pressureAltitude = (f) =>
  Math.round(f.y * feet + (f.systems.baro - 1013) * 27);
export const scaleOptions = [5, 10, 20, 40, 80, 160, 320];
const cycle = (v, k, n) => (v + (k < 0 ? -1 : 1) + n) % n;
export function setting(f, id) {
  const s = f.systems;
  switch (id) {
    case "heading":
      return (
        s.heading ?? ((Math.round((f.course ?? f.h) / deg) % 360) + 360) % 360
      );
    case "speed":
      return (
        s.speed ?? Math.round((f.target ?? Math.max(f.ias, f.a.vr)) * knots)
      );
    case "altitude":
      return (
        s.altitude ??
        (f.ground
          ? 5000
          : Math.round(((f.alt ?? f.y) * feet + (s.baro - 1013) * 27) / 100) *
            100)
      );
    case "vs":
      return s.vs ?? 0;
    case "gear":
      return f.gear ? "DN" : "UP";
    case "flaps":
      return f.flaps;
    case "throttle":
      return Math.round(f.throttle * 100) + "%";
    case "park":
      return f.park;
    case "ap":
      return !!f.autopilot;
    case "app":
      return f.autopilot === "app";
    case "running":
      return clockText(s.chrono);
    case "brightness":
    case "dim":
      return Math.round(s[id] * 100) + "%";
    case "ndMode":
      return ["ARC", "ROSE"][s.ndMode];
    case "enginePage":
      return ["ENG", "ELEC", "F/CTL"][s.enginePage];
    case "standbyPage":
      return ["STBY", "CHRONO", "BRAKES"][s.standbyPage];
    case "autobrake":
      return ["OFF", "LO", "MED", "MAX"][s.autobrake];
    default:
      return s[id];
  }
}
export function clockText(v) {
  return (
    String(Math.floor(v / 60) % 100).padStart(2, "0") +
    ":" +
    String(Math.floor(v % 60)).padStart(2, "0")
  );
}
export function syncPanel(f) {
  const s = f.systems;
  if (s.speed !== null) f.target = s.speed / knots;
  if (s.heading !== null) f.course = s.heading * deg;
  if (s.altitude !== null) f.alt = (s.altitude - (s.baro - 1013) * 27) / feet;
}
export function resetSelection(f) {
  const s = f.systems;
  s.heading = s.altitude = s.speed = s.vs = null;
}
export function turn(f, id, delta = 1) {
  const s = f.systems,
    v = setting(f, id);
  switch (id) {
    case "heading":
      s.heading = (v + delta + 360) % 360;
      break;
    case "speed":
      s.speed = limit(v + delta, 110, 340);
      break;
    case "altitude":
      s.altitude = limit(v + delta * 100, 100, 43000);
      if (
        s.vs === 0 ||
        (s.vs !== null && s.vs * (s.altitude - pressureAltitude(f)) < 0)
      )
        s.vs = null;
      break;
    case "vs":
      s.vs = limit(v + delta * 100, -4000, 4000);
      if (
        s.vs === 0 ||
        (s.altitude !== null && s.vs * (s.altitude - pressureAltitude(f)) < 0)
      )
        s.altitude = null;
      break;
    case "baro":
      s.baro = limit(s.baro + delta, 950, 1050);
      break;
    case "brightness":
    case "dim":
      s[id] = limit(s[id] + delta * 0.1, 0.2, 1);
      break;
    case "range":
      s.range =
        scaleOptions[
          cycle(scaleOptions.indexOf(s.range), delta, scaleOptions.length)
        ];
      break;
    case "enginePage":
    case "standbyPage":
      s[id] = cycle(s[id], delta, 3);
      break;
    case "ndMode":
      s.ndMode = 1 - s.ndMode;
      break;
    case "autobrake":
      s.autobrake = cycle(s.autobrake, delta, 4);
      break;
    case "running":
      if (delta < 0) {
        s.chrono = 0;
        s.running = false;
      } else s.running = !s.running;
      break;
    case "flaps":
      f.flaps = cycle(f.flaps, delta, 4);
      break;
    case "throttle":
      if (f.ground && f.park) return "请先松开停机刹车";
      if (f.tour || f.autopilot === "app") return "请先退出环飞或自动进近";
      s.athr = false;
      f.throttle = limit(
        f.throttle + delta * 0.04,
        0,
        f.ground && f.taxiAssist ? 0.255 : 1,
      );
      break;
    case "gear":
      if (f.ground) return "起落架地面锁定";
      if (f.autopilot === "app") return "自动进近正在控制起落架";
      f.gear = !f.gear;
      break;
    case "park":
      if (!f.ground || f.speed >= 1.5)
        return "请先按空格刹车，停稳后再设置停机刹车";
      f.park = !f.park;
      if (f.park) f.throttle = 0;
      break;
    case "athr":
      if (f.ground) return "自动推力在离地后可用";
      if (f.autopilot === "app" || f.tour) return "进近或环飞正在控制推力";
      s.athr = !s.athr;
      if (s.athr && s.speed === null) s.speed = Math.round(f.ias * knots);
      break;
    case "engineLeft":
    case "engineRight":
      if (!s[id] && !s.bus) return "启动发动机需要先接通电源";
      s[id] = !s[id];
      break;
    case "reverse":
      if (!f.ground || f.speed < 1) return "反推只在地面滑跑时可用";
      s.reverse = !s.reverse;
      if (s.reverse) f.throttle = 0;
      break;
    default:
      if (typeof s[id] === "boolean") s[id] = !s[id];
  }
  if (f.autopilot === "hold" || (s.athr && !f.autopilot)) syncPanel(f);
}
