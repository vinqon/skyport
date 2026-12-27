import * as T from "three";
import { box, rod, face, group, mesh, bake, cyl } from "./mesh.js";

// Fan count, maximum sweep, blade chord as fraction of circumference,
// hub depth and leading-edge tint differ between the five modelled variants.
export const fanTypes = [
  [18, 0.316, 1.129, 0.211, 0xb3bdc4],
  [24, 0.203, 1.061, 0.168, 0xbcbec0],
  [18, 0.417, 1.188, 0.23, 0xadb8c3],
  [22, 0.359, 1.126, 0.192, 0xafb9c2],
  [24, 0.326, 1.151, 0.203, 0xb3bdc1],
];
export function fanRotor(fan, a, grid, revolve) {
  const [count, sweep, chord, hub, bright] = fanTypes[a.i];
  const n = (2 * Math.PI) / count;
  const composite = a.i === 0 || a.i === 2;
  for (let b = 0; b < count; b++) {
    const blade = group(fan);
    blade.rotation.z = b * n;
    function point(u, t, offset = 0) {
      const r = 0.18 + u * 0.626;
      // Fan discs must be circular even inside a flattened 737 inlet.
      const bend =
        -sweep * (0.3 * u + u * u * 0.859) + t * n * chord * (1.08 - u * 0.122);
      const z =
        -0.717 +
        0.085 * u -
        0.037 * Math.sin(u * Math.PI) +
        t * (0.204 - 0.064 * u);
      const crown = Math.sin(t * Math.PI) * (0.048 + 0.018 * u);
      return [Math.sin(bend) * r, Math.cos(bend) * r, z - crown + offset];
    }
    const edge = composite ? 0.048 : 0.039;
    mesh(
      blade,
      grid(9, 5, (i, j) => point(i / 9, edge + (j / 5) * (1 - edge))),
      composite ? 0x293748 : 0x535d67,
    );
    mesh(
      blade,
      grid(9, 2, (i, j) => point(i / 9, (j / 2) * edge, -0.0008)),
      bright,
    );
    mesh(
      blade,
      grid(9, 1, (i, j) => point(i / 9, 0.013 * j, -0.0014)),
      0x6f7f92,
    );
    if (!composite)
      mesh(
        blade,
        grid(9, 1, (i, j) => point(i / 9, 0.97 + j * 0.029, -0.001)),
        0x394550,
      );
    const u = 0.179;
    const z = -0.696;
    const p = [0, u, z];
    cyl(blade, 0x667689, ...p, 0.008, 0.008, 0.019, 6).rotation.x = Math.PI / 2;
  }
  // Spinner mounting flange and machined lock ring.
  revolve(
    fan,
    0x182029,
    [
      [-0.717, hub + 0.011],
      [-0.69, hub + 0.015],
      [-0.646, hub + 0.013],
    ],
    44,
  );
  revolve(
    fan,
    0x637181,
    [
      [-0.718, hub + 0.012],
      [-0.714, hub + 0.014],
    ],
    44,
  );
  revolve(
    fan,
    0x11171f,
    [
      [-1.012, 0.003],
      [-1.002, 0.05],
      [-0.97, 0.094],
      [-0.917, 0.134],
      [-0.85, 0.168],
      [-0.763, 0.187],
      [-0.704, hub],
    ],
    48,
  );
  const spiral = [];
  for (let i = 0; i <= 48; i++) {
    const t = i / 48,
      theta = t * 2 * Math.PI * [1.22, 0.77, 0.88, 1.13, 1.06][a.i];
    const r = 0.021 + 0.144 * t;
    const pt = (r) => {
      let z =
        r < 0.05
          ? -1.017 + r * 0.195
          : r < 0.094
            ? -1.006 + (r - 0.05) * 0.735
            : r < 0.134
              ? -0.974 + (r - 0.094) * 1.325
              : -0.921 + (r - 0.134) * 1.98;
      return [Math.sin(theta) * r, Math.cos(theta) * r, z];
    };
    spiral.push([pt(r), pt(r + 0.019 - 0.009 * t)]);
    if (i) face(fan, 0xf4f5ec, [...spiral[i - 1], spiral[i][1], spiral[i][0]]);
  }
  const rotor = bake(fan);
  const blur = { value: 0 };
  rotor.material.roughness = 0.41;
  rotor.material.metalness = 0.51;
  rotor.material.onBeforeCompile = (program) => {
    program.uniforms.discBlur = blur;
    program.vertexShader =
      "varying vec3 disc;\n" +
      program.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ndisc=position;",
      );
    program.fragmentShader =
      "varying vec3 disc;uniform float discBlur;\n" +
      program.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
     float radius=length(disc.xy);
     float blade=smoothstep(.211,.234,radius);
     float intake=smoothstep(.149,.338,radius)*(1.-.59*smoothstep(.686,.813,radius));
     float twist=1.-smoothstep(-.694,-.51,disc.z);
     vec3 polished=outgoingLight*(.37+.52*twist+.165*intake);
     vec3 running=vec3(.012,.018,.023)*(.68+intake*.73);
     vec3 metal=mix(polished,running,discBlur);
     outgoingLight=mix(outgoingLight*.72,metal,blade);
     #include <opaque_fragment>
  `.replace(
          "smoothstep(-.51,-.694,disc.z)",
          "(1.-smoothstep(-.694,-.51,disc.z))",
        ),
      );
  };
  fan.userData.blur = blur;
}
export function serviceNacelle(body, a, k, shape, revolve) {
  // Acoustic liner segments terminate against the fan case. Circumferential
  // seams are separate geometry, so the inlet has depth from grazing views.
  for (let [z, r] of [
    [-1.147, 0.808],
    [-1.066, 0.797],
    [-0.951, 0.798],
    [-0.786, 0.81],
    [-0.649, 0.818],
  ]) {
    revolve(
      body,
      0x161e26,
      [
        [z, r],
        [z + 0.009, r],
      ],
      64,
      shape,
    );
  }
  for (let i = 0; i < 16; i++) {
    const t = (i * Math.PI) / 8;
    const P = (r, z) => shape(Math.sin(t) * r, Math.cos(t) * r, z, t);
    rod(body, 0x20272d, P(0.803, -1.16), P(0.789, -1.048), 0.0037, 4);
    rod(body, 0x22313e, P(0.789, -1.048), P(0.812, -0.647), 0.0037, 4);
  }
  // Vortex-control strake on the inboard fan cowl, service catches and
  // segmented aft nozzle. No geometry crosses the intake plane.
  const q = -k;
  const a0 = [q * 0.834, 0.494, -0.961],
    a1 = [q * 1.084, 0.57, -0.614],
    a2 = [q * 1.131, 0.581, -0.145],
    a3 = [q * 0.826, 0.501, -0.1];
  face(body, a.color, [a0, a1, a2, a3]);
  rod(body, 0xa6b2bc, a0, a1, 0.005);
  rod(body, 0x65717a, a1, a2, 0.005);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const clip = group(body, 0.855 * side, -0.51, -0.47 + j * 0.222);
      clip.rotation.z = -side * 0.531;
      box(clip, 0x232933, 0, 0, 0, 0.024, 0.034, 0.125);
      box(clip, 0xabafb0, side * 0.013, 0.001, 0.002, 0.008, 0.026, 0.093);
      box(clip, 0x5c626a, side * 0.018, -0.001, 0.028, 0.006, 0.024, 0.018);
    }
  }
  for (const [z, r] of [
    [1.286, 0.638],
    [1.312, 0.633],
    [1.572, 0.556],
    [1.635, 0.542],
  ]) {
    revolve(
      body,
      0x373b41,
      [
        [z, r],
        [z + 0.009, r],
      ],
      48,
    );
  }
  for (let i = 0; i < 16; i++) {
    const t = (i * Math.PI) / 8;
    rod(
      body,
      0x33393f,
      [Math.sin(t) * 0.652, Math.cos(t) * 0.652, 1.236],
      [Math.sin(t) * 0.538, Math.cos(t) * 0.538, 1.64],
      0.005,
      4,
    );
  }
}
