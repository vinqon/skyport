import { tr } from "./i18n.js";
// These are sightseeing paths designed for the game, not published procedures.
// Route points are in km relative to the SFO origin. Terminal segments are
// generated in runway axes to keep each simulated glide path lined up.
const paths = {
  KSNA: {
    via: [
      [-10, -7],
      [-16, -6],
      [-18, 27],
      [12, 82],
      [39, 138],
      [128, 248],
      [154, 320],
      [190, 356],
      [275, 380],
      [343, 395],
      [382, 402],
    ],
    side: 0,
    h: 7100,
  },
  KSAN: {
    via: [
      [-10, -7],
      [-16, -6],
      [-18, 27],
      [15, 87],
      [47, 145],
      [128, 248],
      [151, 322],
      [189, 358],
      [255, 372],
      [315, 400],
      [380, 446],
      [433, 481],
      [462, 502],
      [486, 524],
    ],
    side: 0,
    h: 7900,
  },
  KSBA: {
    via: [
      [-10, -7],
      [-16, -6],
      [-18, 27],
      [1, 77],
      [31, 123],
      [54, 159],
      [108, 229],
      [134, 270],
      [145, 324],
      [160, 351],
      [185, 356],
    ],
    side: 0,
    h: 4200,
  },
  KLAX: {
    via: [
      [-10, -7],
      [-16, -6],
      [-18, 27],
      [15, 87],
      [47, 145],
      [128, 248],
      [151, 322],
      [189, 358],
      [255, 372],
      [315, 387],
      [356, 392],
    ],
    side: 1,
    h: 6800,
  },
  KLGB: {
    via: [
      [-10, -7],
      [-16, -6],
      [-18, 27],
      [12, 82],
      [39, 138],
      [119, 237],
      [153, 323],
      [188, 357],
      [249, 373],
      [295, 397],
      [339, 433],
      [369, 450],
    ],
    side: 0,
    h: 6900,
  },
  KSBP: {
    via: [
      [-10, -7],
      [-16, -6],
      [-18, 27],
      [1, 77],
      [31, 123],
      [39, 139],
      [53, 159],
      [82, 200],
      [110, 228],
      [126, 247],
    ],
    side: 0,
    h: 2730,
  },
  KSMX: {
    via: [
      [-10, -7],
      [-16, -6],
      [-18, 27],
      [1, 77],
      [31, 123],
      [39, 139],
      [53, 159],
      [82, 200],
      [110, 228],
      [129, 250],
      [136, 272],
    ],
    side: 0,
    h: 2910,
  },
  KMER: {
    via: [
      [-9, -20],
      [-4, -28],
      [18, -23],
      [76, -8],
      [115, -5],
      [138, 0],
    ],
    h: 2580,
    side: 0,
  },
  // Valley overflight before returning to the plains for an unobstructed final.
  KFAT: {
    via: [
      [-9, -20],
      [-4, -28],
      [21, -26],
      [107, -10],
      [170, -8],
      [230, -12],
      [245, -14],
      [255, -4],
      [248, 13],
      [211, 44],
      [202, 66],
    ],
    h: 4310,
    side: 0,
  },
  KMHR: {
    via: [
      [-9, -20],
      [-3, -36],
      [31, -64],
      [66, -84],
    ],
    side: 0,
    h: 2350,
  },
  KTVL: {
    via: [
      [-9, -20],
      [-4, -32],
      [25, -52],
      [77, -102],
      [155, -152],
      [195, -166],
    ],
    side: 0,
    h: 4300,
  },
  KTRK: {
    via: [
      [-9, -20],
      [-4, -32],
      [25, -52],
      [76, -104],
      [134, -166],
      [161, -194],
    ],
    side: 0,
    h: 4200,
  },
  KRNO: {
    via: [
      [-9, -20],
      [-4, -32],
      [25, -52],
      [76, -104],
      [149, -159],
      [193, -164],
      [226, -173],
    ],
    side: 0,
    h: 4580,
  },

  KOAK: {
    via: [
      [-8, -17],
      [-9, -26],
      [1, -27],
      [6, -10],
      [7, 9],
    ],
    side: -1,
    h: 978,
  },
  KSJC: {
    via: [
      [-9, -20],
      [-7, -26],
      [2, -24],
      [8, -7],
      [17, 18],
      [30, 42],
    ],
    side: -1,
    h: 1310,
  },
  KSMF: {
    via: [
      [-9, -21],
      [-4, -35],
      [19, -48],
      [36, -59],
      [66, -82],
    ],
    side: 0,
    h: 2360,
  },
  KMRY: {
    via: [
      [-10, -7],
      [-16, -6],
      [-19, 5],
      [-13, 26],
      [-8, 55],
      [6, 91],
    ],
    side: 0,
    h: 1940,
  },
  KSTS: {
    via: [
      [-9, -21],
      [-17, -40],
      [-26, -60],
    ],
    side: 0,
    h: 1570,
  },
  KSCK: {
    via: [
      [-9, -21],
      [-5, -28],
      [14, -27],
      [47, -24],
      [80, -17],
      [97, -4],
    ],
    side: -1,
    h: 2260,
  },
  KMOD: {
    via: [
      [-9, -21],
      [-4, -27],
      [14, -22],
      [52, -19],
      [86, -22],
      [99, -20],
    ],
    side: 0,
    h: 2340,
  },
  KAPC: {
    via: [
      [-9, -22],
      [-5, -34],
    ],
    side: 0,
    h: 1130,
  },
  KNUQ: {
    via: [
      [-9, -20],
      [-6, -28],
      [5, -26],
      [10, -4],
      [15, 19],
      [17, 37],
    ],
    side: -1,
    h: 1400,
  },
};
export const fieldNames = {
  KSNA: "橙县",
  KSAN: "圣迭戈",
  KSBA: "圣巴巴拉",
  KLAX: "洛杉矶",
  KLGB: "长滩",
  KSBP: "圣路易斯奥比斯波",
  KSMX: "圣玛丽亚",
  KMER: "卡斯尔",
  KFAT: "弗雷斯诺",
  KMHR: "马瑟",
  KTVL: "南太浩湖",
  KTRK: "特拉基",
  KRNO: "里诺",
  KSFO: "旧金山",
  KOAK: "奥克兰",
  KSJC: "圣何塞",
  KSMF: "萨克拉门托",
  KMRY: "蒙特雷",
  KSTS: "圣罗莎",
  KSCK: "斯托克顿",
  KMOD: "莫德斯托",
  KAPC: "纳帕",
  KNUQ: "莫菲特",
};
const cache = new WeakMap();
export function trip(r) {
  if (cache.has(r)) return cache.get(r);
  const spec = paths[r.code];
  let path, alt;
  if (!spec) {
    path = [
      [-8950, -21250],
      [-9050, -27400],
      [2500, -25400],
      [9500, -12200],
      r.at(-16500, 12200),
      r.at(-16500, 0),
      r.at(-4500, 0),
    ];
    alt = 945;
  } else {
    path = spec.via.map(([x, z]) => [x * 1000, z * 1000]);
    if (spec.side) path.push(r.at(-18000, 13000 * spec.side));
    path.push(r.at(-17200), r.at(-4500));
    alt = spec.h;
  }
  const remain = path.map(() => 0);
  for (let j = path.length - 1; j >= 0; j--) {
    const next = path[j + 1] || [r.x, r.z];
    remain[j] =
      (remain[j + 1] || 0) +
      Math.hypot(next[0] - path[j][0], next[1] - path[j][1]);
  }
  const out = {
    path,
    alt,
    remain,
    km: Math.round(
      (remain[0] + Math.hypot(path[0][0] - 1574, path[0][1] - 717)) / 1000,
    ),
  };
  cache.set(r, out);
  return out;
}
export function legTitle(f) {
  if (f.ground) return tr("起飞滑跑");
  if (f.leg === undefined) return tr("离场爬升");
  if (f.r.code === "KSFO")
    return [
      tr("飞往金门大桥"),
      tr("飞越金门海峡"),
      tr("旧金山市区北侧"),
      tr("沿东湾南下"),
      tr("飞往进近点"),
      tr("准备转向"),
      tr("对准 28R 跑道"),
    ][f.leg];
  const { path, remain } = trip(f.r),
    [x, z] = path[f.leg];
  const left = remain[f.leg] + Math.hypot(x - f.x, z - f.z);
  if (f.leg === path.length - 1) return tr("截获 ") + f.r.id + tr(" 下滑线");
  return (
    (f.alt < f.y - 42
      ? tr("下降")
      : tr("航段 ") + (f.leg + 1) + " / " + path.length) +
    tr("　余程 ") +
    (left / 1000).toFixed(1) +
    " km"
  );
}
