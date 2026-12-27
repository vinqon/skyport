import * as T from "three";
export const V = (...v) => new T.Vector3(...v);
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}
export function texture(w, h, paint) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint?.(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const mats = new Map();
export function mat(c) {
  if (c.isMaterial) return c;
  if (!mats.has(c))
    mats.set(
      c,
      new T.MeshStandardMaterial({
        color: c,
        side: T.DoubleSide,
        roughness: 0.59,
      }),
    );
  return mats.get(c);
}
export function mesh(g, geo, c, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, mat(c));
  g.add(m);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}
const cube = new T.BoxGeometry(),
  ball = new T.SphereGeometry(1, 24, 16);
export function box(g, c, x, y, z, w, h, d) {
  const m = mesh(g, cube, c, x, y, z);
  m.scale.set(w, h, d);
  return m;
}
export function sphere(g, c, x, y, z, w, h = w, d = w) {
  const m = mesh(g, ball, c, x, y, z);
  m.scale.set(w, h, d);
  return m;
}
export function cyl(g, c, x, y, z, rt, rb, h, n = 24) {
  return mesh(g, new T.CylinderGeometry(rt, rb, h, n), c, x, y, z);
}
export function rod(g, c, a, b, r, n = 8) {
  const p = V(...a),
    q = V(...b),
    mid = p.clone().lerp(q, 0.5);
  const m = cyl(g, c, ...mid.toArray(), r, r, p.distanceTo(q), n);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), q.sub(p).normalize());
  return m;
}
export function face(g, c, pts) {
  const geom = new T.BufferGeometry().setFromPoints(pts.map((v) => V(...v)));
  const indices = [];
  for (let i = 2; i < pts.length; i++) indices.push(0, i - 1, i);
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return mesh(g, geom, c);
}
export function sign(g, x, y, z, w, h, t) {
  return mesh(
    g,
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }),
    x,
    y,
    z,
  );
}
export function slab(g, c, points, y, h) {
  const shape = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)));
  const m = mesh(
    g,
    h
      ? new T.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false })
      : new T.ShapeGeometry(shape),
    c,
    0,
    y,
    0,
  );
  m.rotation.x = -Math.PI / 2;
  return m;
}
// Batch static non-textured parts into a single vertex-coloured mesh in local coordinates.
export function bake(root, shadows = true) {
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert(),
    parts = [],
    pos = [],
    normal = [],
    colors = [],
    idx = [];
  const p = V(),
    n = V();
  root.traverse((o) => {
    if (
      !o.isMesh ||
      !o.material.isMeshStandardMaterial ||
      o.material.map ||
      o.material.transparent ||
      o.material.vertexColors
    )
      return;
    const geo = o.geometry,
      { position, normal: norm } = geo.attributes,
      base = pos.length / 3;
    const m = inv.clone().multiply(o.matrixWorld),
      nm = new T.Matrix3().getNormalMatrix(m);
    const { r, g, b } = o.material.color;
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).applyMatrix4(m);
      pos.push(p.x, p.y, p.z);
      n.fromBufferAttribute(norm, i).applyMatrix3(nm).normalize();
      normal.push(n.x, n.y, n.z);
      colors.push(r, g, b);
    }
    if (geo.index) for (const i of geo.index.array) idx.push(i + base);
    else for (let i = 0; i < position.count; i++) idx.push(i + base);
    parts.push(o);
  });
  if (!parts.length) return;
  for (const p of parts) p.removeFromParent();
  const geo = new T.BufferGeometry();
  for (const [name, v] of [
    ["position", pos],
    ["normal", normal],
    ["color", colors],
  ])
    geo.setAttribute(name, new T.Float32BufferAttribute(v, 3));
  geo.setIndex(idx);
  const m = mesh(
    root,
    geo,
    new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      roughness: 0.53,
    }),
  );
  m.castShadow = shadows;
  return m;
}
export function rng(seed = 1) {
  return () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}
