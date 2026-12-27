import { tr } from "./i18n.js";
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
  [
    "隧道观景台",
    "Tunnel View Yosemite",
    [238057, 1409, -10634],
    [245570, 1690, -13125],
    "酋长岩、新娘面纱瀑布和半圆顶",
    38,
  ],
  [
    "优胜美地瀑布",
    "Yosemite Falls California",
    [245260, 1580, -13500],
    [245160, 1650, -15100],
    "上瀑布的岩壁和下游溪谷",
    43,
  ],
  [
    "弗雷斯诺球场",
    "Chukchansi Park Fresno",
    [227920, 199, 98735],
    [228101, 110, 98569],
    "棒球场、看台和市中心街区",
    48,
  ],
  [
    "比克斯比桥",
    "Bixby Creek Bridge Big Sur",
    [41832, 123, 138479],
    [41738, 66, 138600],
    "沿海公路的拱桥、桥台和峡谷",
    49,
  ],
  [
    "莫罗岩",
    "Morro Rock Morro Bay California",
    [133420, 225, 250340],
    [133040, 80, 249850],
    "火山岩、近岸白浪和港口",
    48,
  ],
  [
    "洛杉矶机场",
    "LAX Theme Building",
    [350646, 57, 408077],
    [350562, 62, 408022],
    "主题大楼、中央航站区和塔台",
    52,
  ],
  [
    "洛杉矶市中心",
    "Downtown Los Angeles",
    [363013, 388, 396785],
    [363496, 263, 396192],
    "摩天楼、办公街区与城市路网",
    51,
  ],
  [
    "好莱坞",
    "Hollywood Sign Los Angeles",
    [357752, 580, 387268],
    [357708, 490, 386935],
    "山坡上的白色字标和步道",
    46,
  ],
  [
    "格里菲斯天文台",
    "Griffith Observatory Los Angeles",
    [359930, 525, 389380],
    [359580, 374, 388692],
    "山顶穹顶、观景台与引道",
    38,
  ],
  [
    "科罗纳多大桥",
    "San Diego Coronado Bridge",
    [461180, 216, 548260],
    [460400, 53, 547290],
    "跨海高架、港区与市中心",
    54,
  ],
  [
    "圣迭戈湾",
    "San Diego Convention Center",
    [458700, 335, 546230],
    [459760, 80, 544430],
    "滨水会展中心与市中心高楼",
    47,
  ],
];
export function createVisits(camera, sun, renderer, enter, leave, inspect) {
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
  let model = null,
    sites = viewsites;
  function switchMode(showModel, chosen, shot = 0) {
    model?.restore();
    model = showModel ? inspect(chosen) : null;
    sites = model?.choices ?? viewsites;
    $("siteMode").textContent = model ? tr("看地标 O") : tr("看飞机 Z");
    $("siteRef").hidden = !!model;
    $("airframes").hidden = !model?.parked;
    $("airframes")
      .querySelectorAll("button")
      .forEach((b, i) =>
        b.setAttribute("aria-pressed", String(i === model?.number)),
      );
    $("siteChoices").innerHTML = sites
      .map(
        ([name], i) =>
          '<button data-site="' + i + '">' + tr(name) + "</button>",
      )
      .join("");
    select(shot);
  }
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
    index = (i + sites.length) % sites.length;
    const [label, query, eye, target, note] = sites[index];
    $("siteLabel").textContent = model
      ? model.name + " · " + tr(label)
      : tr(label);
    $("siteNote").textContent = tr(note);
    if (query)
      $("siteRef").href =
        "https://www.google.com/maps/search/" + encodeURIComponent(query);
    $("siteIndex").textContent =
      String(index + 1).padStart(2, "0") +
      " / " +
      String(sites.length).padStart(2, "0");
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
      Math.max(
        height(x, z) + (model ? 0.42 : 2),
        center.y + arm * Math.sin(elev),
      ),
      z,
    );
    camera.lookAt(center);
    const lens = sites[index][5] || 58;
    camera.fov = clamp((lens * 1.5) / camera.aspect, lens * 0.8, 83);
    camera.updateProjectionMatrix();
  }
  function exit() {
    if (index < 0) return;
    model?.restore();
    model = null;
    sites = viewsites;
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
    if (model?.parked && /^Digit[1-5]$/.test(code))
      switchMode(true, +code.slice(-1) - 1, index);
    if (code === "KeyO" || code === "KeyZ") {
      if ((code === "KeyZ") === !!model) exit();
      else switchMode(!model);
    }
    if (code === "Escape" || code === "KeyM") exit();
    return true;
  }
  host.onclick = (e) => {
    if (e.target.dataset.site) select(+e.target.dataset.site);
    if (e.target.id === "siteMode") switchMode(!model);
    if (e.target.dataset.airframe)
      switchMode(true, +e.target.dataset.airframe, index);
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
      elev = clamp(elev + e.movementY * 0.004, model ? -1.36 : -0.17, 1.46);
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
    select(i) {
      switchMode(false, null, i);
    },
    aircraft() {
      switchMode(true);
    },
    relabel() {
      if (index < 0) return;
      $("siteMode").textContent = model ? tr("看地标 O") : tr("看飞机 Z");
      $("siteChoices")
        .querySelectorAll("button")
        .forEach((b, i) => (b.textContent = tr(sites[i][0])));
      $("siteLabel").textContent =
        (model ? model.name + " · " : "") + tr(sites[index][0]);
      $("siteNote").textContent = tr(sites[index][4]);
    },
    key,
    pose,
    get active() {
      return index >= 0;
    },
  };
}
