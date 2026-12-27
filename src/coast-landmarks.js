import * as T from "three";
import survey from "../data/coast-landmarks.json";
import { group, mesh, box, cyl, bake, rod, slab, rng } from "./mesh.js";
const stone = 0xb1aaa0,
  rail = 0xd7cdba,
  shadow = 0x827b73,
  road = 0x4e5051,
  ochre = 0xe8aa31,
  white = 0xe4e0d9,
  glass = 0x394956;
const random = rng(2027);
function beam(g, material, a, b, width, height) {
  const p = new T.Vector3(...a),
    q = new T.Vector3(...b),
    mid = p.clone().lerp(q, 0.5);
  const m = box(
    g,
    material,
    mid.x,
    mid.y,
    mid.z,
    width,
    height,
    p.distanceTo(q) + 0.13,
  );
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), q.sub(p).normalize());
  return m;
}
function bridge(g, points, major, height, obstacle) {
  const path = [...points].reverse();
  const [x0, z0] = major ? path[6] : path[0],
    [x1, z1] = major ? path[9] : path.at(-1);
  const span = Math.hypot(x1 - x0, z1 - z0),
    dx = (x1 - x0) / span,
    dz = (z1 - z0) / span;
  const y0 = major ? 86.5 : height(x0, z0) + 0.5,
    y1 = major ? 83.7 : height(x1, z1) + 0.5;
  function Y(x, z) {
    return y0 + ((y1 - y0) * (z - path[0][1])) / (path.at(-1)[1] - path[0][1]);
  }
  function pos(t, k, y) {
    return [x0 + dx * t * span + dz * k, y, z0 + dz * t * span - dx * k];
  }
  for (let j = 1; j < path.length; j++) {
    const [a, b] = path[j - 1],
      [c, d] = path[j];
    const n = Math.ceil(Math.hypot(c - a, d - b) / 5),
      u = (d - b) / Math.hypot(c - a, d - b),
      v = (a - c) / Math.hypot(c - a, d - b);
    const G = group(g, a, Y(a, b), b);
    G.rotation.y = Math.atan2(c - a, d - b);
    G.rotation.x = Math.atan2(Y(a, b) - Y(c, d), Math.hypot(c - a, d - b));
    const L = Math.hypot(c - a, d - b);
    box(G, stone, 0, -1.1, L / 2, 9.1, 2.1, L + 0.59);
    box(G, road, 0, 0, L / 2, 8.5, 0.22, L + 0.5);
    for (const k of [-1, 1]) {
      box(G, rail, 4.22 * k, 0.86, L / 2, 0.38, 0.31, L + 0.29);
      box(G, rail, 4.22 * k, 0.25, L / 2, 0.67, 0.36, L + 0.29);
      box(G, white, 3.73 * k, 0.122, L / 2, 0.14, 0.03, L + 0.16);
      box(G, ochre, 0.146 * k, 0.128, L / 2, 0.117, 0.04, L + 0.18);
      box(G, shadow, k * 3.6, -2.34, L / 2, 1.06, 0.6, L + 0.41);
      for (let t = 0.22; t < L; t += 2.48)
        box(G, rail, 4.19 * k, 0.57, t, 0.39, 1.09, 0.43);
    }
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n,
        x = a + (c - a) * t,
        z = b + (d - b) * t,
        y = Y(x, z);
      obstacle(x, z, 10.5, 10.5, y + 1.1, undefined, y - 2.6);
    }
    if (major && (j <= 6 || j >= 10) && j % 2 === 0) {
      for (const k of [-3.15, 3.15]) {
        const x = a + u * k,
          z = b + v * k,
          base = height(x, z) - 8,
          h = Y(x, z) - base;
        if (h > 4) {
          box(g, stone, x, base + h / 2, z, 1.92, h, 2.1);
          obstacle(x, z, 2, 2, Y(x, z));
        }
      }
    }
  }
  const crest = major ? 79 : Math.max(y0, y1) - 5;
  const lower = major
    ? 35
    : Math.min(
        crest - 15,
        Math.max(4, height((x0 + x1) / 2, (z0 + z1) / 2) + 6),
      );
  const arch = (t) => crest - (crest - lower) * (2 * t - 1) ** 2.0;
  for (let k of [-3.4, 3.4]) {
    for (let i = 0; i < 45; i++) {
      const t = i / 45,
        T = t + 1 / 45;
      const p = pos(t, k, arch(t)),
        q = pos(T, k, arch(T));
      beam(g, stone, p, q, 1.63, 2.6);
      beam(
        g,
        rail,
        [p[0], p[1] + 1.19, p[2]],
        [q[0], q[1] + 1.19, q[2]],
        1.79,
        0.39,
      );
      obstacle(p[0], p[2], 3, 3, p[1] + 2, undefined, p[1] - 1.7);
    }
    for (let j = 0; j <= 14; j++) {
      const t = j / 14,
        end = j === 0 || j === 14;
      const [x, , z] = pos(t, k, 0),
        base = end ? height(x, z) - 11 : arch(t),
        top = Y(x, z) + (end ? 3 : -1.54),
        w = end ? 3.8 : 1.27;
      if (base >= top) continue;
      if (end && major && k > 0) {
        const [X, _, Z] = pos(t, 0, 0);
        box(
          g,
          0x8a8473,
          X,
          (base + top) / 2 - 1.8,
          Z,
          6.72,
          top - base - 3.6,
          3.43,
        ).rotation.y = Math.atan2(dx, dz);
        for (let level = base + 5; level < top - 4; level += 4.73)
          box(g, 0x746e62, X, level, Z, 7.12, 0.082, 3.58).rotation.y =
            Math.atan2(dx, dz);
      }
      const b = box(
        g,
        end ? stone : rail,
        x,
        (base + top) / 2,
        z,
        w,
        top - base,
        w,
      );
      b.rotation.y = Math.atan2(dx, dz);
      obstacle(x, z, w, w, top, undefined, base);
      if (end) {
        box(g, rail, x, top, z, 4.8, 1.1, 4.8).rotation.y = b.rotation.y;
        box(g, rail, x, top - 2.32, z, 4.31, 0.79, 4.3).rotation.y =
          b.rotation.y;
        for (const e of [-1, 1])
          box(
            g,
            shadow,
            x + dz * e * 1.97,
            (base + top - 5) / 2,
            z - dx * e * 1.97,
            0.29,
            top - base - 6,
            1.53,
          ).rotation.y = b.rotation.y;
      }
    }
  }
  for (let t of [0, 0.17, 0.33, 0.5, 0.67, 0.83, 1]) {
    const p = pos(t, 0, arch(t));
    box(g, stone, ...p, 7.2, 1.25, 1.51).rotation.y = Math.atan2(dx, dz);
  }
  if (major)
    for (const t of [0.21, 0.79]) {
      const p = pos(t, t > 0.5 ? 1.8 : -1.8, 0);
      const car = group(g, p[0], Y(p[0], p[2]) + 0.44, p[2]);
      car.rotation.y = Math.atan2(dx, dz);
      box(car, t > 0.5 ? 0xe5e7dd : 0x6e2c21, 0, 0.23, 0, 1.86, 0.73, 4.72);
      box(car, glass, 0, 0.92, 0.25, 1.72, 0.66, 2.21);
      box(car, white, 0, 1.28, 0.25, 1.68, 0.09, 2.21);
    }
}
function waterfront(scene, height, obstacle) {
  const g = group(scene);
  for (const [x, z] of survey.morro.chimneys) {
    const y = height(x, z);
    cyl(g, 0x9b9792, x, y + 68, z, 3.7, 6.6, 136, 16);
    cyl(g, shadow, x, y + 136, z, 4.14, 4.14, 2, 16);
    for (const h of [37, 91, 128])
      cyl(g, 0x595d59, x, y + h, z, 7.1 - h * 0.019, 7.1 - h * 0.019, 0.87, 16);
    obstacle(x, z, 13, 13, y + 137);
  }
  const plant = group(g, 133918, 5, 249597);
  plant.rotation.y = -0.62;
  for (const k of [-1, 0, 1]) {
    box(plant, 0x908b80, k * 47, 14, 0, 45, 38, 70);
    box(plant, 0xd0cec0, k * 47, 35, 0, 46, 5, 72);
    for (let j = -2; j <= 2; j++)
      box(plant, 0x6e7774, k * 47 + j * 7, 14, 35.4, 4, 26, 1);
  }
  obstacle(133918, 249597, 140, 121, 42);
  for (const path of survey.morro.piers) {
    const xs = path.map((a) => a[0]),
      zs = path.map((a) => a[1]),
      x = (Math.min(...xs) + Math.max(...xs)) / 2,
      z = (Math.min(...zs) + Math.max(...zs)) / 2;
    if (path.length > 3) slab(g, 0x997856, path, 2, 0.7);
    else
      beam(
        g,
        0x997856,
        [path[0][0], 2, path[0][1]],
        [path.at(-1)[0], 2, path.at(-1)[1]],
        3,
        0.8,
      );
    obstacle(
      x,
      z,
      Math.max(...xs) - Math.min(...xs) + 2,
      Math.max(...zs) - Math.min(...zs) + 2,
      3,
    );
    if (random() > 0.38) continue;
    const boat = group(g, x + 7, 1.32, z);
    boat.rotation.y = 0.52;
    box(boat, white, 0, 0, 0, 3.6, 1.6, 11);
    box(boat, glass, 0, 0.97, 1.6, 3, 0.9, 4);
    cyl(boat, white, 0, 6, 0, 0.13, 0.18, 13, 5);
  }
  // Surf-zone boulders follow the flanks of the rock instead of an arbitrary circle.
  const stoneGeo = new T.IcosahedronGeometry(1, 0);
  for (let i = 0; i < 1100; i++) {
    const x = 133020 + (random() - 0.5) * 550,
      z = 249807 + (random() - 0.5) * 490,
      y = height(x, z);
    if (y < 0.8 || y > 16) continue;
    const rock = mesh(
      g,
      stoneGeo,
      random() > 0.5 ? 0x665f58 : 0x716964,
      x,
      y - 0.9,
      z,
    );
    const s = 2.2 + random() * 4.4;
    rock.scale.set(s, s * (0.6 + random()), s * 1.7);
    rock.rotation.set(random(), 3 * random(), random());
  }
  bake(g, false);
}
function villages(scene, height, obstacle) {
  for (const area of Object.values(survey)) {
    if (area === survey.bixby) continue;
    const groupRoot = group(scene);
    const positions = [],
      indices = [],
      colors = [];
    let i = 0;
    for (const [w, path] of area.roads) {
      for (let k = 1; k < path.length; k++) {
        const [x, z] = path[k - 1],
          [X, Z] = path[k],
          length = Math.hypot(x - X, z - Z);
        if (length < 0.2 || length > 420) continue;
        const chunks = Math.ceil(length / 16),
          u = ((Z - z) / length) * w * 0.5,
          v = ((x - X) / length) * w * 0.5;
        let prev;
        for (let j = 0; j <= chunks; j++) {
          const t = j / chunks,
            a = x + (X - x) * t,
            b = z + (Z - z) * t,
            y = height(a, b);
          if (y <= 0.35) {
            prev = null;
            continue;
          }
          const next = [
            a - u,
            height(a - u, b - v) + 0.21,
            b - v,
            a + u,
            height(a + u, b + v) + 0.21,
            b + v,
          ];
          if (prev) {
            positions.push(...prev, ...next);
            const brightness = (w >= 11 ? 0.098 : 0.17) + random() * 0.009;
            for (let n = 0; n < 4; n++)
              colors.push(brightness, brightness * 0.97, brightness * 0.96);
            indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3);
            i += 4;
          }
          prev = next;
        }
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    const layout = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    );
    scene.add(layout);
    for (const [h, p] of area.buildings) {
      const x = p.reduce((a, b) => a + b[0], 0) / p.length,
        z = p.reduce((a, b) => a + b[1], 0) / p.length;
      const y = height(x, z);
      slab(groupRoot, rail, p, y - 3, h + 3);
      slab(groupRoot, shadow, p, y + h, 1.1);
      const xs = p.map((q) => q[0]),
        zs = p.map((q) => q[1]);
      obstacle(
        x,
        z,
        Math.max(...xs) - Math.min(...xs),
        Math.max(...zs) - Math.min(...zs),
        y + h + 1,
        p,
      );
    }
    bake(groupRoot, false);
  }
  const highway = survey.bixby.roads
    .filter(([w]) => w === 11)
    .flatMap(([, pts]) =>
      pts.slice(1).map(([x, z], i) => [x, z, pts[i][0] - x, pts[i][1] - z]),
    );
  function nearRoad(X, Z) {
    return highway.some(([x, z, u, v]) => {
      const s = Math.max(
        0,
        Math.min(1, ((X - x) * u + (Z - z) * v) / (u * u + v * v || 1)),
      );
      return (X - x - u * s) ** 2 + (Z - z - v * s) ** 2 < 95;
    });
  }
  // The hillside is covered in low, many-lobed scrub. Cluster short sprays
  // around a woody core and dapple the perimeter instead of spherical crowns.
  const bunches = [],
    r0 = rng(931019);
  for (let i = 0; i < 13; i++) {
    const a = i * 2.39996,
      r = 0.75 * Math.sqrt(i / 13);
    const base = new T.IcosahedronGeometry(1, 0).attributes.position;
    const x = r * Math.cos(a),
      z = r * Math.sin(a);
    for (let j = 0; j < base.count; j++) {
      const e = 0.38 + 0.24 * r0(),
        xx = base.getX(j),
        yy = base.getY(j),
        zz = base.getZ(j);
      bunches.push(x + e * xx, 0.49 - 0.37 * r + e * yy, z + e * zz);
    }
  }
  const chaparral = new T.BufferGeometry();
  chaparral.setAttribute("position", new T.Float32BufferAttribute(bunches, 3));
  chaparral.computeVertexNormals();
  const scrubMaterial = new T.MeshLambertMaterial({ side: T.DoubleSide });
  scrubMaterial.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying vec3 tuft;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n tuft=position;",
      );
    s.fragmentShader =
      "varying vec3 tuft;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `
    #include <color_fragment>
    vec2 leaf=vec2(tuft.x+.37*tuft.z,tuft.y-.47*tuft.z);
    vec3 n=fract(floor(leaf.xyx*vec3(32.,47.,21.))*vec3(.1031,.1197,.13787));
    n+=dot(n,n.yzx+22.87);
    float fleck=fract((n.x+n.y)*n.z);
    float edge=length(tuft.xz);
    if(fleck<.12+.36*smoothstep(.4,1.22,edge))discard;
    diffuseColor.rgb*=(.27+fleck*1.36)*(.39+.56*smoothstep(.01,.97,tuft.y))*vec3(.82,.87,.69);
    `,
      );
  };
  const reserve = new T.InstancedMesh(chaparral, scrubMaterial, 11200);
  const t = new T.Object3D(),
    leaf = new T.Color();
  let count = 0;
  for (const [x, z, r] of [
    [151100, 259670, 770],
    [172300, 296020, 750],
    [134700, 250450, 710],
    [42140, 138610, 330],
    [42150, 138245, 550],
    [41698, 138548, 161],
  ]) {
    for (let i = 0; i < (x < 50000 ? 2850 : 490); i++) {
      const u = random() * Math.PI * 2,
        d = Math.sqrt(random()) * r;
      const X = x + Math.cos(u) * d,
        Z = z + Math.sin(u) * d,
        h = height(X, Z);
      if (h < 3 || Math.abs(height(X + 3, Z) - height(X - 3, Z)) > 3.25)
        continue;
      const bush = x < 50000,
        size = bush ? 1.28 + random() * 1.68 : 2.4 + random() * 3.1;
      if (bush && nearRoad(X, Z)) continue;
      t.position.set(X, h + (bush ? -0.24 : 0.12) * size, Z);
      t.scale.set(size, bush ? size * 1.03 : size * 1.49, size);
      t.rotation.y = u;
      t.updateMatrix();
      reserve.setMatrixAt(count, t.matrix);
      reserve.setColorAt(
        count++,
        leaf.setHSL(
          0.19 + random() * 0.08,
          0.23 + random() * 0.18,
          0.11 + random() * 0.13,
        ),
      );
    }
  }
  reserve.count = count;
  scene.add(reserve);
  const church = group(scene, 150958, height(150958, 259620), 259620);
  church.rotation.y = 0.275;
  box(church, rail, 0, 3, 0, 17, 13, 55);
  for (const k of [-1, 1])
    box(church, 0xa46141, k * 4.7, 10.5, 0, 10.6, 0.61, 56).rotation.z =
      -k * 0.35;
  box(church, rail, 12, 5, 22, 9, 16, 12);
  for (let i = 0; i < 3; i++)
    box(church, shadow, 9 + i * 2.9, 10, 28.1, 1.7, 3.6, 0.4);
  box(church, 0xa46141, 12, 13, 22, 10, 0.81, 13);
  bake(church, false);
}
export function coastLandmarks(scene, height, obstacle) {
  villages(scene, height, obstacle);

  const g = group(scene);
  bridge(g, survey.bixby["Bixby Creek Bridge"], true, height, obstacle);
  bridge(g, survey.bixby["Rocky Creek Bridge"], false, height, obstacle);
  const surface = bake(g, true);
  surface.material.roughness = 0.86;
  surface.material.customProgramCacheKey = () => "highway-concrete";
  surface.material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 locationM;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nlocationM=position-vec3(41745.,0.,138585.);",
      );
    shader.fragmentShader =
      `
   varying vec3 locationM;
   float fixedRand(vec2 a){
    vec3 p=fract(a.xyx*vec3(.1031,.11369,.13787));
    p+=dot(p,p.yzx+19.19);return fract((p.x+p.y)*p.z);
   }
   float stain(vec2 v){
    vec2 i=floor(v),f=fract(v);
    f=f*f*(3.-2.*f);
    return mix(mix(fixedRand(i),fixedRand(i+vec2(1.,0.)),f.x),mix(fixedRand(i+vec2(0.,1.)),fixedRand(i+1.),f.x),f.y);
   }
   ` +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
    #include <color_fragment>
    vec2 uvM=vec2(locationM.z+locationM.x*.44,locationM.y);
    float patina=stain(uvM*vec2(1.31,.095))*.63+stain(uvM*vec2(4.8,.43))*.37;
    float casting=abs(fract(locationM.y*.227)-.5);
    float joints=1.-smoothstep(.0,.029,casting);
    float weathered=stain(uvM*13.1)*.29;
    float base=.46+.32*smoothstep(19.,86.,locationM.y);
    float ambient=1.-.32*smoothstep(78.,81.8,locationM.y)*(1.-smoothstep(82.,84.,locationM.y));
    diffuseColor.rgb*=vec3(1.09,1.03,.99)*base*ambient*(.43+patina*.76+weathered-.13*joints);
   `,
      );
  };
  waterfront(scene, height, obstacle);
}
