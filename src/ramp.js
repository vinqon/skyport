import * as T from "three";
import { fleet } from "./flight.js";
import { group, box, cyl, rod, mesh, bake, texture } from "./mesh.js";

const tyre = 0x232631,
  iron = 0x475463,
  silver = 0xa7b3b9,
  ivory = 0xe6e6dc,
  yellow = 0xffb91e,
  navy = 0x213048,
  orange = 0xff5c13;
const ball = new T.SphereGeometry(1, 10, 8);
function oval(g, c, x, y, z, w, h, d) {
  const m = mesh(g, ball, c, x, y, z);
  m.scale.set(w, h, d);
  return m;
}
function crew(g, x, y, z, angle, vest, skin, seated = false) {
  const p = group(g, x, y, z);
  p.rotation.y = angle;
  if (!seated)
    for (const k of [-1, 1]) {
      const a = k * 0.115,
        b = k * 0.155,
        s = k * 0.095;
      rod(p, navy, [a, 0.91, 0], [a, 0.49, s - 0.055], 0.095);
      rod(p, navy, [a, 0.5, s - 0.055], [b, 0.098, s], 0.081);
      rod(p, silver, [b, 0.2, s], [b, 0.24, s - 0.006], 0.085);
      oval(p, tyre, b, 0.084, s - 0.043, 0.096, 0.091, 0.165);
      box(p, tyre, b, 0.026, s - 0.045, 0.177, 0.046, 0.275);
    }
  else
    for (const k of [-1, 1]) {
      rod(p, navy, [0.112 * k, 0.947, 0], [0.121 * k, 0.953, -0.348], 0.09);
      rod(
        p,
        navy,
        [0.121 * k, 0.953, -0.348],
        [0.121 * k, 0.641, -0.488],
        0.078,
      );
    }
  oval(p, navy, 0, 0.889, 0, 0.204, 0.147, 0.136);
  cyl(p, tyre, 0, 0.917, 0, 0.222, 0.219, 0.046, 14).scale.z = 0.703;
  box(p, iron, 0, 0.917, -0.159, 0.071, 0.037, 0.009);
  rod(p, navy, [-0.035, 1.512, -0.142], [0.033, 1.512, -0.142], 0.005);
  box(p, navy, 0, 1.209, -0.17, 0.012, 0.375, 0.008);

  for (const [h, r, b, c, l] of [
    [1.15, 0.243, 0.205, vest, 0.51],
    [1.025, 0.222, 0.22, silver, 0.054],
    [1.115, 0.229, 0.226, silver, 0.046],
    [1.38, 0.16, 0.245, vest, 0.095],
  ])
    cyl(p, c, 0, h, 0, r, b, l, 12).scale.z = 0.692;
  for (const k of [-1, 1]) {
    for (const d of [-1, 1])
      box(
        p,
        silver,
        k * 0.102,
        1.254,
        d * 0.149,
        0.04,
        0.252,
        0.015,
      ).rotation.x = d * 0.053;
    oval(p, navy, k * 0.234, 1.327, 0, 0.092, 0.098, 0.101);
    const elbow = [k * 0.303, 1.103, -0.045],
      wrist = seated
        ? [k * 0.14, 1.216, -0.299]
        : k === 1
          ? [0.219, 1.432, -0.19]
          : [-0.242, 0.906, -0.132];
    rod(p, navy, [k * 0.235, 1.346, 0], elbow, 0.072);
    oval(p, navy, ...elbow, 0.071, 0.066, 0.069);
    rod(p, navy, elbow, wrist, 0.058);
    oval(p, tyre, ...wrist, 0.055, 0.076, 0.055);
  }
  cyl(p, skin, 0, 1.464, 0, 0.075, 0.071, 0.132, 8);
  oval(p, skin, 0, 1.592, -0.025, 0.116, 0.155, 0.133);
  oval(p, skin, 0, 1.558, -0.146, 0.023, 0.034, 0.034);
  oval(p, navy, 0, 1.69, -0.003, 0.131, 0.101, 0.138);
  oval(p, navy, 0, 1.67, -0.124, 0.119, 0.018, 0.119);
  oval(p, tyre, 0, 1.611, -0.101, 0.122, 0.037, 0.063);
  for (const k of [-1, 1]) {
    oval(p, tyre, k * 0.12, 1.583, 0, 0.045, 0.078, 0.066);
    oval(p, yellow, k * 0.146, 1.583, 0, 0.032, 0.066, 0.053);
    rod(p, iron, [k * 0.132, 1.61, 0], [k * 0.098, 1.772, 0], 0.012);
  }
  rod(p, tyre, [0.14, 1.58, 0], [0.062, 1.493, -0.174], 0.009);
  box(p, tyre, 0.105, 1.297, -0.167, 0.076, 0.106, 0.041);
  return p;
}
function wheels(g, z, r, w) {
  for (const k of [-1, 1]) {
    const x = k * w;
    for (const [offset, size, len, c] of [
      [0, 1, 0.176, tyre],
      [0.089, 0.637, 0.022, silver],
      [0.104, 0.456, 0.019, iron],
      [0.117, 0.272, 0.02, ivory],
    ])
      cyl(g, c, x + k * offset, r, z, r * size, r * size, len, 14).rotation.z =
        Math.PI / 2;
  }
}
function tug(g, color) {
  for (let i = -2; i <= 2; i++)
    box(g, iron, 0, 0.748 + 0.04 * i, 1.389, 0.55, 0.019, 0.023);
  for (const k of [-1, 1]) {
    box(g, tyre, k * 0.52, 0.75, 1.389, 0.269, 0.14, 0.017);
    box(g, orange, k * 0.599, 0.75, 1.401, 0.057, 0.093, 0.021);
    box(g, silver, k * 0.703, 0.853, 0.938, 0.103, 0.106, 0.082);
    rod(g, iron, [k * 0.602, 1.331, -0.515], [k * 0.747, 1.335, -0.503], 0.017);
  }
  for (const z of [-0.826, 0.846]) wheels(g, z, 0.305, 0.644);
  box(g, iron, 0, 0.446, 0, 1.142, 0.404, 2.68);
  box(g, ivory, 0, 0.728, 0.83, 1.456, 0.39, 1.108);
  box(g, color, 0, 0.943, 0.864, 1.43, 0.114, 1.021);
  box(g, ivory, 0, 0.756, -0.984, 1.436, 0.423, 0.815);
  box(g, tyre, 0, 0.591, 0.02, 1.147, 0.1, 0.802);
  box(g, tyre, 0, 0.903, 0.244, 1.022, 0.621, 0.105);
  box(g, navy, 0, 1.003, -0.789, 1.382, 0.106, 0.426);
  crew(g, -0.228, -0.25, 0.09, 0, 0xe0ec29, 0x9f6345, true);
  rod(g, tyre, [-0.228, 0.721, -0.56], [-0.228, 0.94, -0.278], 0.037);
  cyl(g, tyre, -0.228, 0.953, -0.251, 0.179, 0.179, 0.041, 12).rotation.x =
    0.67;
  for (const k of [-1, 1]) {
    box(g, color, k * 0.716, 0.804, 0.829, 0.043, 0.123, 1.079);
    box(g, iron, k * 0.61, 0.314, -0.123, 0.263, 0.079, 0.738);
    for (const j of [-0.598, 0.356])
      rod(g, iron, [k * 0.626, 0.898, j], [k * 0.626, 1.69, j + 0.076], 0.034);
    box(g, tyre, k * 0.751, 1.329, -0.508, 0.112, 0.204, 0.061);
    box(g, tyre, k * 0.519, 0.786, -1.404, 0.268, 0.173, 0.043);
    box(g, 0xfff6d2, k * 0.51, 0.794, -1.432, 0.179, 0.099, 0.022);
    box(g, 0xd52424, k * 0.482, 0.75, 1.405, 0.137, 0.083, 0.027);
  }
  for (let j = 0; j < 5; j++)
    box(g, iron, 0, 0.659 + j * 0.051, -1.402, 0.615, 0.032, 0.04);
  box(g, ivory, 0, 1.74, -0.043, 1.459, 0.113, 1.229);
  box(g, tyre, 0, 1.804, 0, 0.22, 0.057, 0.23);
  cyl(g, orange, 0, 1.906, 0, 0.072, 0.093, 0.16, 10);
  for (const k of [-1, 1]) {
    box(g, iron, 0, 0.438, k * 1.392, 1.413, 0.17, 0.102);
    box(g, tyre, 0, 0.366, k * 1.461, 0.156, 0.077, 0.186);
    for (let i = -4; i <= 4; i++)
      box(
        g,
        yellow,
        i * 0.144,
        0.444,
        k * 1.448,
        0.078,
        0.152,
        0.015,
      ).rotation.z = 0.49;
  }
}
function cart(g, id) {
  for (const z of [-0.785, 0.785]) wheels(g, z, 0.201, 0.66);
  box(g, iron, 0, 0.44, 0, 1.57, 0.19, 2.224);
  box(g, silver, 0, 0.559, 0, 1.589, 0.068, 2.253);

  for (const k of [-1, 1]) {
    for (const z of [-1.091, 0, 1.091])
      box(g, ivory, k * 0.757, 1.151, z, 0.056, 1.199, 0.056);
    box(g, ivory, 0, 1.141, k * 1.094, 1.49, 1.126, 0.055);
    box(g, yellow, k * 0.797, 0.495, 0, 0.027, 0.054, 2.215);
    if (id % 2)
      for (let i = 0; i < 10; i++)
        box(
          g,
          i % 2 ? 0x395672 : 0x344f6c,
          k * 0.758,
          1.146,
          0.071 + i * 0.102,
          0.053,
          1.069,
          0.104,
        );
    for (let i = 0; i < 3; i++)
      rod(
        g,
        iron,
        [k * 0.783, 0.695 + i * 0.197, -1.061],
        [k * 0.783, 0.695 + i * 0.197, 1.061],
        0.017,
      );
  }
  box(g, ivory, 0, 1.764, 0, 1.654, 0.097, 2.334);
  for (let i = 0; i < 8; i++) {
    const h = 0.423 + ((i * 7 + id) % 4) * 0.075,
      z = ((i % 4) - 1.5) * 0.511,
      x = i < 4 ? -0.33 : 0.33;
    box(
      g,
      [0x963226, navy, tyre, 0x23675d, 0x705354][(i + id) % 5],
      x,
      0.593 + h / 2,
      z,
      0.558,
      h,
      0.47,
    );
    box(g, tyre, x, 0.61 + h, z, 0.036, 0.041, 0.19);
    box(g, silver, x, 0.621, z, 0.55, 0.068, 0.474);
  }
}
function belt(g, h) {
  for (const z of [-1.37, 1.37]) wheels(g, z, 0.272, 0.673);
  box(g, iron, 0, 0.427, 0, 1.36, 0.287, 3.877);
  box(g, ivory, 0, 0.652, 0, 1.459, 0.25, 2.992);
  for (const k of [-1, 1]) {
    rod(
      g,
      yellow,
      [k * 0.487, 0.601, 1.431],
      [k * 0.487, h * 0.83, -1.315],
      0.066,
    );
    rod(g, iron, [k * 0.487, 0.601, -1.431], [k * 0.487, 0.854, 1.315], 0.066);
  }
  const bed = group(g, 0, (h + 0.79) / 2, 0);
  bed.rotation.x = Math.atan2(h - 0.79, 6);
  const l = Math.hypot(6, h - 0.79);
  box(bed, tyre, 0, 0, 0, 1, 0.157, l);
  for (const k of [-1, 1]) {
    box(bed, ivory, k * 0.54, 0, 0, 0.095, 0.226, l);
    for (let i = -2; i <= 1; i++)
      box(bed, yellow, k * 0.54, 0.357, i * 1.18, 0.042, 0.742, 0.042);
    box(bed, yellow, k * 0.54, 0.73, -0.59, 0.045, 0.046, 3.587);
  }
  for (let i = 0; i < 3; i++)
    box(
      bed,
      [0x812a23, navy, 0x254657][i],
      0,
      0.239,
      i * 1.461 - 1.142,
      0.563,
      0.312,
      0.772,
    );
}
// Units are metres. The two white lines bracket the service road behind the tails.
const west = -743,
  east = -347,
  span = east - west,
  radius = 2.24,
  arc = Math.PI * radius;
// Accelerate gently out of each loop. Trailers use their own tangents and pivoting drawbars.
const pace = 4.08,
  slow = 1.56,
  change = 3,
  rise = (change * (pace + slow)) / 2,
  cruise = (span - 2 * rise) / pace,
  straight = cruise + 2 * change,
  cycle = straight + arc / slow;
function distance(t) {
  const u = t % cycle,
    local = Math.min(u, straight - u);
  const d = local * slow + ((pace - slow) * local * local) / (change * 2);
  const path =
    u > straight
      ? span + (u - straight) * slow
      : u < change
        ? d
        : u > change + cruise
          ? span - d
          : rise + (u - change) * pace;
  return path + (t % (cycle * 2) >= cycle ? span + arc : 0);
}
function road(s) {
  s = (s + 2 * (span + arc)) % (2 * (span + arc));
  if (s < span) return [west + s, -872 + radius, -Math.PI / 2];
  if ((s -= span) < arc) {
    const a = s / radius;
    return [
      east + radius * Math.sin(a),
      -872 + radius * Math.cos(a),
      a - Math.PI / 2,
    ];
  }
  if ((s -= arc) < span) return [east - s, -872 - radius, Math.PI / 2];
  const a = (s - span) / radius;
  return [
    west - radius * Math.sin(a),
    -872 - radius * Math.cos(a),
    a + Math.PI / 2,
  ];
}
export function ramp(scene) {
  const root = group(scene, 0, 3.074, 0),
    staticSets = [],
    convoys = [],
    lamps = [];
  const shade = texture(64, 64, (c) => {
    const grad = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "#000a");
    grad.addColorStop(0.58, "#0006");
    grad.addColorStop(1, "#0000");
    c.fillStyle = grad;
    c.fillRect(0, 0, 64, 64);
  });
  const shadow = new T.MeshBasicMaterial({
    map: shade,
    transparent: true,
    depthWrite: false,
  });
  const glow = texture(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.14, "#ffd47d");
    g.addColorStop(0.32, "#ffa70588");
    g.addColorStop(1, "#ff8c0000");
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  });
  function contact(parent, w, h, x = 0, z = 0) {
    const m = mesh(parent, new T.PlaneGeometry(w, h), shadow, x, 0.023, z);
    m.rotation.x = -Math.PI / 2;
    m.castShadow = m.receiveShadow = false;
  }
  function beacon(parent, i) {
    const m = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        depthWrite: false,
        transparent: true,
        blending: T.AdditiveBlending,
      }),
    );
    m.position.set(0, 1.99, 0);
    parent.add(m);
    lamps.push([m, i]);
  }
  for (const a of fleet) {
    const g = group(root, a.x, 0, a.z);
    staticSets.push(g);
    const near = a.i < 2,
      w = a.span * 0.36,
      z = near ? 10.3 : a.door - 4;
    const t = group(g, w, 0, z);
    t.rotation.y = 1.02 + 0.22 * a.i;
    tug(t, a.i % 2 ? 0x16839c : yellow);
    contact(t, 2.47, 4.4);
    beacon(t, a.i);
    const p = crew(
      g,
      a.dia * 0.5 + 2.78,
      0,
      a.door + 3.04,
      -2.45,
      a.i % 2 ? 0xdcec32 : orange,
      [0xa56a46, 0xca9569, 0x805238, 0xbe875d, 0xb77a59][a.i],
    );
    contact(p, 0.89, 0.64);
    const dock = group(g, -a.dia * 0.5 - 3.15, 0, a.len * 0.297);
    dock.rotation.y = -Math.PI / 2;
    belt(dock, a.deck - 1.36);
    contact(dock, 2.52, 6);
    const bag = group(g, -a.dia * 0.5 - 7.98, 0, a.len * 0.297 + 0.47);
    cart(bag, a.i);
    contact(bag, 2.47, 3.67);
    crew(
      g,
      -a.dia * 0.5 - 6.321,
      0,
      a.len * 0.297 + 1.177,
      0.25,
      0xd8ec2b,
      0x855032,
    );
    bake(g);
  }
  for (let i = 0; i < 7; i++) {
    const train = [];
    for (let j = 0; j < 2 + (i % 3); j++) {
      const g = group(root);
      if (!j) {
        tug(g, i % 2 ? yellow : 0x299eab);
        beacon(g, i + 0.4);
      } else cart(g, i + j);
      bake(g, false);
      contact(g, 2.69, j ? 3.68 : 4.33);
      const link = j ? box(root, iron, 0, 0.365, 0, 0.089, 0.08, 1) : null;
      if (link) link.castShadow = false;
      train.push({ g, link });
    }
    convoys.push(train);
  }
  return (time, camera, flight, darkness = 0) => {
    const { x, y, z } = camera.position;
    root.visible = Math.hypot(x + 545, z + 833, y - 3) < 1300;
    if (!root.visible) return;
    for (const a of fleet) staticSets[a.i].visible = flight?.a?.i !== a.i;
    for (let i = 0; i < convoys.length; i++) {
      let s = distance(time + (i * 2 * cycle) / convoys.length + 83);
      let hx, hz;
      for (const [j, { g, link }] of convoys[i].entries()) {
        if (j) s -= j === 1 ? 3.84 : 3.335;
        const [X, Z, h] = road(s);
        g.position.set(X, 0, Z);
        g.rotation.y = h;
        const dx = Math.sin(h),
          dz = Math.cos(h);
        if (link) {
          const x = X - dx * 1.09,
            z = Z - dz * 1.09;
          link.position.set((x + hx) / 2, 0.364, (z + hz) / 2);
          link.rotation.y = Math.atan2(x - hx, z - hz);
          link.scale.z = Math.hypot(x - hx, z - hz) + 0.102;
        }
        hx = X + dx * (j ? 1.1 : 1.492);
        hz = Z + dz * (j ? 1.1 : 1.492);
      }
    }
    for (const [m, i] of lamps) {
      const pulse = Math.max(0, Math.cos(time * 6.63 + i * 4)) ** 9;
      m.material.opacity = 0.15 + pulse * 0.81 + darkness * 0.041;
      m.scale.setScalar((0.51 + darkness * 0.621) * (0.61 + pulse));
    }
  };
}
