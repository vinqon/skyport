import { cityShadow, shadowSheet } from "./city-light.js";
import * as T from "three";
import { rng, group } from "./mesh.js";
import { height, blocked, obstacle } from "./world.js";
import { insideField } from "./city-neighborhoods.js";

// Width estimates come from the OSM road class. Width is in metres. The
// attachment points are resampled to avoid cutting through sloping streets.
function strips(g, roads) {
  const positions = [],
    indices = [],
    colours = [];
  const swatches = new Map();
  for (let hex of [
    0x595a5a, 0x73716a, 0x8a8779, 0xb0a996, 0x484c50, 0x6f7072, 0x888579,
    0xa0967f,
  ])
    swatches.set(hex, new T.Color(hex));
  const random = rng(53);
  function ribbon(start, end, w, col, lift) {
    const [x, y, z] = start,
      [X, Y, Z] = end,
      L = Math.hypot(X - x, Z - z);
    if (L < 0.1) return;
    const a = (-w * 0.5 * (Z - z)) / L,
      b = (w * 0.5 * (X - x)) / L;
    const i = positions.length / 3;
    positions.push(
      x - a,
      y + lift,
      z - b,
      x + a,
      y + lift,
      z + b,
      X - a,
      Y + lift,
      Z - b,
      X + a,
      Y + lift,
      Z + b,
    );
    indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3);
    for (let j = 0; j < 4; j++) colours.push(col.r, col.g, col.b);
  }
  for (const [width, bridge, pts] of roads) {
    const dark = swatches.get(
      width > 14
        ? 0x484c50
        : width > 9
          ? 0x595a5a
          : random() < 0.55
            ? 0x73716a
            : 0x6f7072,
    );
    const edge = swatches.get(random() < 0.5 ? 0x8a8779 : 0x888579);
    let prev;
    for (let i = 1; i < pts.length; i++) {
      const [x, z] = pts[i - 1],
        [X, Z] = pts[i];
      const n = Math.ceil(Math.hypot(x - X, z - Z) / 42);
      for (let j = i === 1 ? 0 : 1; j <= n; j++) {
        const u = x + ((X - x) * j) / n,
          v = z + ((Z - z) * j) / n,
          y = height(u, v);
        if (y <= 0.3 || insideField(u, v, width + 80)) {
          prev = null;
          continue;
        }
        const p = [u, y + (bridge ? 1.3 : 0.24), v];
        if (prev && Math.abs(prev[1] - p[1]) < 14) {
          ribbon(prev, p, width + 3, edge, 0);
          ribbon(prev, p, width, dark, 0.063);
          if (width > 12)
            ribbon(prev, p, width * 0.049, swatches.get(0xb0a996), 0.096);
        }
        prev = p;
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colours, 3));
  geo.setIndex(indices);
  const material = new T.MeshBasicMaterial({
    side: T.DoubleSide,
    vertexColors: true,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.shadeAtlas = { value: shadowSheet() };
    shader.vertexShader =
      "varying vec3 streetP;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n streetP=position;",
      );
    shader.fragmentShader =
      cityShadow +
      "varying vec3 streetP;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        "#include <color_fragment>\n diffuseColor.rgb*=mix(vec3(.52,.59,.66),vec3(1.),visibility(streetP));",
      );
  };
  g.add(new T.Mesh(geo, material));
}

function avenues(g, { parks, trees, roads }, id) {
  const locations = [...trees];
  const random = rng(170 + id);
  for (const p of parks)
    for (let j = 1; j < p.length; j++) {
      const [x, z] = p[j - 1],
        [X, Z] = p[j];
      const n = Math.floor(Math.hypot(X - x, Z - z) / 18);
      for (let i = 0; i < n; i++)
        if (random() > 0.2)
          locations.push([x + ((X - x) * i) / n, z + ((Z - z) * i) / n]);
    }
  for (const [w, bridge, p] of roads) {
    if (w < 9 || w > 15 || bridge) continue;
    for (let j = 1; j < p.length; j++) {
      const [x, z] = p[j - 1],
        [X, Z] = p[j],
        L = Math.hypot(X - x, Z - z);
      if (L < 55) continue;
      const n = Math.ceil(L / 41);
      for (let i = 1; i < n; i++) {
        const k = ((random() < 0.5 ? -1 : 1) * (w + 5) * 0.5) / L;
        locations.push([
          x + ((X - x) * i) / n - k * (Z - z),
          z + ((Z - z) * i) / n + k * (X - x),
        ]);
      }
    }
  }
  const canopy = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshLambertMaterial({ flatShading: true }),
    locations.length,
  );
  const matrix = new T.Matrix4(),
    color = new T.Color();
  let index = 0;
  for (const [x, z] of locations) {
    const y = height(x, z);
    if (y <= 0.45 || blocked(x, z, y + 2) || insideField(x, z, 50)) continue;
    const h = 6 + 8 * random(),
      r = 2.3 + 2.7 * random();
    matrix.makeScale(r, 0.57 * h, r);
    matrix.setPosition(x, y + 0.5 * h, z);
    canopy.setMatrixAt(index, matrix);
    canopy.setColorAt(
      index++,
      color.setHSL(
        0.19 + 0.12 * random(),
        0.29 + 0.19 * random(),
        0.18 + 0.13 * random(),
      ),
    );
    obstacle(x, z, r * 1.4, r * 1.4, y + h);
  }
  canopy.count = index;
  g.add(canopy);
}
export function streets(scene, districts) {
  const pivots = [
    [10000, -22500],
    [78000, -106400],
    [96400, -37000],
    [31700, 72600],
  ];
  let i = 0;
  for (const district of Object.values(districts)) {
    const [x, z] = pivots[i];
    const level = new T.LOD(),
      m = new T.Group();
    strips(m, district.roads);
    avenues(m, district, i++);
    level.position.set(x, 0, z);
    m.position.set(-x, 0, -z);
    level.addLevel(m, 0);
    level.addLevel(new T.Group(), 10100);
    scene.add(level);
  }
}
