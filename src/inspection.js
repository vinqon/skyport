import { fleet } from "./flight.js";
import { V } from "./mesh.js";

// The camera hangs off the same transform as the visible aircraft. Preserve
// pitch, bank and gear configuration even if inspection begins in the cockpit.
export function exterior(planes, flight, player, chosen) {
  const a =
    flight?.a ??
    fleet[chosen] ??
    fleet.reduce((best, b) => {
      const range = (c) => Math.hypot(player.x - c.x, player.z - c.z);
      return range(b) < range(best) ? b : best;
    });
  const mesh = planes[a.i].g,
    visible = mesh.visible;
  mesh.visible = true;
  const { dia: D, deck: H, len: L, engine: R, span: B } = a;
  const freeSide = flight ? 1 : -1;
  const wheel = L * 0.5 - [5.06, 5.07, 6.67, 6.64, 7.2][a.i];
  const world = ([x, y, z]) =>
    V(-x, y, -z).applyQuaternion(mesh.quaternion).add(mesh.position).toArray();
  const list = [
    [
      "机头",
      [freeSide * D * 1.74, 1.71, L * 0.5 + 5.66],
      [0.13, H + 0.23, L * 0.5 - 2.58],
      42,
      "雷达罩、测量探头和风挡",
    ],
    [
      "风挡",
      [freeSide * D * 1.68, H - 0.19, L * 0.57],
      [0, H + 1, L * 0.415],
      40,
      "雨刷、窗框和玻璃反光",
    ],
    [
      "发动机",
      [B * 0.168, 1.56, L * 0.117 + R * 5.6],
      [B * 0.182, R + 0.57, L * 0.11],
      42,
      "进气唇口、风扇和轮毂",
    ],
    [
      "短舱",
      [B * 0.33, 1.768, L * 0.118 + R * 3.77],
      [B * 0.171, R + 0.65, L * 0.108],
      43,
      "检修口、接缝和发动机外壳",
    ],
    [
      "前起落架",
      [freeSide * 3.014, 0.715, wheel + 2.655],
      [0, 1.091, wheel],
      47,
      "前轮、支柱和管线",
    ],
    [
      "舱门",
      [-D * 0.5 - 2.717, H + 0.38, a.door + 0.18],
      [0, H + 0.61, a.door - 0.556],
      39,
      "门框、舱门操作标记和窗带",
    ],
    [
      "机翼",
      [B * 0.48, H + 4.15, -L * 0.29],
      [B * 0.19, H - 0.16, L * 0.036],
      48,
      "襟翼、扰流板和机翼表面",
    ],
    [
      "全机",
      [B * 0.88, H * 1.69, L * 1.12],
      [B * 0.053, H + 1, 0],
      42,
      "机身比例和涂装",
    ],
  ];
  if (flight?.gearPos < 0.25) list.splice(4, 1);
  return {
    choices: list.map(([name, eye, target, lens, note]) => [
      name,
      null,
      world(eye),
      world(target),
      note,
      lens,
    ]),
    name: a.name,
    parked: !flight,
    number: a.i,
    restore() {
      mesh.visible = visible;
    },
  };
}
