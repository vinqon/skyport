import * as T from "three";
import { V, rng } from "./mesh.js";
const plateColours = [0x85accd, 0xc99d70, 0x819299, 0x93acc0, 0x7d93ae].map(
  (v) => new T.Color(v),
);
const seaLevelSun = V(0.67, 0.57, 0.42).normalize();

// Small shared tile with a grain channel and a perpendicular woven channel.
// Project it from the cabin space so baked and moving components match.
function grainTile() {
  const size = 256,
    raw = new Uint8Array(size * size * 4),
    rnd = rng(922);
  for (let x = 0; x < size; x++)
    for (let y = 0; y < size; y++) {
      const d = (y * size + x) * 4;
      raw[d] = rnd() * 255;
      raw[d + 1] = Math.round(
        115 +
          Math.sin((x * Math.PI) / 2 + (y * Math.PI) / 4) * 51 +
          Math.sin((y * Math.PI) / 2 - (x * Math.PI) / 8) * 47 +
          rnd() * 30,
      );
      raw[d + 2] =
        125 +
        Math.sin((x * Math.PI) / 128) * 29 +
        Math.cos((y * Math.PI) / 32) * 22 +
        rnd() * 56;
      raw[d + 3] = 255;
    }
  const tile = new T.DataTexture(raw, size, size);
  tile.wrapS = tile.wrapT = T.RepeatWrapping;
  tile.magFilter = T.LinearFilter;
  tile.minFilter = T.LinearMipMapLinearFilter;
  tile.generateMipmaps = tile.needsUpdate = true;
  return tile;
}

const grainLighting = `
 varying vec3 cabinPosition;
 uniform sampler2D weave;
 uniform vec3 cabinColour;
 uniform vec3 keyDirection;
 uniform float dome;
 uniform float power;
 float pixelStripe(vec2 x){
   return fract(52.982*fract(dot(x,vec2(.06711,.005838))));
 }
 float perspectiveSun(vec3 p){
   // Light passes through the three main window openings. The penumbra widens
   // with distance from the sill, independently of head rotation or zoom.
   float side=step(0.,keyDirection.x);
   float dX=(mix(-1.0,1.23,side)-p.x)/(keyDirection.x+.00001);
   float dZ=(-.962-p.z)/(keyDirection.z+.00001);
   vec3 eye=p+keyDirection*max(0.,dX);
   float softness=.014+.023*clamp(dX,0.,4.);
   float minX=min(min(eye.y+.241,.41-eye.y),min(eye.z+.893,.438-eye.z));
   float latch=abs(eye.z+.112)-.053;
   float window=smoothstep(-softness,softness,min(latch,minX))*step(0.,dX);
   vec3 ray=p+keyDirection*max(0.,dZ);
   float width=.796-.312*ray.y;
   float open=min(min(ray.y+.181,.416-ray.y),width-abs(ray.x));
   float frontOpening=smoothstep(-softness,softness,open)*step(0.,dZ);
   float hood=(p.z<-.738 && p.y<-.196)?0.:1.;
   return max(window,frontOpening)*hood;
 }
`;
function surfaceShader(material, state) {
  material.roughness = 0.64;
  material.customProgramCacheKey = () => "cockpit-liner-v2";
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, state);
    shader.vertexShader =
      "varying vec3 cabinPosition;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
 #include <begin_vertex>
 cabinPosition=(modelMatrix*vec4(position,1.)).xyz;
 `,
      );
    shader.fragmentShader = grainLighting + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `
 #include <color_fragment>
 vec3 p=cabinPosition;
 vec3 wn=abs(inverseTransformDirection(normalize(vNormal),viewMatrix));
 vec2 grainUV=wn.y>max(wn.x,wn.z)?p.xz:(wn.z>wn.x?p.xy:p.zy);
 vec3 noiseTex=texture2D(weave,grainUV*4.35).rgb;
 float detail=pixelStripe(gl_FragCoord.xy)-.5;
 float intensity=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b));
 float fabric=step(.011,p.z)*step(-.751,p.y)*step(p.y,.08)*step(.034,intensity);
 float metal=smoothstep(.19,.342,intensity);
 float pigment=(1.-smoothstep(.108,.20,intensity))*step(diffuseColor.r,diffuseColor.b);
 vec3 tone=mix(vec3(1.),cabinColour,pigment);
 vec3 diffuseBase=diffuseColor.rgb;
 diffuseColor.rgb=mix(diffuseBase,dot(diffuseBase,vec3(.236,.686,.078))*tone,pigment*.66);
 diffuseColor.rgb*=.965+(noiseTex.r-.5)*.21+(noiseTex.g-.5)*fabric*.46+detail*(.084+.092*fabric);
 `,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <metalnessmap_fragment>",
      `
 #include <metalnessmap_fragment>
 metalnessFactor=mix(.067,.62,metal);
 roughnessFactor=clamp(.59-.24*metal+.24*fabric+.11*detail,.21,.94);
 `,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
 float sun=perspectiveSun(p);
 float bounce=.52+.48*smoothstep(-1.039,.109,p.y);
 float sill=1.-.21*exp(-13.*abs(p.y+.33));
 float recess=1.-.31*exp(-30.*abs(p.z+.74))*smoothstep(.2,.7,-p.y);
 float lower=1.-.26*step(-.514,p.z)*(1.-smoothstep(-.759,-.645,p.y));
 float shade=sill*bounce*recess*lower;
 float wells=smoothstep(.43,.54,-p.y)*smoothstep(.27,.57,-p.z);
 float hoodShadow=(1.-smoothstep(.015,.079,abs(p.y+.247)))*smoothstep(.46,.78,-p.z);
 float strap=exp(-18.*abs(p.z-.057))*smoothstep(.021,.18,p.z);
 shade*=1.-.116*wells-.22*hoodShadow-.146*strap;
 vec3 worldNormal=inverseTransformDirection(normal,viewMatrix);
 float skyLight=.5+.5*worldNormal.y;
 float nDotL=max(0.,dot(worldNormal,keyDirection));
 vec3 direct=vec3(1.,.839,.647)*nDotL*sun*1.87;
 vec3 edge=vec3(.431,.648,.758)*pow(1.-abs(dot(normalize(vViewPosition),normal)),3.1);
 vec3 fill=vec3(.918,.716,.53)*dome*.74+vec3(.425,.558,.688)*skyLight*.39;
 float footGlow=exp(-length((p-vec3(-.215,-.862,-.706))*vec3(4.5,6.,6.)))*.54;
 float stickGlow=exp(-length((p-vec3(-.778,-.48,-.394))*vec3(5.,7.,5.)))*.59;
 float warmth=(footGlow+stickGlow)*power;
 outgoingLight=(outgoingLight*(.759+.52*sun)+diffuseColor.rgb*(fill+direct+vec3(2.44,.93,.215)*warmth))*shade;
 outgoingLight+=vec3(.064,.026,.004)*warmth;
 outgoingLight+=edge*(.024+.05*metal+.043*sun)*shade;
 outgoingLight+=vec3(detail*.002);
 #include <opaque_fragment>
 `,
    );
  };
}
function instrumentShader(material, state) {
  material.customProgramCacheKey = () => "cockpit-instrument-v1";
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, state);
    shader.fragmentShader =
      `
 uniform sampler2D weave;
 uniform vec3 cabinColour;
 uniform vec3 keyDirection;
 uniform float dome;
 uniform float power;
 ` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
 vec2 uvP=vMapUv;
 vec3 m=texture2D(weave,uvP*vec2(5.,1.5)).rgb;
 float hi=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
 float lacquer=(1.-smoothstep(.18,.35,hi))*smoothstep(.017,.061,hi);
 vec3 pigment=dot(outgoingLight,vec3(.214,.717,.069))*cabinColour;
 outgoingLight=mix(outgoingLight,pigment,lacquer*.53);
 outgoingLight*=.977+lacquer*((m.r-.5)*.26+.09*dome);
 float reflection=pow(max(0.,1.-1.51*abs(uvP.x-uvP.y*.29+.13*keyDirection.x)),4.);
 float acrylic=step(.134,uvP.x)*step(uvP.x,.858)*step(uvP.y,.688);
 float skew=uvP.x+.157*uvP.y;
 float stripe=smoothstep(.14,.16,skew)*(1.-smoothstep(.37,.39,skew));
 outgoingLight+=vec3(.63,.794,.94)*(.015*stripe+.008*reflection)*acrylic;
 float underLip=1.-smoothstep(.773,.957,uvP.y);
 outgoingLight*=1.-.13*(1.-underLip)*lacquer;
 outgoingLight+=vec3(.694,.841,1.)*(.012+.006*power)*reflection;
 #include <opaque_fragment>
 `,
    );
  };
}
export function deckFinish(world) {
  const state = {
    weave: { value: grainTile() },
    keyDirection: { value: V() },
    cabinColour: { value: V() },
    power: { value: 1 },
    dome: { value: 0 },
  };
  const visited = new Set();
  world.traverse((o) => {
    if (!o.isMesh || visited.has(o.material)) return;
    visited.add(o.material);
    if (o.material.vertexColors && o.material.isMeshStandardMaterial)
      surfaceShader(o.material, state);
    if (o.material.map && o.material.userData.avionics)
      instrumentShader(o.material, state);
  });
  return (f, light) => {
    state.keyDirection.value
      .copy(seaLevelSun)
      .applyAxisAngle(V(0, 1, 0), f.h)
      .applyAxisAngle(V(1, 0, 0), -f.pitch)
      .applyAxisAngle(V(0, 0, 1), f.bank);
    light.position.copy(state.keyDirection.value);
    const c = plateColours[f.a.i] || plateColours[0];
    state.cabinColour.value.set(c.r, c.g, c.b).multiplyScalar(2.47);
    state.power.value = Number(f.systems.bus);
    state.dome.value = Number(f.systems.bus && f.systems.flood);
  };
}
