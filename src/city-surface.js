import * as T from "three";
import { cityShadow, shadowSheet } from "./city-light.js";
import roadDetail from "../data/city-roads.png";
import bay from "../data/city-aerial-bay.jpg";
import gate from "../data/city-aerial-gate.jpg";
import airport from "../data/city-airport.jpg";
import valley from "../data/city-valley.jpg";
import financial from "../data/city-dt.jpg";
import peninsula from "../data/city-sfwest.jpg";

// Unmodified natural-colour orthoimagery, courtesy of USGS and USDA.
// The National Map: Orthoimagery. January 09, 2025. See CITY.md.
export function aerialLayers() {
  const loader = new T.TextureLoader();
  const textures = { shadeAtlas: { value: shadowSheet() } };
  for (const [name, url] of Object.entries({
    roadDetail,
    bay,
    gate,
    airport,
    valley,
    financial,
    peninsula,
  })) {
    const value = loader.load(url);
    value.anisotropy = 4;
    textures[name] = { value };
  }
  return textures;
}

export const terrainSurface = `
${cityShadow}
uniform sampler2D streets,sjStreets,coreMap,park,roadDetail;
uniform sampler2D bay,gate,airport,valley,financial,peninsula;
float edgeFade(vec2 uv){
 vec2 edge=min(uv,1.-uv);return smoothstep(0.,.045,min(edge.x,edge.y));
}
vec3 photo(vec3 previous, sampler2D layer, vec2 uv){
 float coverage=edgeFade(uv);
 if(coverage==0.)return previous;
 vec3 pixel=texture2D(layer,vec2(uv.x,1.-uv.y)).rgb;
 float lum=dot(pixel,vec3(.23,.61,.16));
 float valid=smoothstep(.025,.085,lum)*(1.-smoothstep(.96,1.,lum));
 return mix(previous,pixel,coverage*valid);
}
vec3 terrain(vec2 p, vec3 normal){
 float n=cloud(p*.0025);
 vec3 c=mix(vec3(.17,.28,.16),vec3(.67,.58,.33),smoothstep(.21,.84,n));
 float light=max(0.,dot(normal,sun));
 c*=.58+.64*light;
 bool sj=p.x>23000.;
 vec2 uv=sj?((p-vec2(23000.,14500.))/36864.):(p+vec2(15000.,35000.))/vec2(20480.,40960.);
 float road=0.;
 if(edgeFade(uv)>0.){
  road=sj?texture2D(sjStreets,vec2(uv.x,1.-uv.y)).r:texture2D(streets,vec2(uv.x,1.-uv.y)).r;
  c=mix(c,vec3(.61,.575,.555)-.32*road+noise2(p*.012)*.135,smoothstep(.018,.42,road));
 }
 c=photo(c,bay,(p+vec2(28000.,42000.))/88000.);
 c=photo(c,peninsula,(p+vec2(15000.,24000.))/18000.);
 c=photo(c,valley,(p-vec2(22000.,16000.))/35500.);
 c=photo(c,airport,(p+vec2(9000.,6500.))/14500.);
 c=photo(c,financial,(p+vec2(6200.,22300.))/6500.);
 c=photo(c,gate,(p+vec2(11800.,25300.))/7200.);
 vec2 core=(p+vec2(5500.,21500.))/5000.;
 if(edgeFade(core)>.001)c=mix(c,texture2D(coreMap,vec2(core.x,1.-core.y)).rgb,.35*edgeFade(core));
 if(edgeFade(core)>.001){
   float lane=texture2D(roadDetail,vec2(core.x,1.-core.y)).r;
   vec3 asphalt=vec3(.104,.111,.124)+lane*.72;
   float emphasis=.84*(1.-smoothstep(1750.,5100.,length(v-cameraPosition)));
   c=mix(c,asphalt,edgeFade(core)*smoothstep(.04,.24,lane)*emphasis);
 }
 vec2 puv=(p+vec2(11500.,23800.))/5000.;
 if(edgeFade(puv)>.001)c=mix(c,texture2D(park,vec2(puv.x,1.-puv.y)).rgb,.08*edgeFade(puv));
 c=mix(vec3(dot(c,vec3(.24,.56,.2))),c,1.20);
 c=c*(.76+.37*light);
 c+=.08*(noise2(p*.22)-.5);
 float visible=visibility(v);
 c*=mix(vec3(.5,.57,.65),vec3(1.),visible);
 c=(c-.38)*1.08+.38;
 return c;
}
float segment(vec2 p,vec2 a,vec2 b){
 vec2 v=p-a,t=b-a;
 return length(v-t*clamp(dot(v,t)/dot(t,t),0.,1.));
}
vec3 bridgeLight(vec2 p,vec3 sea,vec2 slope,vec3 ray,vec2 a,vec2 b,float h,float tower,float span,bool gate){
 vec2 axis=normalize(b-a);
 vec2 shadow=vec2(1.02,.75);
 vec2 mid=(a+b)*.5;
 float deck=1.-smoothstep(10.,19.,segment(p,a-shadow*h,b-shadow*h));
 float towerShade=0.;
 vec2 refl=p+ray.xz*h/max(.07,-ray.y)+slope*145.;
 float bridge=1.-smoothstep(5.,27.,segment(refl,a,b));
 float light=0.;
 for(int i=0;i<2;i++){
   vec2 base=mid+axis*(float(i)-.5)*span;
   vec2 side=vec2(-axis.y,axis.x)*13.;
   float t=clamp(dot(base-p,ray.xz)/max(.01,dot(ray.xz,ray.xz)),0.,tower/max(.05,-ray.y));
   vec2 pier=p+ray.xz*t+slope*120.;
   light=max(light,1.-smoothstep(1.,9.,min(length(pier-base+side),length(pier-base-side))));
   towerShade=max(towerShade,1.-smoothstep(3.,10.,min(segment(p,base+side,base+side-shadow*tower),segment(p,base-side,base-side-shadow*tower))));
 }
 sea=mix(sea,gate?vec3(.41,.18,.11):vec3(.16,.21,.24),clamp(.4*light+.27*bridge,0.,.45));
 return sea*(1.-.31*max(deck,towerShade));
}
vec3 water(vec2 p,vec3 ray,float dist){
 vec2 wind=vec2(.83,.34)*time;
 float tide=noise2(p*.0017+wind*.011);
 float wave=noise2(p*vec2(.028,.103)+wind*.18)+noise2(p*vec2(.045,.011)-wind*.11);
 float foam=(noise2(p*vec2(.15,.46)+wind*.26)-.5)*(1.-smoothstep(1300.,5800.,dist));
 float chop=clamp(.45+1.8*tide,0.,1.);
 vec2 slope=vec2(foam*.04+(wave-1.)*.04,foam*.07+(wave-1.)*.09)*chop;
 vec3 reflection=reflect(ray,normalize(vec3(slope.x,1.,slope.y)));
 float fresnel=.024+.976*pow(1.-abs(ray.y),4.6);
 float glint=pow(max(0.,dot(reflection,sun)),540.);
 float shore=1.-smoothstep(-.07,5.,-el);
 vec3 sea=mix(vec3(.042,.207,.274),vec3(.135,.408,.428),clamp(.14+tide*.32+wave*.098,0.,1.));
 sea=mix(sea,vec3(.18,.49,.451),shore*.27);
 vec3 skyLight=mix(horizon(reflection),vec3(.17,.44,.67),smoothstep(0.,.54,reflection.y));
 sea=mix(sea,skyLight,.12+fresnel*.58);
 sea+=vec3(1.,.88,.65)*glint*.98;
 float surf=smoothstep(.76,1.24,shore+foam*.39+max(0.,tide-.35)*.32);
 sea+=vec3(.31,.4,.39)*surf*(.22+.17*(wave-.5));
 if(distance(p,vec2(-9079.,-21844.))<1800.)sea=bridgeLight(p,sea,slope,ray,vec2(-8959.,-20878.),vec2(-9199.,-22810.),76.,227.,1280.,true);
 if(distance(p,vec2(-313.,-19709.))<2400.){
 sea=bridgeLight(p,sea,slope,ray,vec2(-1392.,-18443.),vec2(-313.,-19709.),68.,160.,704.,false);
 sea=bridgeLight(p,sea,slope,ray,vec2(-313.,-19709.),vec2(766.,-20976.),68.,160.,704.,false);
 }
 return sea;
}
void main(){
 #include <logdepthbuf_fragment>
 vec3 d=normalize(v-cameraPosition);
 float dist=length(v-cameraPosition);
 vec2 p=v.xz;
 vec3 normal=normalize(cross(dFdx(v),dFdy(v)));
 if(normal.y<0.)normal=-normal;
 vec3 c=el>.17?terrain(p,normal):water(p,d,dist);
 float haze=1.-exp(-dist/(31500.+cameraPosition.y*3.2));
 gl_FragColor=vec4(mix(c,horizon(d),haze),1.);
}`;
