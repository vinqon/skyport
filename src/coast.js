import coastFeatures from "../data/coast-landmarks.json";
import * as T from "three";
import { readTiles } from "./city-tile-cache.js";
import groups from "../data/coast-imagery.json";
import central from "../data/coast-central.bin";
import sur from "../data/coast-sur.bin";
import bixby from "../data/coast-bixby.bin";
import morro from "../data/coast-morro.bin";
import slo from "../data/coast-slo.bin";
import smx from "../data/coast-smx.bin";
const sources = { central, sur, bixby, morro, slo, smx };
const maps = groups.map(([name, L, left, top, cols, rows, x, z, X, Z]) => ({
  name,
  L,
  left,
  top,
  cols,
  rows,
  x,
  z,
  w: X - x,
  h: Z - z,
  source: sources[name],
}));
export const coastalCities = maps.slice(1, 4);

// Reuse the two far-away Bay Area textures in the coastal corridor.
export function coastalPhotos(uniforms) {
  const airport = uniforms.airport.value,
    valley = uniforms.valley.value;
  const [base, , , , arch, rock] = maps.map((m) => ({ ...m }));
  uniforms.coastBase = {
    value: new T.Vector4(base.left, base.top, base.cols, base.rows),
  };
  const detail = (uniforms.coastInset = { value: new T.Vector4() });
  const mode = (uniforms.coastMode = { value: 0 });
  let current = null;
  return (camera) => {
    const { x, z } = camera.position;
    const active = z > 87000 && x < 280000;
    const local = z < 198000 ? arch : rock;
    if (active) {
      for (const item of [base, local]) {
        if (item.loading) continue;
        item.loading = readTiles(item, item.source)
          .then((map) => {
            item.map = map;
          })
          .catch((err) => console.warn("Coastal map unavailable", err));
      }
    }
    if (current && (!active || current !== local)) {
      current.map.dispose();
      current = null;
    }
    if (active && local.map) {
      detail.value.set(local.left, local.top, local.cols, local.rows);
      current = local;
    }
    uniforms.airport.value = active && base.map ? base.map : airport;
    uniforms.valley.value = current ? local.map : valley;
    mode.value = active && base.map ? (current ? 2 ** local.L : 1) : 0;
  };
}
// Derive the local two-lane road from the mapped centreline. Sampling
// it directly on the bluff avoids shearing at the steep road cut.
const roadVectors = [];
for (const [width, points] of coastFeatures.bixby.roads) {
  if (width !== 11) continue;
  for (let i = 1; i < points.length; i++) {
    const [x, z] = points[i - 1],
      [X, Z] = points[i];
    if (
      Math.min(
        Math.hypot(x - 41735, z - 138585),
        Math.hypot(X - 41735, Z - 138585),
      ) > 450
    )
      continue;
    const a = (x - 41735).toFixed(2),
      b = (z - 138585).toFixed(2),
      dx = (X - x).toFixed(2),
      dz = (Z - z).toFixed(2);
    roadVectors.push(
      `{vec2 d=p-vec2(${a},${b}),a=vec2(${dx},${dz});road=min(road,length(d-a*clamp(dot(d,a)/max(1.,dot(a,a)),0.,1.)));}`,
    );
  }
}
export const coastShader = `
uniform float coastMode;
float highway(vec2 p){
 float road=500.;
 ${roadVectors.join("\n")}
 return road;
}
uniform vec4 coastBase,coastInset;
vec3 shoreImage(vec3 c,vec2 p){
 if(coastMode<.5)return c;
 vec2 uv=(mercator(p)*1024.-coastBase.xy)/coastBase.zw;
 vec3 sampled=photo(c,airport,uv);
 return mix(c,sampled,smoothstep(113000.,135000.,p.y));
}
vec3 coastalLand(vec3 color, vec2 p, float y, vec3 normal){
 vec2 local=p-vec2(133022.,249810.);
 bool summit=length(local)<350.&&y>1.;
 bool sur=distance(p,vec2(41740.,138590.))<1680.;
 if(!summit&&!sur)return color;
 vec2 plane=vec2(p.x*.414+p.y*.731,y*.765+p.x*.21);
 float broad=cloud(plane*.13);
 float line=abs(sin(plane.x*.81+plane.y*.32+7.5*broad));
 float grit=noise2(plane*1.54);
 float light=max(.0,dot(normal,sun));
 float shade=.63+.56*light+.34*(broad-.5)+.24*(grit-.5);
 float joint=(1.-smoothstep(0.,.21,line))*(1.-smoothstep(.28,.74,broad));
 vec3 granite=vec3(.493,.468,.425)*shade*(1.-.55*joint);
 float grass=smoothstep(.0,.24,color.g-color.r);
 if(summit){
   float cover=smoothstep(2.,14.,y)*(1.-smoothstep(265.,350.,length(local)));
   float cracks=cloud(vec2((p.y*.83+p.x*.45)*.033,y*.0045));
   vec3 graniteLocal=granite*vec3(1.089,1.048,1.019)*(.73+.56*noise2(p*.047));
   vec2 strat=vec2((p.y-.82*p.x)*.094,(y+.44*p.x+.24*p.y)*.167);
   float plates=cloud(strat+3.21*broad);
   float face=fract(strat.y*.4+.48*plates);
   graniteLocal*=.82+.47*plates-.24*(1.-smoothstep(.04,.21,face));
   graniteLocal+=vec3(.079,.067,.055)*smoothstep(.65,.9,plates);
   graniteLocal*=.72+.52*cracks+.11*noise2(plane*.31);
   graniteLocal=mix(graniteLocal,vec3(.255,.257,.168),smoothstep(.58,.84,cracks)*.63);
   float erosion=cloud(vec2(plane.x*.023,plane.y*.009));
   graniteLocal*=.76+.49*erosion;
   color=mix(color,graniteLocal,.9*cover);
   color*=1.-.22*cover*smoothstep(.6,.77,broad);
 }else{
   float face=.38+.53*(1.-smoothstep(.5,.96,normal.y));
   float rugged=cloud(plane*.037);
   granite*=.84+.46*rugged;
   vec3 shrubs=vec3(.226,.262,.149)*(.55+light*.5+rugged*.5+.83*(grit-.5));
   color=mix(color,shrubs,smoothstep(.462,.662,.5*broad+.50*rugged)*.678);
   color=mix(color,granite,.56*face*(1.-.93*grass));
   color=mix(color,vec3(.35,.39,.16)*shade,.24*grass);
   vec2 facePos=p+vec2(.68,-.59)*y;
   float clump=cloud(facePos*.40+3.5*broad);
   float ledge=cloud(vec2(facePos.x*.27,y*.71));
   color*=.54+.72*clump+.25*ledge;
   color+=.21*(grit-.5)+.22*(broad-.5);
   color=mix(color,vec3(.138,.164,.065)*(.6+grit),smoothstep(.59,.75,clump)*.73);

   vec2 bridge=p-vec2(41753.,138593.);
   vec2 shadow=bridge+vec2(1.012,.75)*(84.-y);
   float width=abs(dot(shadow,vec2(.960,-.28)));
   float span=abs(dot(shadow,vec2(.28,.960)));
   if(length(bridge)<460.){
     float radius=highway(p-vec2(41735.,138585.));
     float centerLine=1.-smoothstep(.06,.23,abs(radius-.16));
     float edgeMark=1.-smoothstep(.09,.31,abs(radius-3.62));
     vec3 street=vec3(.32,.312,.307)+vec3(.23,.17,.025)*centerLine+.36*edgeMark+.08*(grit-.5);
     color=mix(color,street,(1.-smoothstep(3.98,4.46,radius))*(1.-smoothstep(365.,448.,length(bridge))));
   }
   color*=1.-.40*(1.-smoothstep(4.,9.,width))*(1.-smoothstep(72.,109.,span))*smoothstep(0.,8.,84.-y);
 }
 return color;
}
`;
