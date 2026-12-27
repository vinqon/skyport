import * as T from "three";
import { texture, rng, mesh, group, box, rod, cyl } from "./mesh.js";

let tread;
function tyreMarks() {
  if (tread) return tread;
  const tile = texture(768, 768, (c, w, h) => {
    const rnd = rng(53);
    c.translate(w / 2, h / 2);
    c.fillStyle = "#f1efe8";
    c.fillRect(-w / 2, -h / 2, w, h);
    for (let i = 0; i < 4100; i++) {
      const a = rnd() * Math.PI * 2,
        d = Math.sqrt(rnd()) * 380;
      c.fillStyle = rnd() > 0.625 ? "#6e666335" : "#efede556";
      c.fillRect(
        Math.sin(a) * d,
        Math.cos(a) * d,
        1 + Math.floor(4 * rnd()),
        1 + Math.floor(2 * rnd()),
      );
    }
    for (const d of [
      172, 197, 202, 219, 234, 277, 281, 283, 296, 321, 324, 364,
    ]) {
      c.beginPath();
      c.arc(0, 0, d, 0, Math.PI * 2);
      c.strokeStyle = "#413c3966";
      c.lineWidth = 1.6;
      c.stroke();
      c.strokeStyle = "#ffffff79";
      c.lineWidth = 0.8;
      c.stroke();
    }
    for (let i = 0; i < 174; i++) {
      c.save();
      c.rotate((i * Math.PI) / 87);
      c.fillStyle = "#665f6038";
      c.fillRect(-1, 303, 1.6, 51);
      c.restore();
    }
    function lettering(words, angle, size) {
      c.save();
      const spacing = (size * 0.712) / 247;
      c.rotate(angle - 0.5 * spacing * words.length);
      c.font = "bold " + size + "px Arial";
      c.textAlign = "center";
      for (const glyph of words) {
        c.fillStyle = "#2e3036";
        c.fillText(glyph, 0, -241);
        c.fillStyle = "#fff";
        c.fillText(glyph, 1, -239);
        c.fillStyle = "#4d5159";
        c.fillText(glyph, 1, -240);
        c.rotate(spacing);
      }
      c.restore();
    }
    lettering("AIRCRAFT RADIAL", 0.88, 28);
    lettering("TUBELESS", Math.PI, 24);
    lettering("RETREAD", 4.44, 18);
    lettering("SKYPORT", 5.4, 32);
  });
  tile.colorSpace = T.NoColorSpace;
  tread = tile;
  return tile;
}
export function rollingMaterial(material, radius) {
  material.roughness = 0.734;
  material.customProgramCacheKey = () => "tyre-2";
  material.onBeforeCompile = (shader) => {
    shader.uniforms.markings = { value: tyreMarks() };
    shader.uniforms.radius = { value: radius };
    shader.vertexShader =
      "varying vec2 wall; uniform float radius;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
 #include <begin_vertex>
 wall=vec2(-position.z*sign(position.x),position.y)/radius;
 `,
      );
    shader.fragmentShader =
      "varying vec2 wall; uniform sampler2D markings;\n" +
      shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `
 #include <color_fragment>
 float tyre=smoothstep(.448,.579,length(wall));
 float paint=texture2D(markings,wall*.494+.5).r;
 diffuseColor.rgb*=mix(vec3(1.),vec3(.53+.56*paint),tyre);
 `,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <metalnessmap_fragment>",
      `
 #include <metalnessmap_fragment>
 metalnessFactor=mix(.47,.012,tyre);
 roughnessFactor=mix(.346,.814,tyre);
 `,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
 outgoingLight+=tyre*(1.-paint)*vec3(.036,.036,.033);
 outgoingLight*=.841;
 #include <opaque_fragment>
 `,
    );
  };
}
export function noseGuard(g, a, y, r, id) {
  const panelY = Math.max(
    1.105,
    a.deck + (a.i === 4 ? 0.77 : 0.31) - r * (a.i === 4 ? 1.16 : 1) - 0.212,
  );
  const graphic = texture(384, 192, (c) => {
    c.fillStyle = "#eef1f5";
    c.fillRect(0, 0, 384, 192);
    c.strokeStyle = "#9ba3ac";
    c.lineWidth = 3;
    c.strokeRect(5, 5, 374, 182);
    c.fillStyle = "#12293b";
    c.textAlign = "center";
    c.font = "bold 108px Arial";
    c.fillText(id, 192, 115);
    c.fillStyle = "#5a6576";
    c.font = "bold 20px Arial";
    c.fillText("NOSE GEAR", 192, 151);
    c.fillRect(62, 144, 48, 3);
    c.fillRect(274, 144, 48, 3);
    for (let x of [18, 366])
      for (let h of [17, 92, 174]) {
        c.fillStyle = "#657482";
        c.beginPath();
        c.arc(x, h, 3, 0, Math.PI * 2);
        c.fill();
      }
  });
  const material = new T.MeshLambertMaterial({ map: graphic });
  for (let k of [-1, 1]) {
    const side = group(g, k * 0.337, panelY, 0);
    box(side, 0xe5e9ed, 0, 0, 0, 0.041, 0.43, 0.808);
    box(side, 0x858e95, -k * 0.025, 0.006, 0, 0.042, 0.376, 0.765);
    box(side, 0xa2abb6, 0, -0.217, 0, 0.044, 0.014, 0.8);
    for (let j of [-1, 1]) {
      box(side, 0x4c5861, -k * 0.062, 0.19, j * 0.297, 0.057, 0.109, 0.059);
      rod(
        side,
        0x8997a3,
        [-k * 0.093, 0.191, j * 0.297],
        [-k * 0.208, 0.266, j * 0.095],
        0.022,
      );
      rod(
        side,
        0x717e87,
        [-k * 0.055, -0.111, j * 0.285],
        [-k * 0.207, 0.04, j * 0.061],
        0.015,
      );
    }
    const tag = mesh(
      side,
      new T.PlaneGeometry(0.775, 0.395),
      material,
      k * 0.022,
      0,
      0,
    );
    tag.rotation.y = (k * Math.PI) / 2;
  }
  // Torque lugs, polished oleo and emergency tow attachment.
  cyl(g, 0xbac6d3, 0, 0.82, 0, 0.177, 0.177, 0.539, 24);
  for (let Y of [0.635, 0.985, 1.11])
    cyl(g, 0x647481, 0, Y, 0, 0.191, 0.191, 0.037, 24);
  for (let side of [-1, 1]) {
    rod(
      g,
      0x4f5b62,
      [side * 0.111, 0.614, -0.126],
      [side * 0.073, 0.506, -0.242],
      0.025,
    );
    rod(
      g,
      0x4f5b62,
      [side * 0.095, 0.994, -0.17],
      [side * 0.102, 0.755, -0.194],
      0.02,
    );
    cyl(g, 0xbfc3c6, side * 0.119, 0.914, -0.134, 0.023, 0.023, 0.245, 9);
  }
  rod(g, 0xc08d35, [-0.086, 0.504, -0.24], [0.086, 0.504, -0.24], 0.028);
}
