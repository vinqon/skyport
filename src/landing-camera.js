import { tr } from "./i18n.js";
import { kt, clamp } from "./flight.js";
import { V } from "./mesh.js";

// Retain the final approach and roll-out, independent of the rendering rate.
// Frames have their own copies of all mutable cockpit and touchdown data.
export function landingCamera(camera, enter, leave) {
  const $ = (id) => document.getElementById(id);
  const host = $("landingFilm"),
    bar = $("scrub"),
    toggle = $("filmPlay");
  const frames = [];
  let owner,
    active = false,
    playing = false,
    tick = 0,
    mode = 0,
    rate = 1,
    last = -1,
    touch = -1,
    first = 0,
    pivot,
    anchor;
  function reset() {
    frames.length = 0;
    owner = null;
    touch = -1;
    first = 0;
    last = -1;
    $("watchLanding").hidden = true;
  }
  function capture(f, condition) {
    if (owner !== f) {
      reset();
      owner = f;
    }
    if (f.crash || (f.park && last >= 0 && frames.at(-1)?.park)) return;
    if (!f.landed && (f.ground || f.agl > 1050)) return;
    const transition = !!f.landed && touch < 0;
    if (!transition && !f.park && f.simTime - last < 0.049) return;
    if (transition) {
      touch = f.simTime;
      pivot = V(f.x, f.y, f.z);
      // Fixed station near touchdown with long-lens tracking.
      const l = f.a.len,
        side = Math.max(74, l * 1.7);
      anchor = V(
        f.x + Math.cos(f.h) * side + Math.sin(f.h) * 24,
        f.y + 3.5,
        f.z + Math.sin(f.h) * side - Math.cos(f.h) * 24,
      );
    }
    const snap = {
      ...f,
      condition,
      systems: { ...f.systems },
      landed: f.landed ? { ...f.landed } : null,
    };
    frames.push(snap);
    last = f.simTime;
    if (touch < 0 && frames.length > 580) frames.shift();
    if (frames.length > 3400)
      frames.splice(Math.min(580, frames.length - 2), 1);
    if (f.landed && f.park && frames.length > 2)
      $("watchLanding").hidden = false;
  }
  function status(v) {
    playing = v;
    toggle.textContent = v ? tr("暂停") : tr("播放");
  }
  function angle(n) {
    mode = n;
    host
      .querySelectorAll("[data-camera]")
      .forEach((b, i) => b.setAttribute("aria-pressed", String(i === n)));
  }
  function open() {
    if (active || touch < 0 || !owner?.park || frames.length < 3) return;
    active = true;
    enter();
    first = Math.max(frames[0].simTime, touch - 15);
    tick = Math.max(first, touch - 5);
    rate = 1;
    $("filmRate").textContent = "1×";
    bar.min = first;
    bar.max = last;
    bar.value = tick;
    $("marker").style.left = (100 * (touch - first)) / (last - first) + "%";
    host.hidden = false;
    relabel();
    status(true);
    angle(0);
  }
  function relabel() {
    if (!active) return;
    status(playing);
    advance(0);
    $("filmHeading").textContent =
      owner.a.name +
      "   /   " +
      (owner.landed.outside
        ? tr("场外着陆")
        : owner.landed.runway.code + "  " + owner.landed.runway.id);
    $("filmRoll").textContent =
      (owner.landed.wet ? tr("湿跑道") : tr("干跑道")) +
      tr("　·　接地 ") +
      owner.landed.vs.toFixed(2) +
      tr(" m/s　·　滑跑 ") +
      Math.round(owner.landed.roll) +
      " m" +
      (owner.landed.outside
        ? ""
        : tr("　·　剩余 ") + Math.round(owner.landed.remaining) + " m");
  }
  function close() {
    active = false;
    host.hidden = true;
    status(false);
    leave();
  }
  function play() {
    if (tick >= last) tick = first;
    status(!playing);
  }
  function jump(to) {
    tick = clamp(to, first, last);
    bar.value = tick;
    status(false);
  }
  function key(code) {
    if (!active) return false;
    if (["Escape", "KeyR"].includes(code)) close();
    if (code === "Space") play();
    if (code === "ArrowLeft") jump(tick - 0.25);
    if (code === "ArrowRight") jump(tick + 0.25);
    if (code === "KeyU") host.hidden = !host.hidden;
    if (code === "KeyC") angle((mode + 1) % 4);
    if (/^Digit[1-4]$/.test(code)) angle(Number(code.at(-1)) - 1);
    return true;
  }
  host.onclick = (e) => {
    const id = e.target.id;
    if (e.target.dataset.camera !== undefined)
      angle(Number(e.target.dataset.camera));
    if (id === "filmClose") close();
    if (id === "filmPlay") play();
    if (id === "filmTouch") jump(touch);
    if (id === "filmRate") {
      rate = rate === 1 ? 0.25 : rate === 0.25 ? 0.5 : rate === 0.5 ? 2 : 1;
      $("filmRate").textContent = rate + "×";
    }
  };
  bar.oninput = () => jump(Number(bar.value));
  function advance(dt) {
    if (playing) tick = Math.min(last, tick + dt * rate);
    if (tick >= last) status(false);
    let lo = 0,
      hi = frames.length - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (frames[mid].simTime <= tick) lo = mid;
      else hi = mid;
    }
    const a = frames[lo],
      b = frames[hi];
    const t = clamp(
      (tick - a.simTime) / Math.max(1e-6, b.simTime - a.simTime),
      0,
      1,
    );
    const f = { ...(t >= 1 ? b : a), replay: true };
    for (const k of [
      "x",
      "y",
      "z",
      "speed",
      "vs",
      "h",
      "bank",
      "pitch",
      "gearPos",
      "flapPos",
      "simTime",
      "distance",
      "ias",
      "wheelBrake",
      "power",
      "fanAngle",
    ]) {
      if (Number.isFinite(a[k]) && Number.isFinite(b[k]))
        f[k] = a[k] + (b[k] - a[k]) * t;
    }
    if (f.landed)
      f.landed = {
        ...f.landed,
        roll: Math.max(0, f.distance - f.landed.distance),
      };
    bar.value = tick;
    const phase = tick - touch;
    $("filmData").textContent =
      (phase >= 0 ? "+" : "") +
      phase.toFixed(2) +
      " s　·　" +
      Math.round(f.speed * kt) +
      " kt　·　" +
      (f.landed
        ? f.gripLimited
          ? tr("抓地力受限")
          : f.brake
            ? tr("制动中")
            : tr("接地")
        : tr("离地 ") + Math.max(0, Math.round(f.y - pivot.y)) + " m");
    return f;
  }
  function pose(f) {
    const x = f.x,
      y = f.y,
      z = f.z,
      h = f.h,
      L = f.a.len,
      D = f.a.deck;
    const point = (side, high, ahead) =>
      V(
        x + Math.cos(h) * side + Math.sin(h) * ahead,
        y + high,
        z + Math.sin(h) * side - Math.cos(h) * ahead,
      );
    camera.up.set(0, 1, 0);
    if (mode === 0) {
      camera.position.copy(anchor);
      const d = anchor.distanceTo(point(0, D + 1, 0));
      camera.fov = clamp(
        (2 * Math.atan((L * 0.447) / Math.max(1, d)) * 180) / Math.PI,
        2.1,
        41,
      );
      camera.lookAt(point(0, D + 1, 0.018 * L));
    } else if (mode === 1) {
      camera.position.copy(point(-L * 0.95, L * 0.245, -L * 0.96));
      camera.fov = 43;
      camera.lookAt(point(0, D + 0.8, 0));
    } else if (mode === 2) {
      camera.position.copy(point(f.a.span * 0.224, 2.15, L * 0.04));
      camera.fov = 52;
      camera.lookAt(point(f.a.span * 0.093, 1.26, -L * 0.069));
    } else {
      camera.position.copy(point(0.4 * L, L * 1.85, -0.42 * L));
      camera.fov = 51;
      camera.lookAt(point(0, 0, L * 0.12));
    }
    camera.updateProjectionMatrix();
  }
  return {
    relabel,
    open,
    reset,
    close,
    advance,
    key,
    pose,
    capture,
    get active() {
      return active;
    },
  };
}
