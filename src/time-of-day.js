import * as T from "three";
export const cycle = ["白天", "日落", "夜间"];
export const evening = { value: 0 },
  darkness = { value: 0 };
export const sunVector = { value: new T.Vector3(285, 280, 210).normalize() };
let phase = 0;
export const timeSlot = () => phase;
export function changeTime(n) {
  phase = (n + cycle.length) % cycle.length;
  evening.value = phase === 1 ? 1 : 0;
  darkness.value = phase === 2 ? 1 : 0;
  sunVector.value
    .set(
      ...[
        [285, 280, 210],
        [-1, 0.094, -0.15],
        [-0.35, 0.68, 0.53],
      ][phase],
    )
    .normalize();
}
const skyColors = [0xe1eeff, 0xeccecb, 0x92afdf],
  floorColors = [0xb7abb0, 0xa97664, 0x657399],
  sunColors = [0xffeed7, 0xff9d50, 0x9cbcf8],
  mist = [0xc4dae7, 0xe2a398, 0x152437];
const highlights = new T.Color();
// Subtle, stable cabin and office lighting on vertically facing walls.
// Keep aircraft and cockpit meshes out of the exterior building pass.
export function lighting(scene, sun, planes) {
  const ambient = scene.children.find((o) => o.isHemisphereLight);
  const apron = new T.SpotLight(0xffdcad, 0, 164, 1.04, 0.77, 2);
  apron.position.set(-451, 32, -886);
  apron.target.position.set(-416, 3, -828);
  scene.add(apron, apron.target);
  const ignore = new Set(),
    seen = new Set();
  for (const p of planes)
    p.g.traverse((o) => {
      if (o.material) ignore.add(o.material);
    });
  scene.traverse((o) => {
    const m = o.material;
    if (
      !o.isMesh ||
      !m?.isMeshStandardMaterial ||
      !m.vertexColors ||
      ignore.has(m) ||
      seen.has(m)
    )
      return;
    seen.add(m);
    const original = m.onBeforeCompile,
      tag = m.customProgramCacheKey();
    m.customProgramCacheKey = () => tag + "-room";
    m.onBeforeCompile = function (s, renderer) {
      original.call(this, s, renderer);
      s.uniforms.nightRooms = darkness;
      s.uniforms.lateRooms = evening;
      s.fragmentShader =
        "uniform float nightRooms,lateRooms;\n" +
        s.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
     if(nightRooms+lateRooms>.1){
       vec3 wnLate=inverseTransformDirection(normal,viewMatrix);
       if(abs(wnLate.y)<.19){
        vec3 meters=cameraPosition-mat3(transpose(viewMatrix))*vViewPosition;
        vec2 cell=vec2(meters.x*.81+meters.z*.65,meters.y)/vec2(3.22,3.51);
        vec2 msk=abs(fract(cell)-.5);
        float rnd=fract(sin(dot(floor(cell),vec2(7.31,82.53)))*311.113);
        float lit=step(.63,rnd)*(1.-smoothstep(.249,.30,msk.y))*(1.-smoothstep(.285,.374,msk.x));
        float glass=smoothstep(.93,1.21,diffuseColor.b/max(.002,diffuseColor.r));
        vec3 room=mix(vec3(1.,.52,.196),vec3(.72,.87,1.),step(.908,rnd));
        outgoingLight+=room*lit*(nightRooms+.38*lateRooms)*(.09+.54*glass)*(1.-smoothstep(1200.,6800.,length(vViewPosition)));
       }
     }
     #include <opaque_fragment>`,
        );
    };
  });
  let previous = -1;
  return (wet) => {
    const k = phase;
    apron.intensity = [0, 1080, 3650][k];
    if (k !== previous) {
      sun.shadow.needsUpdate = true;
      previous = k;
    }
    sun.position
      .copy(sun.target.position)
      .addScaledVector(sunVector.value, 452);
    sun.color.set(sunColors[k]);
    sun.intensity = [2.36, 2.55, 0.13][k] * (1 - 0.88 * wet);
    ambient.intensity = [1.56, 1.04, 0.39][k];
    ambient.color.set(skyColors[k]);
    ambient.groundColor.set(floorColors[k]);
    scene.environmentIntensity = [0.38, 0.18, 0.042][k] * (1 - 0.45 * wet);
    scene.fog.color
      .set(mist[k])
      .lerp(highlights.set([0x8e9baa, 0x95858b, 0x253950][k]), wet);
  };
}
export const eveningSky = `
vec3 skyRim(vec3 daylight,vec3 d){
 float glow=pow(max(0.,dot(d,sun)),3.);
 vec3 sunset=mix(vec3(.647,.478,.567),vec3(1.,.651,.277),glow);
 vec3 night=vec3(.081,.133,.21)+vec3(.117,.057,.022)*exp(-cameraPosition.y*.00024);
 return mix(mix(daylight,sunset,evening),night,darkness);
}
vec3 skyTone(vec3 daylight,vec3 d,float h,float mu){
 float m=max(0.,h);
 vec3 edge=skyRim(daylight,d);
 float warmth=pow(mu,4.);
 vec3 bands=mix(vec3(.28,.268,.445),vec3(.795,.381,.206),warmth);
 vec3 dusk=mix(edge,bands,smoothstep(.006,.21,m));
 dusk=mix(dusk,vec3(.047,.116,.243),smoothstep(.10,.72,m));
 dusk+=vec3(.79,.45,.167)*pow(mu,69.)+.37*vec3(1.,.79,.45)*pow(mu,1200.);
 dusk=mix(dusk,vec3(1.,.988,.819),smoothstep(.99993,.999978,mu));
 vec3 night=mix(edge,vec3(.009,.021,.061),1.-exp(-m*6.3));
 vec3 cell=floor(d*711.);
 float star=fract(sin(dot(cell,vec3(1.51,42.43,91.26)))*783.63);
 night+=smoothstep(.9987,.99996,star)*smoothstep(.18,.6,m)*.65;
 night+=vec3(.19,.242,.354)*pow(mu,192.)+smoothstep(.99995,.999975,mu);
 return mix(mix(daylight,dusk,evening),night,darkness);
}
`;
export const eveningLand = `
vec3 groundTone(vec3 c,vec2 p,vec3 ray,float land,float dist){
 if(evening+darkness<.1)return c;
 float mu=max(0.,dot(ray,sun));
 float wet=1.-smoothstep(.1,.9,land);
 vec3 dusk=c*vec3(.84,.547,.431)+vec3(.064,.037,.083);
 dusk+=wet*vec3(.942,.416,.119)*pow(mu,24.)*(.27+.73*noise2(p*vec2(.08,.012)));
 vec3 night=c*vec3(.067,.1,.159)+vec3(.009,.015,.025);
 vec2 cells=vec2(2.625+p.x/88250.,3.38+p.y/111000.)*240.;
 float emission=texture2D(noiseTex,clamp(cells,vec2(.5),vec2(2159.5))/4096.).a;
 if(max(abs(cells.x-1080.),abs(cells.y-1080.))>1079.)emission=0.;
 float far=smoothstep(1800.,17000.,dist);
 float grain=noise2(p*.095);
 float rows=abs(fract((p.x+p.y*.18)/118.)-.5);
 float lanes=min(rows,abs(fract((p.y-.18*p.x)/153.)-.5));
 float beam=1.-smoothstep(.007,.033+far*.04,lanes);
 float block=noise2(p*.014);
 float points=smoothstep(.68,.975,grain);
 float intensity=mix(.02+.072*block+beam*(.29+.74*points)+points*.64,.104+.32*block,far);
 vec3 warm=mix(vec3(1.,.48,.179),vec3(.827,.846,.922),smoothstep(.63,.94,block)*.88);
 float lit=pow(emission,.66)*intensity*(.34+.73*block)*land;
 night+=warm*lit+vec3(.242,.109,.042)*emission*(.12+.56*far);
 night+=vec3(.19,.32,.54)*wet*pow(mu,29.)*grain;
 return mix(mix(c,dusk+warm*lit*.42,evening),night,darkness);
}
`;
