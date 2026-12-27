import { clamp } from "./flight.js";
import { V } from "./mesh.js";
import { height } from "./world.js";

// Dimensions come from OSM or airport data. The links reopen the public
// galleries used for visual checks; neither photographs nor Google tiles ship.
export const viewsites = [
  [
    "渡轮大厦",
    "San Francisco Ferry Building",
    [-1763, 32, -19394],
    [-1627, 27, -19484],
    "沿街拱廊、四面钟盘和塔顶的退台",
  ],
  [
    "彩绘女士",
    "Painted Ladies San Francisco",
    [-5140, 78, -17326],
    [-5101, 69, -17341],
    "沿坡排列的七栋木屋、山墙和凸窗",
  ],
  [
    "艺术宫",
    "Palace of Fine Arts San Francisco",
    [-6380, 16, -20350],
    [-6477, 23, -20304],
    "穹顶、成对立柱和两翼长廊",
  ],
  [
    "国际航站楼",
    "San Francisco International Airport International Terminal",
    [-1453, 28, 589],
    [-1312, 23, 504],
    "玻璃幕墙、采光屋面和高架车道",
  ],
  [
    "翡翠湾",
    "Emerald Bay State Park Lake Tahoe",
    [200909, 1974, -148015],
    [200713, 1927, -148092],
    "山林、小岛和石墙遗迹",
  ],
];
export function createVisits(camera, sun, renderer, enter, leave) {
  const $ = (id) => document.getElementById(id);
  const host = $("visits"),
    canvas = $("game");
  let index = -1,
    drag = false,
    center = V(),
    d = 0,
    theta = 0,
    elev = 0,
    magnification = 1,
    saved;
  function select(i) {
    if (index === -1) {
      saved = {
        lamp: sun.position.clone(),
        aim: sun.target.position.clone(),
        fov: camera.fov,
        up: camera.up.clone(),
        pos: camera.position.clone(),
        q: camera.quaternion.clone(),
        layer: $("layer").hidden,
        hud: $("hud").hidden,
      };
      enter();
      $("layer").hidden = $("hud").hidden = true;
      host.hidden = false;
    }
    index = (i + viewsites.length) % viewsites.length;
    const [label, query, eye, target, note] = viewsites[index];
    $("siteLabel").textContent = label;
    $("siteNote").textContent = note;
    $("siteRef").href =
      "https://www.google.com/maps/search/" + encodeURIComponent(query);
    $("siteIndex").textContent = "0" + (index + 1) + " / 05";
    center.set(...target);
    const v = V(...eye).sub(center);
    d = v.length();
    theta = Math.atan2(v.x, v.z);
    elev = Math.asin(v.y / d);
    magnification = 1;
    camera.up.set(0, 1, 0);
    drag = false;
    sun.target.position.copy(center);
    sun.position.copy(center).add(V(285, 280, 210));
    renderer.shadowMap.needsUpdate = true;
    host
      .querySelectorAll("[data-site]")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(+b.dataset.site === index)),
      );
  }
  function pose() {
    const arm = d * magnification;
    const x = center.x + Math.sin(theta) * arm * Math.cos(elev),
      z = center.z + Math.cos(theta) * arm * Math.cos(elev);
    camera.position.set(
      x,
      Math.max(height(x, z) + 2, center.y + arm * Math.sin(elev)),
      z,
    );
    camera.lookAt(center);
    camera.fov = clamp((58 * 1.5) / camera.aspect, 47, 83);
    camera.updateProjectionMatrix();
  }
  function exit() {
    if (index < 0) return;
    host.hidden = true;
    index = -1;
    drag = false;
    sun.position.copy(saved.lamp);
    sun.target.position.copy(saved.aim);
    camera.position.copy(saved.pos);
    camera.quaternion.copy(saved.q);
    camera.up.copy(saved.up);
    camera.fov = saved.fov;
    camera.updateProjectionMatrix();
    $("layer").hidden = saved.layer;
    $("hud").hidden = saved.hud;
    leave();
  }
  function key(code) {
    if (index < 0) return false;
    if (code === "KeyU") host.hidden = !host.hidden;
    if (code === "ArrowLeft") select(index - 1);
    if (code === "ArrowRight") select(index + 1);
    if (code === "KeyR") select(index);
    if (code === "KeyO" || code === "Escape" || code === "KeyM") exit();
    return true;
  }
  $("siteChoices").innerHTML = viewsites
    .map(([name], i) => '<button data-site="' + i + '">' + name + "</button>")
    .join("");
  host.onclick = (e) => {
    if (e.target.dataset.site) select(+e.target.dataset.site);
    if (e.target.id === "exitVisit") exit();
    if (e.target.id === "resetVisit") select(index);
  };
  canvas.addEventListener("pointerdown", (e) => {
    if (index >= 0) {
      drag = true;
      canvas.setPointerCapture(e.pointerId);
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    if (drag && index >= 0) {
      theta -= e.movementX * 0.004;
      elev = clamp(elev + e.movementY * 0.004, -0.17, 1.46);
    }
  });
  for (const ev of ["pointerup", "pointercancel"])
    canvas.addEventListener(ev, () => (drag = false));
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (index >= 0) {
        e.preventDefault();
        magnification = clamp(
          magnification * Math.exp(0.00145 * e.deltaY),
          0.47,
          4,
        );
      }
    },
    { passive: false },
  );
  return {
    select,
    key,
    pose,
    get active() {
      return index >= 0;
    },
  };
}
