import { contactForces, landingRoll } from "./traction.js";
import { trip } from "./routes.js";
import { systems, powerStep, syncPanel, resetSelection } from "./avionics.js";
// SI units. +x east, +z south. True heading clockwise from north.
export const rad = Math.PI / 180,
  kt = 1.943844,
  ft = 3.28084;
export const clamp = (v, l, h) => Math.max(l, Math.min(h, v)),
  wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const fleet = [
  // length, span, diameter, height, mass tonnes, wing m², total thrust kN, Mach limit, nacelle radius, stand
  [
    "A320neo",
    "AIRBUS",
    37.57,
    35.8,
    3.95,
    11.76,
    65,
    122.6,
    242,
    0.82,
    1.13,
    -394,
    0x087979,
    "PACIFICA",
  ],
  [
    "737-800",
    "BOEING",
    39.47,
    35.8,
    3.76,
    12.55,
    66,
    124.6,
    242,
    0.82,
    1.02,
    -446,
    0xce5037,
    "CALDERA",
  ],
  [
    "787-9",
    "BOEING",
    62.81,
    60.1,
    5.77,
    17.02,
    205,
    377,
    640,
    0.9,
    1.78,
    -512,
    0x27469a,
    "MERIDIAN",
  ],
  [
    "A350-900",
    "AIRBUS",
    66.8,
    64.75,
    5.96,
    17.05,
    219,
    443,
    748,
    0.89,
    1.81,
    -590,
    0x86538c,
    "SIERRA",
  ],
  [
    "A380-800",
    "AIRBUS",
    72.72,
    79.75,
    7.14,
    24.09,
    473,
    845,
    1240,
    0.89,
    1.86,
    -682,
    0x163258,
    "HORIZON",
  ],
].map(
  (
    [
      name,
      brand,
      len,
      span,
      dia,
      height,
      mass,
      S,
      T,
      mmo,
      engine,
      x,
      color,
      airline,
    ],
    i,
  ) => {
    const m = mass * 1000,
      ref = Math.sqrt((2 * m * 9.81) / (1.225 * S * 2.48)) * 1.25;
    return {
      name,
      brand,
      len,
      span,
      dia,
      height,
      m,
      S,
      T: T * 1000,
      mmo,
      engine,
      x,
      color,
      airline,
      i,
      ref,
      vr: ref * 1.055,
      z: -830,
      deck: [3.5, 2.98, 4.86, 5.13, 5.25][i],
      door: len * 0.5 - [5.35, 5.28, 6.3, 6.1, 6.6][i],
    };
  },
);
export function air(h) {
  h = Math.max(0, h);
  const temp = Math.max(216.65, 288.15 - 0.0065 * h),
    p =
      h < 11000
        ? 101325 * (temp / 288.15) ** 5.25588
        : 22632 * Math.exp(-(h - 11000) / 6341.6);
  return { rho: p / (287.05 * temp), sound: Math.sqrt(401.87 * temp), p, temp };
}
export function runways(data) {
  return data.flatMap(([code, width, p, q]) =>
    [
      [p, q],
      [q, p],
    ].map(([[id, x, z], [other, x2, z2]]) => {
      const h = Math.atan2(x2 - x, z - z2),
        dx = Math.sin(h),
        dz = -Math.cos(h);
      return {
        code,
        id,
        other,
        x,
        z,
        h,
        dx,
        dz,
        width,
        y: code == "KSJC" ? 15 : 3,
        len: Math.hypot(x2 - x, z2 - z),
        local: (X, Z) => [
          (X - x) * dx + (Z - z) * dz,
          (Z - z) * dx - (X - x) * dz,
        ],
        at: (s, t = 0) => [x + dx * s - dz * t, z + dz * s + dx * t],
      };
    }),
  );
}
export function create(a, r, mode = "stand") {
  const approach = mode == "final",
    stand = mode == "stand";
  const [x, z] = stand ? [a.x, a.z] : r.at(approach ? -8000 : 165);
  return {
    a,
    r,
    x,
    z,
    y: r.y + (approach ? 435 : 0),
    h: stand ? Math.PI : r.h,
    bank: 0,
    pitch: approach ? 1.7 * rad : 0,
    speed: approach ? a.ref * 1.023 : 0,
    vs: approach ? -a.ref * 0.0524 : 0,
    ias: approach ? a.ref : 0,
    mach: 0,
    ground: !approach,
    gear: true,
    gearPos: 1,
    flaps: approach ? 3 : 1,
    flapPos: approach ? 3 : 1,
    throttle: approach ? 0.41 : 0,
    power: approach ? 0.41 : 0,
    park: !approach,
    airtime: approach ? 50 : 0,
    pitchRate: 0,
    rollRate: 0,
    stall: false,
    autopilot: "",
    landed: null,
    crash: null,
    recovering: false,
    warning: "",
    load: 1,
    distance: 0,
    brake: false,
    steering: 0,
    systems: systems(),
    simTime: 0,
    taxiAssist: stand,
    checked: false,
    offPavement: 0,
    wet: false,
    gripLimited: false,
    wheelBrake: 0,
  };
}
const move = (a, b, v) => a + clamp(b - a, -v, v);
export function engage(f, mode) {
  f.autopilot = mode;
  f.systems.athr = !!mode;
  if (!mode) resetSelection(f);
  f.alt = f.y;
  f.course = f.h;
  f.target = clamp(f.ias, 1.14 * f.a.ref, 155);
  if (mode === "hold") syncPanel(f);
}
export function recover(f) {
  if (f.ground || f.crash) return;
  engage(f, "");
  f.tour = false;
  f.recovering = true;
  f.systems.spoilers = false;
}
export function approachData(f) {
  const [s, t] = f.r.local(f.x, f.z);
  return {
    s,
    t,
    glide: Math.max(0, 15 - s * 0.052408),
    angle: wrap(f.h - f.r.h),
  };
}
export function step(f, u, dt, env) {
  if (f.crash) return;
  let { a, speed: v, ground } = f;
  const s = f.systems,
    engineFactor = powerStep(f, dt);
  const { rho, sound } = air(f.y),
    g = 9.80665 * (6371000 / (6371000 + f.y)) ** 2;
  const gamma = ground ? 0 : Math.atan2(f.vs, Math.max(1, v)),
    tas = Math.hypot(v, f.vs);
  f.ias = tas * Math.sqrt(rho / 1.225);
  f.mach = tas / sound;
  const q = 0.5 * rho * tas * tas,
    scale = (q * a.S) / a.m;
  const fail = (reason, point, kind = "terrain") => {
    f.crash = {
      reason,
      kind,
      point,
      speed: f.ias * kt,
      vs: f.vs,
      alt: f.y,
      energy: (a.m * tas * tas) / 2e6,
      normalEnergy: (a.m * f.vs * f.vs) / 2e6,
    };
    f.autopilot = "";
  };
  const lapse = Math.exp(
    -Math.max(0, f.y - 9800) / [8100, 7800, 18500, 19900, 19000][a.i],
  );
  f.available =
    (rho / 1.225) ** 0.81 * Math.max(0.25, 1 - 0.32 * f.mach) * lapse;
  if (f.recovering && (ground || u.pitch || u.roll || u.thrust || u.yaw)) {
    f.recovering = false;
  }
  const auto = f.autopilot,
    app = auto === "app",
    ag = approachData(f);
  if (!ground || v < 0.7) s.reverse = false;
  if (u.thrust) s.athr = false;
  const automaticBrakes =
    ground && f.landed && s.autobrake && f.throttle < 0.08;
  f.brake = !!(u.brake || f.park || (ground && app) || automaticBrakes);
  s.brakeHeat = clamp(
    s.brakeHeat + dt * (f.wheelBrake * v * 0.058 - 0.004 * (s.brakeHeat - 24)),
    24,
    900,
  );
  if (!ground && f.recovering) {
    // Recovery aid spends altitude if needed. Keep position, speed and
    // momentum continuous; it cannot undo an impact or teleport to safety.
    f.rollRate = 0;
    f.pitchRate = 0;
    f.bank = move(f.bank, 0, 0.53 * dt);
    const slow = f.ias < a.ref * 1.17;
    const excess = f.mach > a.mmo * 0.96 || f.ias * kt > 328;
    if (excess) {
      f.gear = false;
      f.flaps = 0;
    }
    f.throttle = slow ? 1 : excess ? 0 : 0.69;
    const targetLift = g + clamp((slow ? -0.25 : -0.68) * f.vs, -2.4, 3.2);
    const desired = clamp(
      (targetLift / Math.max(1, scale) - 0.25 - 0.22 * f.flapPos) / 5.5,
      -0.08,
      slow ? 0.155 : 0.171,
    );
    f.pitch = move(f.pitch, clamp(gamma + desired, -1.2, 0.42), dt * 0.43);
    if (
      !slow &&
      !excess &&
      Math.abs(f.bank) < 0.04 &&
      Math.abs(f.vs) < 1.6 &&
      Math.abs(f.pitch - gamma) < 0.204
    ) {
      f.recovering = false;
      if (s.bus) engage(f, "hold");
    }
  } else if (!ground && auto) {
    let desiredVs = clamp((f.alt - f.y) * 0.15, -9, 9),
      desiredH = f.course,
      desiredSpeed = f.target;
    if (auto === "hold" && s.vs !== null) {
      const speed = s.vs / 197;
      if (s.altitude === null) {
        desiredVs = speed;
        f.alt = f.y;
      } else if (Math.sign(speed) === Math.sign(f.alt - f.y))
        desiredVs = clamp(desiredVs, -Math.abs(speed), Math.abs(speed));
      else desiredVs = 0;
    }
    if (app) {
      const above = f.y - f.r.y;
      desiredH =
        f.r.h - clamp(Math.atan2(ag.t, Math.max(400, v * 11)), -0.52, 0.52);
      desiredVs =
        above < 12
          ? -clamp(above * 0.255 + 0.52, 0.66, 3.5)
          : clamp(-0.0524 * v + (ag.glide - above) * 0.21, -12, 7);
      desiredSpeed = a.ref * (above < 12 ? 0.965 : 1);
      f.gear = true;
      f.flaps = 3;
    }
    const targetBank = clamp(wrap(desiredH - f.h) * 1.65, -0.48, 0.48);
    f.bank = move(f.bank, targetBank, 0.24 * dt);
    const liftTarget =
      (g + clamp((desiredVs - f.vs) * 1.35, -2, 2)) /
      Math.max(0.6, Math.cos(f.bank));
    const alpha = clamp(
      (liftTarget / Math.max(1, scale) - 0.25 - 0.22 * f.flapPos) / 5.5,
      -0.08,
      0.2,
    );
    f.pitch = move(
      f.pitch,
      Math.atan2(desiredVs * 0.25 + f.vs * 0.75, Math.max(v, 25)) + alpha,
      0.09 * dt,
    );
    const coeff = liftTarget / Math.max(scale, 1);
    const needed =
      (0.021 + 0.042 * coeff ** 2 + 0.019 * f.gearPos + 0.016 * f.flapPos) *
        scale +
      (g * desiredVs) / Math.max(30, v);
    if (!s.athr && !app && !f.tour)
      f.throttle = clamp(f.throttle + (u.thrust || 0) * dt * 0.42, 0, 1);
    else
      f.throttle =
        app && f.y - f.r.y < 11
          ? 0
          : clamp(
              (needed + (desiredSpeed - f.ias) * 0.44) /
                ((a.T / a.m) * f.available),
              0,
              1,
            );
  } else {
    if (ground && app) f.throttle = 0;
    else if (ground && f.taxiAssist) {
      // Taxi speed protection only adjusts power. Steering stays with the player.
      const high = v > 7.8 ? 0.04 : 0.255;
      f.throttle = clamp(f.throttle + (u.thrust || 0) * dt * 0.18, 0, 0.255);
      if (u.brake || f.park) f.throttle = 0;
      if (v > 7.25)
        f.throttle = Math.min(
          f.throttle,
          Math.max(high, 0.26 - (v - 7.25) * 0.41),
        );
    } else f.throttle = clamp(f.throttle + (u.thrust || 0) * dt * 0.43, 0, 1);
    if (!ground) {
      f.rollRate = move(f.rollRate, (u.roll || 0) * 0.37, dt * 1.3);
      f.bank = clamp(f.bank + f.rollRate * dt, -1.42, 1.42);
    } else {
      f.bank = 0;
      f.rollRate = 0;
      const steer = clamp(u.roll || (u.yaw || 0) * 0.23, -1, 1);
      f.steering = move(f.steering, steer, (steer ? 2.25 : 3.75) * dt);
    }
    const command = (u.pitch || 0) * rad * (ground ? 4.6 : 5.2);
    f.pitchRate = move(f.pitchRate, command, dt * 0.39);
    f.pitch = clamp(f.pitch + f.pitchRate * dt, -1.12, 1.15);
    if (ground) {
      if (v < a.vr * 0.82 || f.landed || app)
        f.pitch = move(f.pitch, 0, dt * 0.16);
      f.pitch = clamp(f.pitch, 0, v < a.vr * 0.82 ? 0 : 0.24);
    }
  }
  if (!ground && !auto && s.athr) {
    const target = (s.speed ?? Math.round(f.ias * kt)) / kt;
    const trim =
      (0.021 +
        0.042 * (g / Math.max(scale, 1)) ** 2 +
        0.019 * f.gearPos +
        0.016 * f.flapPos) *
        scale +
      g * Math.sin(gamma);
    f.throttle = clamp(
      (trim + (target - f.ias) * 0.36) / ((a.T / a.m) * f.available),
      0,
      1,
    );
  }
  f.power = move(f.power, f.throttle, dt * 0.28);
  if (f.landed && f.park) {
    s.autobrake = 0;
    s.reverse = false;
  }
  f.gearPos = move(f.gearPos, +f.gear, dt * 0.14);
  f.flapPos = move(f.flapPos, f.flaps, dt * 0.32);
  const alpha = f.pitch - gamma,
    limit = 0.29 - 0.011 * f.flapPos;
  f.alpha = alpha;
  f.stall = !ground && (alpha > limit || alpha < -0.265);
  let cl = clamp(0.25 + 5.5 * alpha + 0.22 * f.flapPos, -1.25, 2.48);
  if (f.stall) {
    cl *= Math.max(0.22, 1 - 3.8 * (Math.abs(alpha) - Math.min(0.265, limit)));
    // Aerodynamic restoring moment changes sign for negative incidence.
    f.pitch = clamp(f.pitch - Math.sign(alpha) * dt * 0.211, -1.24, 1.12);
    f.autopilot = "";
    f.tour = false;
  }
  const fastGear = f.gearPos * clamp((f.ias * kt - 255) / 85, 0, 1);
  const fastFlaps = f.flapPos * clamp((f.ias * kt - 211) / 110, 0, 1);
  const cd =
    0.021 +
    (s.spoilers ? 0.079 : 0) +
    0.042 * cl * cl +
    0.019 * f.gearPos +
    0.016 * f.flapPos +
    Math.max(0, f.mach - a.mmo + 0.06) ** 2 * 2 +
    0.029 * fastGear +
    0.019 * fastFlaps +
    (f.stall ? 0.28 : 0);
  const thrust =
    ((((u.reverse || s.reverse) && ground && v > 1 ? -0.39 : f.power) * a.T) /
      a.m) *
    f.available *
    engineFactor;
  const lift = cl * scale * (s.spoilers ? 0.7 : 1),
    drag = cd * scale;
  const acc =
    thrust * Math.cos(f.pitch) -
    drag * Math.cos(gamma) -
    lift * Math.cos(f.bank) * Math.sin(gamma);
  const vertical =
    thrust * Math.sin(f.pitch) -
    drag * Math.sin(gamma) +
    lift * Math.cos(f.bank) * Math.cos(gamma) -
    g;
  f.load = ground ? 1 : lift / g;
  if (ground) {
    const rough = env.rough?.(f.x, f.z);
    const tyre = contactForces(f, v, vertical, g, automaticBrakes, u.brake);
    f.gripLimited = tyre.limited;
    f.wheelBrake = tyre.brake;
    f.h += (tyre.turn / Math.max(0.001, v)) * dt;
    const friction = tyre.rolling + tyre.brake + (rough ? 1.1 : 0);
    f.offPavement = rough ? f.offPavement + v * dt : 0;

    if (f.taxiAssist && env.runway) {
      const r = env.runway(f.x, f.z);
      if (
        r &&
        Math.abs(Math.sin(r.h - f.h)) < Math.sin(7 * rad) &&
        Math.abs(r.local(f.x, f.z)[1]) < 18
      )
        f.taxiAssist = false;
    }
    f.speed = Math.max(0, v + (acc - friction) * dt);
    if (f.park) f.speed = 0;
    if (f.pitch > rad * 11.5 && v > 40) {
      f.pitch = rad * 11.5;
      f.pitchRate = 0;
    }
    if (vertical > 0 && v > 40 && !f.landed) {
      f.ground = false;
      f.airtime = 0;
      f.vs = vertical * dt;
    }
  } else {
    f.gripLimited = false;
    f.wheelBrake = 0;
    f.airtime += dt;
    f.speed = Math.max(0, v + acc * dt);
    f.vs += vertical * dt;
    f.h +=
      ((lift * Math.sin(f.bank)) / Math.max(22, v) + (u.yaw || 0) * 0.035) * dt;
  }
  if (!f.park) f.h += dt * (s.spoolLeft - s.spoolRight) * f.power * 0.033;
  if (f.stall) s.athr = false;
  f.warning = ground
    ? ""
    : f.stall
      ? "失速"
      : f.load > 3.3 || f.load < -1.55
        ? "过载"
        : fastGear > 0.1
          ? "起落架超速"
          : fastFlaps > 0.14
            ? "襟翼超速"
            : f.mach > a.mmo || f.ias * kt > 360
              ? "超速"
              : "";
  // High-speed drag and the pitch response still apply. Exceedances are
  // recoverable regardless of duration; only physical impact ends a flight.
  const px = f.x,
    pz = f.z;
  f.x += Math.sin(f.h) * f.speed * dt;
  f.z -= Math.cos(f.h) * f.speed * dt;
  f.distance += f.speed * dt;
  f.y += f.vs * dt;
  const floor = env.height(f.x, f.z);
  f.agl = f.y - floor;
  // Check the forward end during a steep dive before the centre of mass
  // reaches the surface. This also locates the origin of a splash or skid.
  if (!f.ground && f.pitch < -0.12 && f.agl < a.len * 0.55) {
    const reach = a.len * 0.47 * Math.cos(f.pitch);
    const x = f.x + Math.sin(f.h) * reach,
      z = f.z - Math.cos(f.h) * reach;
    const y = env.height(x, z);
    if (f.y + a.deck + a.len * 0.47 * Math.sin(f.pitch) <= y) {
      const water = y <= 0 || env.water?.(x, z);
      return fail(
        water ? "撞击水面" : "机头触地",
        { x, y, z },
        water ? "water" : "terrain",
      );
    }
  }
  if (env.hit?.(f)) {
    if (ground && v < 12) {
      f.x = px;
      f.z = pz;
      f.speed = 0;
      f.throttle = f.power = 0;
      f.park = true;
      f.tour = false;
      f.warning = "前方有障碍，已刹停";
      return;
    }
    return fail("撞上建筑物或其他飞机", undefined, "obstacle");
  }
  if (
    Math.abs(f.bank) > 0.04 &&
    f.agl < Math.abs(Math.sin(f.bank)) * a.span * 0.49 - a.deck + 0.4
  )
    return fail("翼尖触地");
  if (!f.ground && Math.max(Math.abs(f.x), Math.abs(f.z)) > 760000)
    f.warning = "已到地图边缘，请转弯返航";
  if (f.ground || f.y <= floor) {
    if (floor <= 0 || env.water?.(f.x, f.z))
      return fail("撞击水面", undefined, "water");
    if (floor > f.y + 1.2 && !ground) return fail("撞击地形");
    if (!f.ground) {
      let runway = env.runway(f.x, f.z);
      if (f.gearPos < 0.98) return fail("起落架未放下锁定");
      const outside = !runway;
      if (outside) {
        const ahead = env.height(
          f.x + Math.sin(f.h) * 18,
          f.z - Math.cos(f.h) * 18,
        );
        if (f.vs < -4.8 || Math.abs(ahead - floor) > 2.9)
          return fail("撞击地形");
        // A controlled off-field landing can roll to a stop. No invented runway.
        runway = f.r;
      }

      if (f.vs < -7.1 || f.pitch < -0.14 || f.pitch > 0.32)
        return fail("接地姿态异常或下降过快");
      if (f.airtime > 2) {
        f.landed = {
          vs: f.vs,
          ias: f.ias,
          runway,
          hard: f.vs < -2.7,
          wet: f.wet,
          outside,
          distance: f.distance,
          forward: Math.cos(f.h - runway.h) > 0,
          deviation: 0,
          time: f.simTime,
          roll: 0,
          remaining: 0,
          limited: false,
        };
        if (app) s.spoilers = true;
        f.recovering = false;
        f.throttle = 0;
      }
    }
    f.ground = true;
    f.y = floor;
    f.vs = 0;
    landingRoll(f);
    if (f.landed && f.speed < 0.2 && !f.park && f.brake) {
      f.park = true;
      f.autopilot = "";
      f.tour = false;
    }
    if (f.landed && f.speed > 8 && !env.runway(f.x, f.z))
      f.landed.outside = true;
  }
}

// A continuous sightseeing circuit. The pilot supplies the same attitude, power
// and configuration commands available to manual flight, without moving the aircraft.
export function tourRoute(r) {
  return trip(r).path;
}
export function tourPilot(f) {
  if (f.crash || f.landed || f.autopilot === "app") return {};
  f.park = false;
  if (f.ground || f.y < 115) {
    f.throttle = 1;
    if (f.ground) {
      const departure = f.departure || f.r;
      const [, cross] = departure.local(f.x, f.z);
      const correction =
        wrap(departure.h - f.h) -
        Math.atan2(cross, Math.max(42, f.speed * 2.1));
      return {
        roll: clamp(correction * 2, -0.36, 0.36),
        pitch: f.ias >= f.a.vr && f.pitch < 10.4 * rad ? 1 : 0,
      };
    }
    if (!f.ground) f.gear = false;
    return { pitch: f.ias >= f.a.vr && f.pitch < 10.4 * rad ? 1 : 0 };
  }
  if (!f.autopilot) engage(f, "tour");
  f.gear = false;
  if (f.ias > 97) f.flaps = 0;
  const { path: route, alt, remain } = trip(f.r);
  f.leg ??= 0;
  let [x, z] = route[f.leg];
  let dist = Math.hypot(x - f.x, z - f.z);
  if (
    f.leg < route.length - 1 &&
    dist < (f.leg === 0 ? 800 : f.leg === route.length - 2 ? 2250 : 3050)
  ) {
    f.leg++;
    [x, z] = route[f.leg];
  }
  f.course = Math.atan2(x - f.x, f.z - z);
  const left = remain[f.leg] + Math.hypot(x - f.x, z - f.z);
  const sfo = f.r.code === "KSFO";
  f.alt = sfo
    ? f.leg < 5
      ? 945
      : 852
    : Math.min(alt, f.r.y + Math.max(850, (left - 2000) * 0.051));
  f.target = sfo
    ? f.leg < 5
      ? 115
      : 97
    : left < 25000
      ? 97
      : left < 44000 || f.y < 900
        ? 115
        : 142;
  if (f.leg === route.length - 1 && approachData(f).s > -13800)
    engage(f, "app");
  return {};
}
