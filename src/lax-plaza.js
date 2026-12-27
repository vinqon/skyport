import * as T from "three";
import { box, rod, cyl, group, face, slab, mesh, rng } from "./mesh.js";
const rand = rng(31712);
function circle(g, r1, r2, y, color) {
  const geo = new T.RingGeometry(r1, r2, 128);
  const m = mesh(g, geo, color, 0, y, 0);
  m.rotation.x = -Math.PI / 2;
}
export function plaza(g, detail) {
  // The elevated terminal loop and ground-level service roads sit above the
  // paved central island. The white arches land on the landscaped inner ring.
  slab(
    g,
    0x898e90,
    [
      [-487, -23],
      [-109, -86],
      [209, -115],
      [324, -78],
      [411, 34],
      [235, 78],
      [-469, 139],
    ],
    0.087,
  );
  const m = group(g);
  m.rotation.y = 0.123;
  circle(m, 26, 44.8, 0.151, 0xbab5a9);
  circle(m, 34.8, 45.56, 0.18, 0x798e5a);
  circle(m, 45.5, 51.89, 0.196, 0xbeb9af);
  circle(m, 51.915, 55.88, 0.175, 0x68774a);
  circle(m, 35, 35.6, 0.248, 0xe2e2d9);
  circle(m, 44.95, 45.49, 0.244, 0xc9c6bc);
  circle(m, 51.6, 52.07, 0.27, 0xe3dfca);
  for (let k of [-1, 1]) {
    box(m, 0xc0bdb1, k * 43.18, 0.222, 0, 19.2, 0.11, 4.81);
    box(m, 0xc0bdb1, 0, 0.222, k * 43.18, 4.81, 0.11, 19.2);
  }
  for (let j = 0; j < 36; j++) {
    if (j % 9 === 0) continue;
    const t = (j * Math.PI) / 18;
    const bed = group(detail, 43.93 * Math.cos(t), 0, 43.93 * Math.sin(t));
    bed.rotation.y = Math.PI * 0.5 - t;
    for (let i = 0; i < 3; i++) {
      const geo = new T.IcosahedronGeometry(0.69 + rand() * 0.194, 0);
      const bush = mesh(
        bed,
        geo,
        rand() > 0.52 ? 0x566e33 : 0x738546,
        2.074 * (i - 1),
        0.735,
        rand() * 0.78,
      );
      bush.scale.set(1.88, 0.896, 1.263);
    }
    if (j % 3 === 1) {
      const post = group(detail, 48.65 * Math.cos(t), 0, 48.65 * Math.sin(t));
      post.rotation.y = -t;
      cyl(post, 0x65707b, 0, 3.14, 0, 0.069, 0.132, 6.28, 8);
      rod(post, 0x939d9e, [0, 5.84, 0], [1.09, 6.41, 0], 0.083, 6);
      box(post, 0x606869, 1.11, 6.344, 0, 0.784, 0.193, 0.417);
      box(post, 0xffe8ab, 1.109, 6.229, 0, 0.609, 0.055, 0.356);
    }
  }
}
export function curtain(material) {
  material.roughness = 0.46;
  material.onBeforeCompile = (shader) => {
    const vary = "varying vec3 localAt;\n";
    shader.vertexShader =
      vary +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nlocalAt=position;",
      );
    shader.fragmentShader =
      vary +
      `
 float grains(vec2 q){
 vec3 p=fract(q.xyx*.1031);
 p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
 }
 float joint(float q){
 float pixel=max(fwidth(q)*.45,.00045);
 return (1.-smoothstep(.001,.005+pixel,abs(fract(q+.5)-.5)))*min(.043/pixel,1.);
 }
 ` +
      shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <color_fragment>",
        `
 #include <color_fragment>
 vec3 p=localAt;
 float farFade=1.-smoothstep(110.,410.,length(vViewPosition));
 float r=length(p.xz);
 bool window=diffuseColor.b-diffuseColor.r>.04&&diffuseColor.r<.115;
 vec2 uv=vec2(atan(p.x,p.z)*r,p.y);
 float nearSurface=step(p.y,.61);
 float roadNoise=(grains(floor(28.*p.xz))-.5)*.25;
 float concrete=joint(p.x/5.17)+joint(p.z/5.17);
 float footOcclusion=1.-.264*nearSurface*(1.-smoothstep(29.,47.,r));
 diffuseColor.rgb*=footOcclusion*(1.+farFade*(nearSurface*(roadNoise-.235*concrete)+.043*(grains(floor(uv*28.))-.5)));
 if(!window&&p.y>5.){
 diffuseColor.rgb*=1.-farFade*(.107*joint(uv.x/3.64)+.087*joint(p.y/3.1));
 }
 `,
      )
      .replace(
        "#include <opaque_fragment>",
        `
 if(window){
   vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
   float angle=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
   vec3 reflected=mix(vec3(.038,.049,.056),vec3(.18,.309,.479),smoothstep(-.25,.27,ray.y));
   float pane=grains(floor(uv/vec2(1.57,3.41)));
   outgoingLight=outgoingLight*.47+reflected*(.284+.254*pane+.48*angle);
 }
 #include <opaque_fragment>
 `,
      );
  };
}
