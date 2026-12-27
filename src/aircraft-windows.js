import * as T from "three";
import { mesh, box, rod, group, sphere } from "./mesh.js";

// Pairs are longitudinal distance in nose-radius units and azimuth measured from
// the roof. Both the glazing and the opening in the skin use the same polygons.
const paneShapes = [
  [
    [
      [0.978, 0.012],
      [1.232, 0.012],
      [1.32, 0.504],
      [1.092, 0.557],
    ],
    [
      [1.116, 0.581],
      [1.347, 0.533],
      [1.57, 0.874],
      [1.429, 1.021],
    ],
    [
      [1.449, 1.033],
      [1.591, 0.89],
      [1.945, 0.986],
      [1.91, 1.202],
      [1.685, 1.182],
    ],
  ],
  [
    [
      [1.023, 0.019],
      [1.26, 0.021],
      [1.35, 0.466],
      [1.131, 0.528],
    ],
    [
      [1.15, 0.548],
      [1.374, 0.491],
      [1.592, 0.845],
      [1.442, 1.042],
    ],
    [
      [1.463, 1.067],
      [1.617, 0.871],
      [1.948, 0.997],
      [1.938, 1.25],
      [1.802, 1.302],
    ],
  ],
  [
    [
      [0.961, 0.011],
      [1.226, 0.014],
      [1.325, 0.415],
      [1.382, 0.639],
      [1.116, 0.759],
      [1.012, 0.414],
    ],
    [
      [1.157, 0.794],
      [1.421, 0.675],
      [1.825, 0.96],
      [1.839, 1.147],
      [1.759, 1.237],
      [1.523, 1.185],
    ],
  ],
  [
    [
      [0.936, 0.015],
      [1.171, 0.017],
      [1.279, 0.475],
      [1.036, 0.563],
    ],
    [
      [1.057, 0.586],
      [1.301, 0.501],
      [1.517, 0.861],
      [1.378, 1.017],
    ],
    [
      [1.399, 1.039],
      [1.539, 0.88],
      [1.779, 0.99],
      [1.757, 1.185],
      [1.602, 1.187],
    ],
  ],
  [
    [
      [0.894, 0.019],
      [1.074, 0.019],
      [1.214, 0.519],
      [1.022, 0.68],
    ],
    [
      [1.046, 0.702],
      [1.237, 0.539],
      [1.438, 0.989],
      [1.303, 1.132],
    ],
    [
      [1.327, 1.151],
      [1.457, 1.013],
      [1.771, 1.157],
      [1.722, 1.329],
      [1.538, 1.335],
    ],
  ],
];
function roundedContour(raw, round) {
  const centre = raw.reduce(
    ([x, y], [z, t]) => [x + z / raw.length, y + t / raw.length],
    [0, 0],
  );
  const points = [];
  for (let i = 0; i < raw.length; i++) {
    const base = raw[i],
      previous = raw[(i + raw.length - 1) % raw.length],
      next = raw[(i + 1) % raw.length];
    for (let j = 0; j <= 4; j++) {
      const t = j * 0.25;
      points.push(
        base.map(
          (u, index) =>
            u +
            round *
              ((previous[index] - u) * (1 - t) ** 2 +
                (next[index] - u) * t ** 2),
        ),
      );
    }
  }
  return { centre, points };
}
const contours = paneShapes.map((shapes, i) =>
  shapes.map((p) => roundedContour(p, [0.108, 0.071, 0.22, 0.18, 0.122][i])),
);
export function cutout(c, a, w, d, L) {
  c.save();
  c.globalCompositeOperation = "destination-out";
  c.fillStyle = "#000";
  for (const {
    centre: [z, t],
    points,
  } of contours[a.i]) {
    c.beginPath();
    for (const [u, v] of points)
      c.lineTo(
        (((z + (u - z) * 0.926) * d) / L) * w,
        ((t + (v - t) * 0.926) * 512) / Math.PI,
      );
    c.closePath();
    c.fill();
  }
  c.restore();
}

const dark = 0x182736,
  seal = 0x111a20,
  alloy = 0xb2c0cb,
  grey = 0x697684;
function buffered(points, indices) {
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
function sections(indices, start, n) {
  for (let j = 0; j < n; j++) {
    const u = start + j,
      v = start + ((j + 1) % n);
    indices.push(u, v, u + n, u + n, v, v + n);
  }
}
function outline(p, locate, a, k) {
  const [z, t] = p.centre;
  const contour = (factor, offset) => {
    const pts = [];
    for (let i = 0; i < p.points.length; i++) {
      const u = p.points[i],
        v = p.points[(i + 1) % p.points.length];
      const step = i % 5 === 4 ? 8 : 1;
      for (let j = 0; j < step; j++) {
        const r = j / step;
        pts.push(
          locate(
            z + (u[0] * (1 - r) + v[0] * r - z) * factor,
            t + (u[1] * (1 - r) + v[1] * r - t) * factor,
            offset,
          ),
        );
      }
    }
    return pts;
  };
  return contour;
}
function seatAndPanel(body, a, shape) {
  const { r, H, d, L } = shape;
  // Seats, brow and instrument binnacle sit behind actual laminated screens.
  const y = H + r * [0.241, 0.224, 0.301, 0.255, 0.114][a.i];
  const inner = group(body, 0, y, -L * 0.5 + d * 1.398);
  const width = Math.min(1.92, 1.094 * r);
  box(inner, 0x111b22, 0, -0.178, 0.091, 0.985 * width, 0.373, 0.443);
  box(inner, 0x222d36, 0, 0.027, 0.111, width, 0.078, 0.567);
  box(inner, 0x273640, 0, 0.048, 0.296, width * 0.971, 0.092, 0.168);
  box(inner, 0x1c252c, 0, 0.084, 0.267, width * 0.978, 0.026, 0.226);
  const distance = Math.min(d * 0.59, 1.156);
  // A narrow cockpit-boundary bulkhead lies forward of door 1L.
  const wallZ = a.len * 0.5 - a.door - d * 1.398 - 0.625;
  sphere(inner, 0x101821, 0, H - y, wallZ, r * 0.842, r * 0.846, 0.026);
  box(inner, 0x0e171d, 0, -0.73, 0.412, r * 1.322, 0.134, Math.min(1.5, wallZ));
  for (let side of [-1, 1]) {
    const x = 0.264 * width * side;
    const seat = group(inner, x, 0, Math.min(wallZ - 0.275, distance));
    seat.rotation.x = -0.093;
    box(seat, 0x222930, 0, 0.058, 0.04, 0.46, 0.738, 0.119);
    box(seat, 0x384958, 0, 0.113, -0.064, 0.388, 0.612, 0.136);
    box(seat, 0x3c4853, 0, 0.401, -0.022, 0.31, 0.246, 0.139);
    for (const k of [-1, 1]) {
      sphere(seat, 0x36424d, k * 0.152, 0.395, -0.024, 0.065, 0.118, 0.072);
      rod(
        seat,
        0x242629,
        [k * 0.132, 0.357, -0.11],
        [k * 0.179, -0.128, -0.157],
        0.021,
      );
    }
    if (a.brand === "BOEING") {
      rod(inner, black, [x, -0.41, 0.54], [x, 0.063, 0.597], 0.033);
      rod(
        inner,
        black,
        [x - 0.128, 0.049, 0.597],
        [x + 0.128, 0.049, 0.597],
        0.024,
      );
    }
  }
}
const black = 0x11161c;
const glass = new T.MeshStandardMaterial({
  side: T.DoubleSide,
  color: 0x172d3c,
  roughness: 0.126,
  metalness: 0.216,
  transparent: true,
  opacity: 0.66,
  depthWrite: false,
  envMapIntensity: 1.4,
});
glass.forceSinglePass = true;
glass.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <opaque_fragment>",
    `
 vec3 reflected = inverseTransformDirection(reflect(-normalize(vViewPosition),normal), viewMatrix);
 float apron=1.-smoothstep(.014,.218,reflected.y);
 vec2 bank=reflected.xz/(.205+abs(reflected.y));
 float clouds=.45+.23*sin(bank.x*15.+bank.y*7.)+.18*sin(bank.y*21.+bank.x*11.)+.113*sin(bank.x*19.-bank.y*43.);
 float skyline=step(reflected.y,.04+.024*sin(floor(atan(reflected.x,reflected.z)*29.)*66.47));

 float sky = smoothstep(-.037, .136, reflected.y);
 float horizon = exp(-abs(reflected.y)*12.);
 float f = pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);
 vec3 reflection = mix(vec3(.054,.056,.056),vec3(.044,.128,.188),sky);
 reflection+=vec3(.21,.25,.315)*horizon;
 reflection+=vec3(.122,.133,.14)*smoothstep(.31,.82,clouds)*(.66+.33*sky);
 reflection*=1.-apron*skyline*.54;
 outgoingLight=outgoingLight*.372+reflection*(.477+.59*f);
 diffuseColor.a=min(1.,.62+.34*f);
 #include <opaque_fragment>
 `,
  );
};
export function flightWindows(g, a, shape) {
  const { xyz, d, L, r } = shape;
  const transparent = [],
    glassIndexes = [];
  seatAndPanel(g, a, shape);
  const fixed = [],
    fixedIndices = [],
    seals = [],
    sealIndices = [];
  for (let k of [-1, 1]) {
    const loc = (z, t, off = 0) => xyz(-L * 0.5 + z * d, t * k, off);
    for (let [j, p] of contours[a.i].entries()) {
      const curve = outline(p, loc);
      const mask = a.i === 3;
      const outer = mask ? 1.172 : 1.047;
      const rim = curve(outer, 0.016),
        count = rim.length;
      // Chamfer, painted shroud and compressed rubber gasket.
      let base = fixed.length / 3;
      for (const edge of [curve(outer, 0.002), rim, curve(0.961, 0.021)]) {
        for (const v of edge) fixed.push(...v);
      }
      sections(fixedIndices, base, count);
      sections(fixedIndices, base + count, count);
      base = seals.length / 3;
      for (const edge of [
        curve(0.977, 0.024),
        curve(0.861, 0.025),
        curve(0.864, -0.026),
      ]) {
        for (const v of edge) seals.push(...v);
      }
      sections(sealIndices, base, count);
      sections(sealIndices, base + count, count);
      const start = transparent.length / 3;
      transparent.push(...loc(p.centre[0], p.centre[1], 0.019));
      const bands = 4;
      for (let i = 1; i <= bands; i++) {
        const f = i / bands;
        for (const v of curve(f * 0.893, 0.019 - 0.012 * f * f))
          transparent.push(...v);
        if (i === 1) {
          for (let n = 0; n < count; n++)
            glassIndexes.push(
              start,
              start + 1 + ((n + 1) % count),
              start + 1 + n,
            );
        } else sections(glassIndexes, start + 1 + (i - 2) * count, count);
      }
      if (j === 0) {
        const radome = p.points[1],
          low = p.points[a.i === 2 ? 21 : 16];
        const join = (t, o) =>
          loc(
            radome[0] * (1 - t) + low[0] * t,
            radome[1] * (1 - t) + low[1] * t,
            o,
          );
        for (let i = 0; i < 8; i++)
          rod(
            g,
            black,
            join(0.056 + i * 0.104, 0.064),
            join(0.056 + (i + 1) * 0.104, 0.064),
            0.0081,
            5,
          );
        const hinge = loc(radome[0] - 0.099, 0.306, 0.026);
        sphere(g, dark, ...hinge, 0.023, 0.021, 0.022);
        rod(g, seal, hinge, join(0.71, 0.065), 0.013, 6);
        rod(
          g,
          grey,
          [hinge[0], hinge[1] - 0.018, hinge[2]],
          join(0.61, 0.064),
          0.0051,
          5,
        );
      }
      if (j === 2) {
        const lip = curve(0.995, 0.023);
        for (let i = 2; i < lip.length; i += 6)
          sphere(g, grey, ...lip[i], 0.005);
      }
    }
  }
  mesh(g, buffered(fixed, fixedIndices), a.i === 3 ? 0x152330 : alloy);
  mesh(g, buffered(seals, sealIndices), seal);
  const panes = mesh(g, buffered(transparent, glassIndexes), glass);
  panes.castShadow = false;
  panes.renderOrder = 2;
}

// The sides of a painted cylindrical fuselage occupy far less texture space
// than a passenger standing at the stairs can resolve. Add a continuous strip
// of inset frames and individually shaded panes to the five playable models.
// The distant ramp traffic keeps just the cabin marks in the original atlas.
const cabinGlass = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.24,
  metalness: 0.11,
  side: T.DoubleSide,
});
cabinGlass.onBeforeCompile = (shader) => {
  const vary = "varying vec4 passenger;\n";
  shader.vertexShader =
    vary +
    "attribute vec4 paneDetail;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\npassenger=paneDetail;",
    );
  shader.fragmentShader =
    vary +
    shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
 if(passenger.x>.98){
 // The shade has a fixed height in each window; deep blue-green glazing
 // reflects the horizon and the upper sky while partially revealing it.
 vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
 float fresnel=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
 float sky=smoothstep(-.09,.27,ray.y);
 float line=exp(-18.*abs(ray.y));
 float shade=smoothstep(passenger.w-.021,passenger.w+.021,passenger.z);
 vec3 transmitted=mix(vec3(.007,.013,.021),vec3(.198,.228,.237),shade);
 transmitted*=1.-.493*smoothstep(.57,1.,length(passenger.yz));
 vec3 scene=mix(vec3(.029,.028,.023),vec3(.046,.114,.185),sky)+vec3(.126,.135,.139)*line;
 vec2 seat=passenger.yz+vec2(ray.x*.09,.18);
 float contour=1.-smoothstep(.109,.179,length(max(abs(seat)-vec2(.57,.47),0.)));
 transmitted*=1.-contour*(1.-shade)*.439;
 transmitted+=vec3(.045,.037,.029)*smoothstep(.32,.83,passenger.z)*(1.-shade);

 outgoingLight=outgoingLight*.138+transmitted*.74+scene*(.11+fresnel*.42);
 }
 #include <opaque_fragment>
 `,
    );
};
const signPower = (x, power) => Math.sign(x) * Math.pow(Math.abs(x), power);
export function passengerWindows(root, a, shape, doors) {
  const { L, r, tall, xyz } = shape;
  const points = [],
    indices = [],
    normals = [],
    colors = [],
    props = [];
  const step = [0.762, 0.795, 0.829, 0.868, 0.824][a.i];
  const width = [0.244, 0.239, 0.295, 0.286, 0.28][a.i];
  const height = a.i === 2 ? 0.476 : 0.365;
  const rings = [
    [1.224, 0.004, 0xb9c4ce],
    [1.136, 0.012, 0xe8eff4],
    [1.055, 0.015, 0xe2e7eb],
    [1.005, 0.013, 0x63707b],
    [0.93, 0.006, 0x1a232b],
    [0.927, 0.006, 0x12283e],
  ].map(([scale, offset, colour]) => [scale, offset, new T.Color(colour)]);
  const N = 28;
  function vertex(z, t, offset, col, detail, uv, shade) {
    points.push(...xyz(z, t, offset));
    normals.push(Math.sin(t), Math.cos(t), 0);
    colors.push(col.r, col.g, col.b);
    props.push(detail, ...uv, shade);
  }
  for (let k of [-1, 1])
    for (const row of a.i === 4 ? [0, 2.56] : [0]) {
      const centerAngle = k * (Math.PI / 2 - (0.88 + row) / (r * tall));
      const first = 0.5 - a.door / L;
      const cuts = [first, ...doors];
      for (let u = first + 1.24 / L; u < doors.at(-1); u += step / L) {
        if (cuts.some((v) => Math.abs(u - v) * L < 0.79)) continue;
        const z = (u - 0.5) * L;
        const shade = Math.abs(Math.sin(u * 31632 + k * 94 + row * 74));
        const lowered = shade < 0.066 ? -0.57 : shade < 0.252 ? 0.318 : 1.26;
        const start = points.length / 3,
          base = indices.length;
        for (let j = 0; j < rings.length; j++) {
          const [scale, offset, col] = rings[j];
          for (let i = 0; i < N; i++) {
            const t = i * ((2 * Math.PI) / N);
            const x = signPower(Math.sin(t), 0.84);
            const y = signPower(Math.cos(t), 0.84);
            vertex(
              z + scale * width * 0.5 * x,
              centerAngle - (k * height * 0.5 * scale * y) / (r * tall),
              offset,
              col,
              j === 5 ? 1 : 0,
              [x, y],
              lowered,
            );
          }
          if (j) sections(indices, start + (j - 1) * N, N);
        }
        const center = points.length / 3;
        vertex(z, centerAngle, 0.011, rings.at(-1)[2], 1, [0, 0], lowered);
        for (let i = 0; i < N; i++)
          indices.push(center, center - N + ((i + 1) % N), center - N + i);
        if (k === -1)
          for (let j = base; j < indices.length; j += 3) {
            const p = indices[j];
            indices[j] = indices[j + 1];
            indices[j + 1] = p;
          }
      }
    }
  const geometry = new T.BufferGeometry();
  for (const [name, values, n] of [
    ["position", points, 3],
    ["normal", normals, 3],
    ["color", colors, 3],
    ["paneDetail", props, 4],
  ])
    geometry.setAttribute(name, new T.Float32BufferAttribute(values, n));
  geometry.setIndex(indices);
  const windows = mesh(root, geometry, cabinGlass);
  windows.castShadow = false;
  return windows;
}
