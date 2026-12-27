import * as T from "three";
import { bake, box, group, cyl, rod, sphere, face, rng, mesh } from "./mesh.js";
// Fine material variations use local coordinates so that chisel marks and
// mullions stay attached to the model when viewed from many angles.
export function finish(g, kind = 0) {
  const model = bake(g, true);
  const mat = model.material;
  mat.roughness = 0.64;
  mat.customProgramCacheKey = () => "heritage" + kind;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 stonePoint;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n stonePoint=position;",
      );
    shader.fragmentShader =
      `varying vec3 stonePoint;
 float seed(vec2 p){vec3 d=fract(p.xyx*.1031);d+=dot(d,d.yzx+33.33);return fract((d.x+d.y)*d.z);}
 float grains(vec2 p){vec2 cell=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(seed(cell),seed(cell+vec2(1.,0.)),f.x),mix(seed(cell+vec2(0.,1.)),seed(cell+1.),f.x),f.y);}
 ` +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
 #include <color_fragment>
 vec3 posH=stonePoint;
 vec2 uvH=vec2(posH.x+posH.z,posH.y+.028*posH.z);
 float dust=grains(uvH*.47)*.53+grains(uvH*vec2(5.,1.))*.27+grains(uvH*15.)*.2;
 vec3 baseH=diffuseColor.rgb;
 bool glassH=baseH.b>baseH.r*1.43 && baseH.g>baseH.r*1.28&&baseH.r<.105;
 bool vegetation=baseH.g>baseH.r*1.19 && baseH.g>baseH.b*1.45;
 if(vegetation){
   vec2 leafUV=vec2(posH.x+posH.z*.71,posH.y+posH.z*.48);
   float variation=grains(leafUV*3.7)*.46+grains(leafUV*9.)*.39+grains(leafUV*27.)*.15;
   float visibility=1.-smoothstep(175.,460.,length(vViewPosition));
   if(variation<.34*visibility && posH.y>2.)discard;
   diffuseColor.rgb*=mix(1.,.25+1.67*variation,visibility)*vec3(.91,.98,.96);
 }else if(glassH){
   vec3 rayH=inverseTransformDirection(reflect(-normalize(vViewPosition),normalize(vNormal)),viewMatrix);
   float stripe=seed(floor(uvH/vec2(3.96,3.)));
   float horizonH=smoothstep(-.18,.17,rayH.y+.038*sin(rayH.x*24.));
   vec3 tint=mix(vec3(.048,.099,.112),vec3(.31,.476,.59),horizonH)*(.84+stripe*.32);
   float slit=1.-smoothstep(.026,.05,abs(fract(posH.y/3.)-.45));
   diffuseColor.rgb=mix(baseH,tint,${kind === 2 ? ".72" : ".34"})+slit*.017;
 }else{
   float joint=1.-smoothstep(.0,.027,min(fract(posH.y*1.19),fract(-posH.y*1.19)));
   float patina=1.+(dust-.5)*.49+(seed(floor(uvH/vec2(1.27,.84)))-.5)*.073;
   float limit=1.-smoothstep(35.,198.,length(vViewPosition));
   diffuseColor.rgb*=patina*(1.-.17*joint*limit)*(.72+.28*smoothstep(.0,4.,posH.y));
 }
 `,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          "#include <roughnessmap_fragment>\n if(glassH) roughnessFactor=.19;",
        );
  };
  return model;
}
// Ragged sprays on short branching stems. One baked mesh per landmark,
// with a different contour on each bough even in silhouette.
const sprays = Array.from({ length: 7 }, (_, i) => {
  const rnd = rng(6709 + i),
    geo = new T.IcosahedronGeometry(1, 1);
  const pts = geo.attributes.position,
    scale = new Map();
  for (let j = 0; j < pts.count; j++) {
    const v = new T.Vector3().fromBufferAttribute(pts, j);
    const key = v.toArray().join(",");
    if (!scale.has(key)) scale.set(key, 0.49 + 0.94 * rnd());
    v.multiplyScalar(scale.get(key));
    pts.setXYZ(j, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
});
export function foliage(parent, x, y, z, h, rng) {
  const g = group(parent, x, y, z);
  const bark = 0x715738;
  cyl(g, bark, 0, h * 0.28, 0, 0.128, 0.249, h * 0.56, 8);
  const shape = new T.Vector3();
  for (let j = 0; j < 8; j++) {
    const a = rng() * 6.28,
      r = h * (0.07 + 0.17 * rng());
    const X = Math.sin(a) * r,
      Z = Math.cos(a) * r,
      Y = h * (0.52 + 0.35 * rng());
    rod(g, bark, [0, h * 0.35, 0], [X, Y, Z], 0.087, 6);
    for (let i = 0; i < 8; i++) {
      const crown = mesh(
        g,
        sprays[(j * 3 + i) % 7],
        [0x3b5027, 0x56642f, 0x2b4223, 0x728043, 0x606d38][
          Math.floor(rng() * 5)
        ],
        X + (rng() - 0.5) * 0.25 * h,
        Y + (rng() - 0.5) * 0.24 * h,
        Z + (rng() - 0.5) * 0.25 * h,
      );
      const d = h * (0.081 + rng() * 0.078);
      crown.scale.copy(shape.set(d * 1.13, d * (0.62 + 0.092 * i), d * 0.87));
      crown.rotation.z = (i - 3) * 0.17;
      crown.rotation.y = rng() * 6.28;
    }
  }
}
export function vehicle(parent, x, y, z, colour, yaw) {
  const g = group(parent, x, y, z);
  g.rotation.y = yaw;
  box(g, colour, 0, 0.56, 0, 4.34, 0.74, 1.84);
  box(g, 0x203844, -0.15, 1.09, 0, 2.66, 0.57, 1.68);
  box(g, colour, -0.14, 1.4, 0, 2.54, 0.115, 1.71);
  for (const k of [-1, 1]) {
    box(g, colour, -0.21, 1.05, k * 0.845, 0.1, 0.58, 0.042);
    box(g, 0xe2daba, 2.18, 0.62, k * 0.636, 0.05, 0.16, 0.367);
    box(g, 0xa62413, -2.18, 0.62, k * 0.636, 0.05, 0.16, 0.367);
    for (const l of [-1, 1]) {
      cyl(
        g,
        0x1c2123,
        l * 1.37,
        0.342,
        k * 0.847,
        0.342,
        0.342,
        0.226,
        14,
      ).rotation.x = 1.57;
      cyl(
        g,
        0xadb5bb,
        l * 1.37,
        0.342,
        k * 0.969,
        0.176,
        0.176,
        0.018,
        10,
      ).rotation.x = 1.57;
    }
  }
}
