import * as T from "three";
import {
  group,
  V,
  box,
  rod,
  face,
  sphere,
  mesh,
  bake,
  cyl,
  texture,
} from "./mesh.js";
import { cockpit } from "./instruments.js";
import { clamp } from "./flight.js";

export const views = [
  "驾驶舱",
  "机尾跟随",
  "左舷机翼",
  "右舷机翼",
  "机头前方",
  "垂直俯视",
  "前轮",
  "无遮挡",
];
export function pose(camera, p, f, view, look, tilt, zoom) {
  const { a } = f,
    L = a.len,
    H = a.deck,
    q = p.g.quaternion;
  p.g.visible = view !== 0 && view !== 7;
  function local(x, y, z) {
    return V(x, y, z).applyQuaternion(q).add(p.g.position);
  }
  const fov = (view === 0 ? 65 : view === 5 ? 51 : view === 6 ? 77 : 59) / zoom;
  if (fov !== camera.fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  camera.up.set(0, 1, 0);
  if (view === 0 || view === 7 || view === 6) {
    camera.position.copy(
      view === 6
        ? local(-0.6, 1.04, -L * 0.396)
        : local(-0.55, H + 1.25, -L * 0.435),
    );
    camera.quaternion.copy(q);
    camera.rotateY(-look);
    camera.rotateX((view === 6 ? -0.04 : -0.167) + tilt);
  } else if (view === 2 || view === 3) {
    const k = view === 2 ? -1 : 1;
    camera.position.copy(local(k * (a.dia * 0.52 + 0.08), H + 1.08, -L * 0.18));
    camera.up.applyQuaternion(q);
    camera.lookAt(local(k * a.span * 0.344, H - 0.12, L * 0.055));
    camera.rotateY(-look);
    camera.rotateX(tilt);
  } else if (view === 5) {
    camera.position.set(f.x, f.y + L * (1.89 + tilt), f.z);
    camera.up.set(Math.sin(f.h + look), 0, -Math.cos(f.h + look));
    camera.lookAt(f.x, f.y, f.z);
  } else {
    const az = f.h + look + (view === 1 ? -0.33 : Math.PI - 0.58);
    const d = view === 1 ? 1.6 : 1.22;
    camera.position.set(
      f.x - Math.sin(az) * L * d,
      f.y + L * ((view === 1 ? 0.6 : 0.185) + tilt),
      f.z + Math.cos(az) * L * d,
    );
    camera.position.y = Math.max(camera.position.y, f.y + 1.6);
    camera.lookAt(f.x, f.y + H + 2 + L * 0.042, f.z);
  }
}
// Interior uses its own depth buffer in metres, so scenery never clips through
// the instrument panel and moving the pilot's head reveals the side windows.
export function makeDeck() {
  const world = new T.Scene(),
    cam = new T.PerspectiveCamera(65, 1, 0.018, 6);
  const body = group(world),
    black = 0x131b22,
    panel = 0x425363,
    edge = 0x687886,
    seal = 0x080e14;
  const light = new T.DirectionalLight(0xfff1de, 2.25);
  world.add(light, new T.HemisphereLight(0xe2f0ff, 0x768697, 1.98));
  const screen = texture(1600, 410);
  screen.generateMipmaps = false;
  screen.minFilter = T.LinearFilter;
  const front = new T.MeshBasicMaterial({ map: screen });
  const display = mesh(
    body,
    new T.PlaneGeometry(1.87, 0.446),
    front,
    0,
    -0.493,
    -0.88,
  );
  display.rotation.x = -0.14;
  const beam = (x, y, z, w, h, d, color = panel) =>
    box(body, color, x, y, z, w, h, d);
  beam(0.12, -0.63, -1.081, 2.76, 0.72, 0.29, black);
  beam(0.12, -0.215, -0.904, 2.56, 0.051, 0.33, 0x1e2830);
  beam(0.12, -0.217, -0.741, 2.56, 0.038, 0.034, seal);
  beam(0.12, -0.184, -0.89, 2.51, 0.008, 0.255, 0x2c333b);
  for (const k of [-1, 1]) {
    const outer = k < 0 ? -0.885 : 1.265;
    const A = [k * 0.63, 0.46, -0.84],
      B = [k * 0.904, -0.22, -1.017];
    rod(body, seal, A, B, 0.052, 10);
    rod(
      body,
      panel,
      [A[0] + 0.02 * k, A[1], A[2] + 0.033],
      [B[0] + 0.02 * k, B[1], B[2] + 0.033],
      0.042,
      12,
    );
    rod(
      body,
      edge,
      [A[0], A[1], A[2] + 0.07],
      [B[0], B[1], B[2] + 0.07],
      0.007,
    );
    for (let j = 0; j < 6; j++)
      sphere(
        body,
        black,
        A[0] + ((B[0] - A[0]) * j) / 6,
        0.46 - (0.68 * j) / 6,
        -0.76 - (0.177 * j) / 6,
        0.008,
      );
    rod(body, black, A, [0, 0.46, -0.84], 0.047);
    rod(body, black, A, [outer, 0.41, -0.12], 0.05);
    rod(body, seal, [outer, 0.43, -0.12], [outer, -0.35, -0.12], 0.048);
    rod(body, edge, [outer, 0.416, -0.1], [outer, -0.327, -0.1], 0.024);
    rod(body, panel, B, [outer, -0.3, -0.12], 0.055);
    rod(body, black, [outer, -0.29, -0.11], [outer, -0.32, 0.78], 0.053);
    rod(body, seal, [outer, 0.42, -0.12], [outer, 0.42, 0.7], 0.05);
    beam(outer, -0.69, -0.11, 0.118, 0.785, 1.78);
    for (const y of [-0.427, -0.454, -0.481])
      beam(outer - k * 0.07, y, -0.34, 0.012, 0.012, 0.43, black);
    // Parked wiper arms, pivot and rubber blade
    rod(
      body,
      seal,
      [k * 0.798, -0.205, -1.05],
      [k * 0.407, -0.151, -1.07],
      0.007,
    );
    rod(
      body,
      black,
      [k * 0.72, -0.18, -1.065],
      [k * 0.407, -0.151, -1.07],
      0.004,
    );
    rod(
      body,
      seal,
      [k * 0.565, -0.144, -1.098],
      [k * 0.198, -0.17, -1.1],
      0.006,
    );
    sphere(body, seal, k * 0.407, -0.151, -1.075, 0.013);
  }
  beam(0.135, 0.536, -0.22, 2.14, 0.167, 1.59, 0x344251);
  beam(0.34, 0.428, -0.45, 0.826, 0.093, 1.05, black);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 5; j++) {
      const x = 0.04 + i * 0.19,
        z = -0.862 + j * 0.185;
      beam(x, 0.377, z, 0.179, 0.02, 0.173, panel);
      for (let l = -1; l < 2; l++)
        for (let n = -1; n < 2; n++) {
          beam(x + l * 0.052, 0.364, z + n * 0.052, 0.035, 0.017, 0.034, black);
          beam(
            x + l * 0.052,
            0.354,
            z + n * 0.052,
            0.023,
            0.006,
            0.006,
            (l + i + n + j) % 4 === 0 ? 0x80e2cf : edge,
          );
        }
    }
  const buttons = [];
  // Autopilot and radio knobs share positions with the dynamic panel labels.
  for (const x of [240, 305, 380, 512, 671, 830, 989, 1125, 1212, 1328]) {
    const X = ((x - 800) * 1.87) / 1600;
    const y = x < 450 || x > 1030 ? -0.351 : -0.369;
    for (let j = 0; j < 3; j++) {
      const knob = cyl(
        body,
        [seal, edge, 0x9ca5a7][j],
        X,
        y,
        -0.887 + j * 0.009,
        0.019 - j * 0.002,
        0.019 - j * 0.002,
        0.011,
        20,
      );
      knob.rotation.x = Math.PI / 2;
    }
    beam(X, y + 0.007, -0.862, 0.002, 0.011, 0.003, seal);
  }
  for (const [x, code] of [
    [438, "KeyH"],
    [748, "KeyH"],
    [1074, "KeyP"],
  ]) {
    const hit = new T.Mesh(
      new T.BoxGeometry(0.07, 0.067, 0.04),
      new T.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    hit.position.set(((x - 800) * 1.87) / 1600, -0.343, -0.882);
    hit.userData.code = code;
    world.add(hit);
    buttons.push(hit);
  }
  // Pedestal, thrust controls, oxygen mask stowage and side stick / Boeing yoke.
  beam(0.465, -0.851, -0.32, 0.47, 0.34, 1.18);
  beam(0.465, -0.67, -0.321, 0.449, 0.036, 1.165, black);
  for (let i = 0; i < 13; i++)
    beam(0.465, -0.639, -0.51 + i * 0.022, 0.38, 0.006, 0.003, edge);
  const throttles = [];
  for (let i = 0; i < 4; i++) {
    const t = group(world, 0.375 + i * 0.062, -0.648, -0.45);
    rod(t, panel, [0, 0, 0], [0, 0.115, 0], 0.011);
    rod(t, seal, [-0.027, 0.115, 0], [0.027, 0.115, 0], 0.022, 18);
    throttles.push(t);
  }
  const yoke = group(world, -0.16, -0.603, -0.533);
  for (const k of [-1, 1]) {
    rod(yoke, seal, [0, 0, 0], [k * 0.129, 0.013, 0], 0.025);
    rod(yoke, black, [k * 0.129, 0.013, 0], [k * 0.145, 0.112, 0.035], 0.022);
    sphere(yoke, 0xbd3e30, k * 0.145, 0.116, 0.035, 0.011);
  }
  box(yoke, black, 0, 0, 0, 0.093, 0.082, 0.078);
  rod(yoke, edge, [0, -0.027, 0], [0, -0.42, -0.09], 0.035);
  const stick = group(world, -0.625, -0.57, -0.405);
  box(stick, panel, 0, -0.112, 0.015, 0.26, 0.19, 0.507);
  rod(stick, black, [0, -0.04, 0], [0, 0.104, -0.027], 0.027, 16);
  sphere(stick, 0xd34029, 0.017, 0.111, -0.021, 0.014);
  bake(body);
  bake(stick);
  bake(yoke);
  const ctx = screen.image.getContext("2d");
  const pointer = new T.Raycaster();
  let prev = -1;
  return {
    hit(x, y) {
      pointer.setFromCamera({ x, y }, cam);
      return pointer.intersectObjects(buttons)[0]?.object.userData.code;
    },
    draw(renderer, camera, f, look, tilt, time, map) {
      cam.aspect = camera.aspect;
      cam.fov = camera.fov;
      cam.updateProjectionMatrix();
      cam.rotation.set(-0.167 + tilt, -look, 0, "YXZ");
      light.position.set(0.67, 0.57, 0.42).applyAxisAngle(V(0, 1, 0), f.h);
      yoke.visible = f.a.brand === "BOEING";
      stick.visible = !yoke.visible;
      yoke.rotation.z = -(f.steering * 0.41 + f.rollRate * 1.1);
      stick.rotation.z = yoke.rotation.z * 0.58;
      throttles.forEach((t, i) => {
        t.visible = i < 2 || f.a.i === 4;
        t.rotation.x = 0.58 - f.throttle * 1.14;
      });
      if (time - prev > 0.049) {
        ctx.clearRect(0, 0, 1600, 410);
        cockpit(ctx, 1600, 890, f);
        if (map) {
          ctx.save();
          ctx.fillStyle = "#060e16";
          ctx.fillRect(560, 134, 290, 264);
          ctx.translate(703, 259);
          ctx.scale(1.205, 1.205);
          ctx.translate(-600, -772);
          map(ctx);
          ctx.restore();
        }
        screen.needsUpdate = true;
        prev = time;
      }
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(world, cam);
      renderer.autoClear = true;
    },
  };
}
