import { paintSteiner, isSteiner } from "./city-block-steiner.js";
import tones from "../data/city-block-tones.bin";
import * as T from "three";
import { unzlibSync } from "fflate";
import { height, obstacle } from "./world.js";
import blocks from "../data/city-blocks.bin";
import zones from "../data/city-blocks.json";
import { blockMaterial } from "./city-block-material.js";

export function detailedZone(x, z) {
  for (const [, a, b, c, d] of zones)
    if (x >= a && x < c && z >= b && z < d) return true;
  return false;
}

const span = 800;
// Decode the survey once. Physical footprints are always registered, even
// when a district is outside visual range. A shared ring serves both systems.
function survey(omit) {
  const raw = unzlibSync(Uint8Array.from(atob(blocks), (c) => c.charCodeAt(0)));
  const hint = unzlibSync(Uint8Array.from(atob(tones), (c) => c.charCodeAt(0)));
  let rec = 0;
  const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  const i16 = (i) => view.getInt16(i, true);
  const tiles = new Map(),
    steiner = [];
  let off = 0;
  while (off < raw.length) {
    const tone = hint[rec++];
    const x = i16(off),
      z = i16(off + 2),
      h = i16(off + 4) * 0.25;
    const n = raw[off + 6],
      faces = raw[off + 7],
      flags = raw[off + 8],
      angle = (raw[off + 9] * Math.PI) / 180,
      seed = raw[off + 10],
      radius = raw[off + 11] * 0.25;
    const cx = x + i16(off + 12) * 0.25,
      cz = z + i16(off + 14) * 0.25;
    const start = off + 16,
      short = !!(flags & 32),
      ambient = start + n * (short ? 2 : 4),
      tris = ambient + n;
    off = tris + 3 * faces;
    const y = height(x, z);
    if (y < 0.25 || omit(x, z)) continue;
    const ring = [];
    const c = Math.cos(angle),
      s = Math.sin(angle);
    let X = 0,
      Z = 0,
      vmin = 1e6,
      vmax = -1e6;
    for (let j = 0; j < n; j++) {
      const a =
        (short ? view.getInt8(start + 2 * j) : i16(start + 4 * j)) * 0.25;
      const b =
        (short ? view.getInt8(start + 2 * j + 1) : i16(start + 4 * j + 2)) *
        0.25;
      ring.push([x + a, z + b]);
      X = Math.max(X, Math.abs(a));
      Z = Math.max(Z, Math.abs(b));
      const v = b * c - a * s;
      vmin = Math.min(vmin, v);
      vmax = Math.max(vmax, v);
    }
    const roof = y + h;
    if (isSteiner(x, z) >= 0) {
      steiner.push({ x, z, y, h, ring });
      continue;
    }
    obstacle(x, z, 2 * X + 0.02, 2 * Z + 0.02, roof, ring);
    const ix = Math.floor(x / span),
      iz = Math.floor(z / span),
      key = ix + iz * 512;
    if (!tiles.has(key))
      tiles.set(key, {
        x: (ix + 0.5) * span,
        z: (iz + 0.5) * span,
        rows: [],
        top: 0,
      });
    const tile = tiles.get(key);
    const half = (vmax - vmin) * 0.5;
    const rise = flags & 8 ? Math.min(half * 0.398, 3.7, h * 0.41) : 0;
    tile.rows.push({
      x,
      z,
      h,
      y,
      tone,
      roof,
      c,
      s,
      flags,
      seed,
      radius,
      cx,
      cz,
      ring,
      tris,
      faces,
      ambient,
      rise,
      half,
      mid: (vmax + vmin) * 0.5,
    });
    tile.top = Math.max(h, tile.top);
  }
  return { raw, tiles, steiner };
}

// UV distance is in metres on both walls and roofs. y=0 is the eave.
// Keep mask and dimensions per vertex to share a single draw per city tile.
class Batch {
  constructor(initial = 4096) {
    this.array = new Float32Array(initial * 12);
    this.indices = new Uint32Array(initial * 2);
    this.n = 0;
    this.i = 0;
  }
  alloc(n, t) {
    if (this.n + n > this.array.length / 12) {
      const next = new Float32Array(
        Math.max(2 * this.array.length, (this.n + n) * 12),
      );
      next.set(this.array);
      this.array = next;
    }
    if (this.i + t * 3 > this.indices.length) {
      const next = new Uint32Array(
        Math.max(2 * this.indices.length, this.i + t * 3),
      );
      next.set(this.indices);
      this.indices = next;
    }
  }
  begin(item) {
    this.id = item.seed;
    this.family = item.flags & 7;
    this.h = item.h;
  }
  put(x, y, z, u, v, len, code, ambient, tint = 0) {
    let i = this.n++ * 12;
    const a = this.array;
    a[i++] = x;
    a[i++] = y;
    a[i++] = z;
    a[i++] = u;
    a[i++] = v;
    a[i++] = len;
    a[i++] = code;
    a[i++] = this.family;
    a[i++] = this.id;
    a[i++] = this.h;
    a[i++] = ambient;
    a[i] = tint;
  }
  tri(a, b, c) {
    this.indices[this.i++] = a;
    this.indices[this.i++] = b;
    this.indices[this.i++] = c;
  }
  quad(p) {
    this.tri(p, p + 1, p + 2);
    this.tri(p + 1, p + 3, p + 2);
  }
  geometry() {
    if (!this.i) return null;
    const geometry = new T.BufferGeometry();
    const data = new T.InterleavedBuffer(this.array.slice(0, this.n * 12), 12);
    for (const [name, count, start] of [
      ["position", 3, 0],
      ["panel", 4, 3],
      ["block", 4, 7],
      ["accent", 1, 11],
    ])
      geometry.setAttribute(
        name,
        new T.InterleavedBufferAttribute(data, count, start),
      );
    geometry.setIndex(
      new T.BufferAttribute(
        this.n < 65536
          ? new Uint16Array(this.indices.subarray(0, this.i))
          : this.indices.slice(0, this.i),
        1,
      ),
    );
    geometry.computeBoundingSphere();
    return geometry;
  }
}

function building(b, r, raw) {
  const { x, z, ring, h, roof, c, s, mid, half, rise, flags } = r,
    n = ring.length;
  b.begin(r);
  b.alloc(16 * n + 20, 8 * n + 16);
  const v = new Float64Array(n),
    u = new Float64Array(n);
  const profile = (d) => roof - (rise * Math.abs(d)) / Math.max(half, 0.2);

  const roofIndex = b.n;
  const roofType = rise > 0 ? 2 : 1,
    red = (r.tone || 31) + (flags & 16 ? 128 : 0);
  for (let j = 0; j < n; j++) {
    const [X, Z] = ring[j],
      dx = X - x,
      dz = Z - z;
    v[j] = dz * c - dx * s - mid;
    u[j] = dx * c + dz * s;
    const occlusion = raw[r.ambient + j] / 15;

    b.put(X, profile(v[j]), Z, u[j], v[j], half, roofType, occlusion, red);
  }
  // Split only those triangles crossing the ridge. This preserves the eaves
  // of irregular or L-shaped lots, instead of covering them with a rectangle.
  function ridge(a, d) {
    const t = v[a] / (v[a] - v[d]);
    const q = u[a] + t * (u[d] - u[a]);
    const idx = b.n;
    b.put(
      x + q * c - mid * s,
      roof,
      z + q * s + mid * c,
      q,
      0,
      half,
      roofType,
      0,
      red,
    );
    return idx;
  }
  const end = r.tris + 3 * r.faces;
  for (let i = r.tris; i < end; i += 3) {
    let a = raw[i],
      d = raw[i + 1],
      e = raw[i + 2];
    if (
      !rise ||
      Math.min(v[a], v[d], v[e]) >= -0.02 ||
      Math.max(v[a], v[d], v[e]) <= 0.02
    ) {
      b.tri(roofIndex + a, roofIndex + d, roofIndex + e);
      continue;
    }
    if (v[d] * v[e] < 0) {
      if (v[a] * v[e] >= 0) {
        const t = a;
        a = d;
        d = e;
        e = t;
      } else {
        const t = a;
        a = e;
        e = d;
        d = t;
      }
    }
    const l = ridge(a, d),
      m = ridge(a, e);
    b.tri(roofIndex + a, l, m);
    b.tri(l, roofIndex + d, roofIndex + e);
    b.tri(l, roofIndex + e, m);
  }
  const low = r.y - Math.max(5, Math.min(20, half * 0.55));
  for (let j = 0; j < n; j++) {
    const k = (j + 1) % n,
      [X, Z] = ring[j],
      [U, V] = ring[k];
    const L = Math.hypot(U - X, V - Z);
    const shade = raw[r.ambient + j] / 15;
    const a = profile(v[j]),
      d = profile(v[k]);
    let id = b.n;
    function wallPoint(u, x, y, z) {
      b.put(x, low, z, u, roof - low, L, 0, shade);
      b.put(x, y, z, u, roof - y, L, 0, shade);
    }
    wallPoint(0, X, a, Z);
    if (rise && v[j] * v[k] < -0.05) {
      const t = v[j] / (v[j] - v[k]);
      wallPoint(t * L, X + t * (U - X), roof, Z + t * (V - Z));
      b.quad(id);
      id += 2;
    }
    wallPoint(L, U, d, V);
    b.quad(id);
  }
}

function edgeFlash(b, r) {
  const ring = r.ring,
    N = ring.length,
    h = r.roof;
  b.alloc(N * 8, 4 * N);
  for (let j = 0; j < N; j++) {
    const [x, z] = ring[j],
      [X, Z] = ring[(j + 1) % N];
    const L = Math.hypot(X - x, Z - z);
    if (L < 0.5) continue;
    const p = b.n,
      u = ((Z - z) * 0.19) / L,
      v = ((x - X) * 0.19) / L;
    const cap = r.h > 26 ? 0.67 : 0.38;
    for (const [a, y, d, t, q] of [
      [x, h - 0.38, z, 0, 0],
      [x + u, h + cap, z + v, 0, 1],
      [X, h - 0.38, Z, 1, 0],
      [X + u, h + cap, Z + v, 1, 1],
    ])
      b.put(a, y, d, t, q, L, 7, 0);
    b.quad(p);
    for (const [a, d, t] of [
      [x, z, 0],
      [X, Z, 1],
    ]) {
      b.put(a + u, h + cap, d + v, t, 0, L, 7, 0, 1);
      b.put(a - u, h + cap, d - v, t, 1, L, 7, 0, 1);
    }
    b.quad(p + 4);
  }
}
function equipment(b, r) {
  const { x, z, c, s, cx, cz, seed, roof, rise, radius, h } = r;
  b.begin(r);
  if (rise) {
    if (radius < 2 || seed % 5 === 0) return;
    const u = (cx - x) * c + (cz - z) * s;
    const v = (cz - z) * c - (cx - x) * s - r.mid;
    const top = roof - (Math.abs(v) * rise) / r.half;
    cuboid(b, cx, cz, c, s, top - 0.49, 0.52, 0.71, 1.36, 3);
    cuboid(b, cx, cz, c, s, top + 0.87, 0.59, 0.82, 0.21, 4);
    return;
  }
  if (radius < 1.72) return;
  if (h >= 17 || radius > 11) edgeFlash(b, r);
  const at = (u, v, w, d, y, H, t) =>
    cuboid(
      b,
      cx + c * u - s * v,
      cz + s * u + c * v,
      c,
      s,
      roof + y,
      w,
      d,
      H,
      t,
    );
  const run = seed % 6;
  if (radius > 5 && h > 14) {
    const w = Math.min(26, radius * (0.65 + 0.12 * run)),
      d = Math.min(18, radius * (0.61 + 0.03 * run));
    const raised = h > 39 ? Math.min(8.8, h * (0.032 + 0.007 * run)) : 1.15;
    const shift = radius * 0.134;
    const offset = seed % 2 ? shift : -shift;
    at(offset, 0, w, d, 0, raised, 3);
    at(offset, 0, w + 0.33, d + 0.33, raised, 0.24, 4);
    const deck = raised + 0.24;
    if (run === 0 || run === 2 || run === 5) {
      const units = Math.min(5, Math.max(1, Math.floor(w / 2.48)));
      for (let i = 0; i < units; i++) {
        const u = ((i - (units - 1) * 0.5) * w) / units + offset;
        at(
          u,
          -0.19 * d,
          (w / units) * 0.76,
          Math.min(d * 0.51, 2.87),
          deck,
          0.95,
          5,
        );
      }
      if (d > 6) at(offset, 0.244 * d, w * 0.81, 0.61, deck, 0.52, 4);
    } else {
      at(offset, 0.16 * d, w * 0.69, d * 0.42, deck, 0.27, 6);
      at(offset - 0.1 * w, -d * 0.241, w * 0.65, d * 0.24, deck, 1.13, 4);
    }
    const sign = seed % 2 ? 1 : -1;
    if (h > 74) {
      at(offset - sign * w * 0.34, 0.152 * d, 1.27, 1.31, deck, 1.22, 3);
      at(offset - sign * w * 0.34, 0.152 * d, 0.374, 0.374, deck, 6.47, 4);
    }
    if (radius > 9) {
      for (let i = 0; i < (seed % 3) + 1; i++)
        at(
          -sign * 0.633 * radius,
          (i - 1) * 0.294 * radius,
          Math.min(radius * 0.212, 3.51),
          radius * 0.23,
          0,
          0.91,
          i % 2 ? 6 : 5,
        );
      at(-sign * 0.43 * radius, 0.45 * radius, 0.47 * radius, 0.61, 0, 0.46, 4);
    }
  } else if (seed % 7 !== 1) {
    const w = Math.min(4.61, radius * 1.14),
      d = Math.min(2.62, radius * 0.72);
    if (run === 5 && radius > 3.1) {
      at(0, -0.43 * radius, w, d * 0.69, 0, 0.19, 6);
      at(0, 0.32 * radius, w, d * 0.69, 0, 0.19, 6);
    } else
      at(
        0,
        0,
        run === 3 ? 0.87 : w,
        run === 3 ? 0.88 : d,
        run === 3 ? 1.34 : 0.64,
        run === 3 ? 0.121 : 0.245,
        run === 3 ? 4 : run % 2 ? 5 : 6,
      );
    if (run !== 5)
      at(
        0,
        0,
        run === 3 ? 0.75 : w * 0.96,
        run === 3 ? 0.76 : d * 0.94,
        0,
        run === 3 ? 1.34 : 0.64,
        3,
      );
  }
}
function cuboid(b, x, z, c, s, base, w, d, h, kind) {
  b.alloc(20, 10);
  const p = b.n;
  const X = (c * w) / 2,
    Z = (s * w) / 2,
    u = (-s * d) / 2,
    v = (c * d) / 2;
  const pos = [
    [x - X - u, z - Z - v],
    [x + X - u, z + Z - v],
    [x + X + u, z + Z + v],
    [x - X + u, z - Z + v],
  ];
  for (let i = 0; i < 4; i++)
    b.put(
      pos[i][0],
      base + h,
      pos[i][1],
      i === 0 || i === 3 ? 0 : 1,
      i > 1 ? 1 : 0,
      w,
      kind,
      0,
      1,
    );
  b.tri(p, p + 1, p + 2);
  b.tri(p, p + 2, p + 3);
  for (let i = 0; i < 4; i++) {
    const q = pos[i],
      r = pos[(i + 1) % 4],
      index = b.n;
    b.put(q[0], base, q[1], 0, 0, w, kind, 0);
    b.put(q[0], base + h, q[1], 0, 1, w, kind, 0);
    b.put(r[0], base, r[1], 1, 0, w, kind, 0);
    b.put(r[0], base + h, r[1], 1, 1, w, kind, 0);
    b.quad(index);
  }
}

export function addBlocks(scene, omit) {
  const { raw, tiles, steiner } = survey(omit);
  paintSteiner(scene, steiner);
  const material = blockMaterial();
  const list = [...tiles.values()];
  const before = scene.onBeforeRender;
  let epoch = 0;
  const bounds = new T.Frustum(),
    matrix = new T.Matrix4(),
    sphere = new T.Sphere();
  const empty = new T.Group();
  empty.name = "OSM footprint meshes";
  scene.add(empty);
  // Build only the local working set. The shadow pass reuses the same parser
  // and polygon triangulation as the flight camera.
  function geometry(tile, near, L) {
    const b = new Batch(Math.max(4096, tile.rows.length * 12));
    for (const r of tile.rows) {
      if (r.h < L) continue;
      if (near) equipment(b, r);
      else building(b, r, raw);
    }
    const geo = b.geometry();
    if (!geo) return null;
    const mesh = new T.Mesh(geo, material);
    mesh.name =
      "district " + tile.x + " " + tile.z + (near ? " roofs" : " footprints");
    empty.add(mesh);
    return mesh;
  }
  scene.onBeforeRender = function (renderer, world, camera, ...args) {
    before.call(this, renderer, world, camera, ...args);
    epoch++;
    const ortho = camera.isOrthographicCamera;
    bounds.setFromProjectionMatrix(
      matrix.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      ),
    );
    const p = camera.position;
    for (const tile of list) {
      sphere.center.set(tile.x, 123, tile.z);
      sphere.radius = 812;
      const D = Math.hypot(tile.x - p.x, tile.z - p.z, p.y);
      const visible = bounds.intersectsSphere(sphere) && (ortho || D < 35000);
      const limit =
        ortho || D < 3060
          ? 0
          : D < 5140
            ? 10
            : D < 9400
              ? 17
              : D < 19000
                ? 35
                : 62;
      const want = visible && tile.top >= limit;
      if (!tile.entries) tile.entries = new Map();
      const plant = ortho || D < 1600;
      for (const [key, entry] of tile.entries) {
        const enabled = want && (key === limit || (key === -1 && plant));
        entry.mesh.visible = enabled;
        if (enabled) entry.frame = epoch;
        if (!enabled && epoch - entry.frame > (ortho ? 0 : 72)) {
          empty.remove(entry.mesh);
          entry.mesh.geometry.dispose();
          tile.entries.delete(key);
        }
      }
      if (!want) continue;
      function ensure(key) {
        if (tile.entries.has(key)) return;
        const mesh = geometry(tile, key === -1, Math.max(0, key));
        if (mesh) tile.entries.set(key, { mesh, frame: epoch });
      }
      ensure(limit);
      if (plant) ensure(-1);
    }
  };
}
