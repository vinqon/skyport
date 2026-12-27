import { valleyShader } from "./yosemite.js";
import { mountainMapShader } from "./sierra-imagery.js";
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
uniform sampler2D airportInset,roadDetail;
uniform float insetZoom;
uniform vec4 airframe,orientation;
// Directional footprint when low over terrain. Pavement uses the light's
// mesh-based shadow instead. Blend out as diffuse skylight takes over.
float flyingShadow(vec3 ground){
  if(airframe.w<1.)return 1.;
  float alt=airframe.z-ground.y;
  if(alt<0.||alt>260.)return 1.;
  vec2 vec=ground.xz-airframe.xy+vec2(1.01786,.75)*alt;
  if(dot(vec,vec)>11000.)return 1.;
  float along=dot(vec,orientation.xy)/airframe.w;
  float side=abs(dot(vec,vec2(-orientation.y,orientation.x)))/(orientation.z*max(.25,orientation.w));
  float fuzz=.006+alt*.00076;
  float body=length(vec2(side*.44,along*.085))-.043;
  float wing=max(abs(along+.16*side)-(.11-.088*side),side-1.);
  float tail=max(abs(along+.359+.23*side)-.053,side-.36);
  float shade=(1.-smoothstep(-fuzz,fuzz,min(body,min(wing,tail))))*(1.-smoothstep(8.,246.,alt));
  return 1.-shade*.42;
}
uniform vec4 insetFrame;
uniform sampler2D westPhoto,cityDetail;
uniform vec4 detailBox;
uniform float detailZoom;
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
${mountainMapShader}
${valleyShader}
vec3 terrain(vec2 p, vec3 normal){
 float n=cloud(p*.0025);
 vec3 c=mix(vec3(.17,.28,.16),vec3(.67,.58,.33),smoothstep(.21,.84,n));
 float light=max(0.,dot(normal,sun));
 c*=.58+.64*light;
 c=photo(c,westPhoto,(p+vec2(95000.,148000.))/286000.);
 c=mountainImage(c,p);
 c=inlandPhoto(c,p);
 c=photo(c,valley,(p-vec2(22000.,16000.))/35500.);
 vec2 mapPos=p;
 if(detailZoom>0.){
   float phi=radians(37.62-p.y/111000.);
   mapPos=vec2((p.x/88250.+57.625)/360.,.5-log(tan(.7853981634+phi*.5))*.1591549431)*detailZoom;
 }
 c=photo(c,cityDetail,(mapPos-detailBox.xy)/detailBox.zw);
 if(southMode>2.5)c=photo(c,financial,(mercator(p)*65536.-stadiumFrame.xy)/stadiumFrame.zw);
 c=photo(c,airport,(p+vec2(9000.,6500.))/14500.);
 if(southMode<1.5)c=photo(c,financial,(p+vec2(6200.,22300.))/6500.);
 if(southMode<.5)c=photo(c,gate,(p+vec2(11800.,25300.))/7200.);
 vec2 insetPos=p;
 if(insetZoom>0.){
   float phi=radians(37.62-p.y/111000.);
   insetPos=vec2((p.x/88250.+57.625)/360.,.5-log(tan(.7853981634+phi*.5))*.1591549431)*insetZoom;
 }
 vec2 insetUV=(insetPos-insetFrame.xy)/insetFrame.zw;
 vec2 border=min(insetUV,1.-insetUV);
 if(min(border.x,border.y)>0.) c=mix(c,photo(c,airportInset,insetUV),smoothstep(.005,.13,min(border.x,border.y)));
 vec2 core=(p+vec2(5500.,21500.))/5000.;
 if(edgeFade(core)>.001){
   float lane=texture2D(roadDetail,vec2(core.x,1.-core.y)).r;
   vec3 asphalt=vec3(.104,.111,.124)+lane*.72;
   float emphasis=.84*(1.-smoothstep(1750.,5100.,length(v-cameraPosition)));
   c=mix(c,asphalt,edgeFade(core)*smoothstep(.04,.24,lane)*emphasis);
 }
 c=mix(vec3(dot(c,vec3(.24,.56,.2))),c,1.20);
 c=c*(.76+.37*light);
 c+=.08*(noise2(p*.22)-.5);
 if((p.x>116000.&&p.y< -97000.)||(p.x>186000.&&p.y<80000.)){
  float alpine=smoothstep(1000.,1920.,el);
  float spurs=cloud(p*.014);
  float rock=clamp((1.-normal.y)*2.9+spurs*.45-.24,0.,1.);
  float grain=noise2(p*.17)-.5;
  vec3 granite=vec3(.48,.465,.424)+grain*.215+.25*(spurs-.5);
  c=mix(c,granite*(.62+.63*light),alpine*rock*.47);
  if(p.x>229000.&&p.y> -29000.&&p.y< -2300.){
    vec2 striation=vec2((p.x*.51+p.y*.87),v.y*.22);
    float cracks=cloud(striation*.026)+.53*noise2(striation*.188);
    float gash=smoothstep(.83,.99,cracks);
    vec3 weathered=vec3(.58,.548,.513)*(.61+.65*light)+.19*(cracks-.71)+.15*grain-vec3(.18)*gash;
    float cliff=1.-smoothstep(.51,.84,normal.y);
    vec2 streak=vec2((p.x*.25+p.y*.68)+21.*spurs,v.y*.092);
    float bands=cloud(streak*.046)+.31*noise2(streak*.51);
    weathered+=vec3(.04,.056,.075)+.185*(bands-.65);
    weathered*=1.-.33*smoothstep(.714,.98,bands);
    c=mix(c,weathered,.72*cliff);
    float cover=smoothstep(.51,.85,normal.y)*(1.-smoothstep(2020.,2710.,v.y));
    c=mix(c,vec3(.21,.27,.16)*(.42+light*.64+spurs*.5+grain*.64),cover*.58);
    c=mix(c,vec3(.457,.603,.762),.23*smoothstep(1600.,8700.,length(v-cameraPosition)));

  }
  float grove=smoothstep(.015,.082,c.g-c.r);
  c*=1.+grove*.54*grain+.26*(noise2(p*.04)-.5);
  float snow=smoothstep(2750.,3150.,el-230.*normal.z+510.*(spurs-.5));
  c=mix(c,vec3(.823,.872,.922)*(.79+.28*light),snow*(1.-.57*rock)*.79);
 }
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
 // Blend shallow and offshore tones by actual distance to mapped land
 // rather than DEM depth, which jumps at the source tile boundaries.
 float proximity=0.;
 for(int k=0;k<6;k++){
   float a=float(k)*1.0472;
   vec2 dir=vec2(cos(a),sin(a));
   proximity+=landAt(p+dir*230.,el)*.16+landAt(p+dir*830.,el)*.10;
 }
 float shore=clamp(proximity+.12*tide,0.,1.);
 vec3 sea=mix(vec3(.042,.207,.274),vec3(.135,.408,.428),clamp(.14+tide*.32+wave*.098,0.,1.));
 sea=mix(sea,vec3(.18,.49,.451),shore*.37);
 if(p.x>30000.&&p.y<0.)sea=mix(sea,vec3(.139,.312,.272)+wave*.024,.51);

 if(el>1150.&&p.x>158000.&&p.y< -127000.){
   float line=1.-landAt(p,el);
   float bank=0.;
   for(int i=0;i<4;i++){
    vec2 v0=vec2(cos(1.5707963*float(i)),sin(1.5707963*float(i)));
    bank+=.16*landAt(p+v0*(35.+wave*14.),el);
    bank+=.072*landAt(p+v0*(108.+tide*53.),el);
   }
   vec3 deep=mix(vec3(.012,.091,.219),vec3(.046,.232,.355),.13+.29*tide+.087*wave);
   sea=mix(deep,vec3(.086,.424,.461),bank*.87*line);
   fresnel*=.60;
   float shadow=landAt(p+vec2(28.,21.)+slope*82.,el)*.44+landAt(p+vec2(101.,73.)+slope*139.,el)*.22;
   sea*=1.-shadow;
   shore=0.;
 }
 if(el>550.&&p.x>186000.&&p.y> -60000.){
   sea=vec3(.057,.154,.143)+.031*wave;
   fresnel*=.16;shore=0.;
 }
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
 float land=landAt(p,el);
 if(distance(p,vec2(200707.,-148067.))<112.)land=0.;
 vec3 c;
 if(land>.91)c=terrain(p,normal);
 else if(land<.09)c=water(p,d,dist);
 else{
   float noise=noise2(p*.12)-.5;
   float border=land+noise*.12;
   c=mix(water(p,d,dist),terrain(p,normal),smoothstep(.435,.57,border));
   c+=vec3(.075,.09,.085)*smoothstep(.41,.485,border)*(1.-smoothstep(.49,.54,border));
 }
 c*=flyingShadow(v)*sunTransmission(v);
 gl_FragColor=vec4(cloudsOver(distanceLight(c,d,dist,v.y),d,dist),1.);
}`;
