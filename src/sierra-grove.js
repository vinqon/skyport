import * as T from "three";
import { rng } from "./mesh.js";

// Irregular whorls of branch sprays. All needles share one draw call. The
// low sun occlusion is recorded separately for the underlying rock shader.
export function grove(scene) {
  const random = rng(7124),
    positions = [],
    colours = [],
    vertices = [];
  const shade = new Uint8Array(256 * 256);
  function shadow(x, z, r, v) {
    const i = (x - 200610) * 1.3,
      j = (z + 148160) * 1.3;
    for (let b = Math.max(0, Math.floor(j - r)); b < Math.min(256, j + r); b++)
      for (
        let a = Math.max(0, Math.floor(i - r));
        a < Math.min(256, i + r);
        a++
      ) {
        const k = b * 256 + a;
        shade[k] = Math.max(
          shade[k],
          v * Math.max(0, 1 - ((a - i) ** 2 + (b - j) ** 2) / (r * r)),
        );
      }
  }
  function pine(x, y, z, h) {
    const phase = random() * Math.PI * 2;
    const scale = 0.78 + random() * 0.39;
    const slant = (random() - 0.5) * 0.19;
    const base = 0.2 + random() * 0.21;
    shadow(x, z, h * 0.29, 179);
    for (let j = 2; j < 15; j++) {
      const t = j / 15;
      shadow(x - h * t, z - h * t * 0.74, h * (0.52 - 0.36 * t), 135);
    }
    const levels = 11 + Math.floor(h * 0.57);
    for (let i = 0; i < levels; i++) {
      const t = base + ((1 - base) * i) / levels,
        angle = phase + 2.39 * i;
      const X = x + slant * t * t * h,
        Y = y + t * h,
        Z = z;
      const span = (1.12 - t) ** 0.68 * h * 0.198 * scale;
      for (let j = 0; j < 5; j++) {
        const a = angle + j * 1.2566 + random() * 0.71,
          c = Math.cos(a),
          s = Math.sin(a);
        const length = span * (0.56 + random() * 0.69),
          drop = h * (random() - 0.6) * 0.073;
        for (let k = 0; k < 6; k++) {
          const u = 0.28 + random() * 0.78,
            v = (random() - 0.5) * 0.65 * (1.3 - u) * span;
          const px = X + c * length * u - s * v,
            pz = Z + s * length * u + c * v,
            py = Y + u * drop;
          const tint =
            (0.53 + 0.19 * random() + 0.24 * t + 0.22 * c + 0.1 * s) * scale;
          const n = positions.length / 3;
          const t1 = span * (0.18 + random() * 0.17),
            rise = h * (0.037 + random() * 0.048);
          positions.push(
            X,
            Y - 0.065 * h,
            Z,
            px - t1 * s,
            py,
            pz + t1 * c,
            px,
            py + rise,
            pz,
            px + t1 * s,
            py - 0.025 * h,
            pz - t1 * c,
          );
          for (const value of [0.41, 0.76, 1.19, 0.63])
            colours.push(
              0.046 * value * tint,
              0.092 * value * tint,
              0.065 * value * tint,
            );
          vertices.push(n, n + 1, n + 2, n, n + 2, n + 3, n + 1, n + 2, n + 3);
        }
      }
    }
  }
  function finish() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(colours, 3));
    g.setIndex(vertices);
    const m = new T.Mesh(
      g,
      new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    );
    const lod = new T.LOD();
    lod.position.set(200710, 1915, -148075);
    m.position.copy(lod.position).multiplyScalar(-1);
    lod.addLevel(m, 0);
    lod.addLevel(new T.Group(), 6500);
    scene.add(lod);
    const texture = new T.DataTexture(shade, 256, 256, T.RedFormat);
    texture.magFilter = texture.minFilter = T.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  }
  return { pine, finish, shadow };
}
