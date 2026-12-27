import { evening, darkness } from "./time-of-day.js";
import * as T from "three";
import { cityShadow, shadowSheet } from "./city-light.js";

// All sizes are metric. The shader filters narrow façade details as the
// aircraft climbs; large running bonds and roof seams use the same world scale.
export function blockMaterial() {
  return new T.ShaderMaterial({
    uniforms: { evening, darkness, shadeAtlas: { value: shadowSheet() } },
    side: T.DoubleSide,
    vertexShader: `
 #include <common>
 #include <logdepthbuf_pars_vertex>
 attribute vec4 panel;
 attribute vec4 block;
 attribute float accent;
 varying vec3 P;
 varying vec4 surface,properties;
 varying float tone;
 void main(){
   P=position;surface=panel;properties=block;tone=accent;
   vec3 p=position;vec2 d=p.xz-cameraPosition.xz;
   p.y-=dot(d,d)/12742000.;
   gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   #include <logdepthbuf_vertex>
 }`,
    fragmentShader: `
 uniform float evening,darkness;
 #include <logdepthbuf_pars_fragment>
 varying vec3 P;
 varying vec4 surface,properties;
 varying float tone;
 ${cityShadow}
 float hash(vec2 q){
  vec3 s=fract(q.xyx*vec3(.1031,.1030,.0973));
  s+=dot(s,s.yzx+33.33);return fract((s.x+s.y)*s.z);
 }
 float line(float x,float size){
  float aa=max(.001,fwidth(x)*.54);
  float dist=abs(fract(x+.5)-.5);
  return (1.-smoothstep(max(0.,size-aa),size+aa,dist))*min(1.,size/aa);
 }
 float inset(vec2 uv,vec2 size){
   vec2 aa=clamp(.65*fwidth(uv),vec2(.001),vec2(.48));
   vec2 panel=1.-smoothstep(size-aa,size+aa,abs(fract(uv)-.5));
   return panel.x*panel.y;
 }
 vec3 cladding(float family,float id){
  vec3 warm=mix(vec3(.71,.62,.51),vec3(.93,.883,.761),id);
  vec3 cool=mix(vec3(.46,.54,.58),vec3(.796,.849,.825),id);
  if(family<.5)return mix(warm,cool,step(.46,fract(id*11.3)));
  if(family<1.5)return mix(mix(vec3(.66,.53,.44),vec3(.877,.819,.754),id),vec3(.667,.724,.644),step(.74,fract(id*21.21)));
  if(family<2.5)return mix(vec3(.49,.312,.25),vec3(.796,.588,.486),id);
  if(family<3.5)return mix(vec3(.444,.485,.518),vec3(.838,.841,.81),id);
  if(family<4.5)return mix(vec3(.286,.397,.481),vec3(.652,.746,.801),id);
  if(family<5.5)return mix(vec3(.523,.507,.449),vec3(.737,.749,.739),id);
  if(family<6.5)return mix(vec3(.647,.543,.409),vec3(.966,.86,.673),id);
  return mix(vec3(.537,.509,.473),vec3(.821,.778,.713),id);
 }
 vec3 windows(float family,float h,float id,vec3 n,vec3 V){
   float L=surface.z;
   float home=1.-step(1.52,family);
   float steel=step(3.5,family)*(1.-step(4.5,family));
   float stone=step(1.5,family)*(1.-step(3.5,family));
   float warehouse=step(4.5,family)*(1.-step(5.5,family));
   float campus=step(5.5,family)*(1.-step(6.5,family));
   float depth=clamp(surface.y/h,0.,1.);
   float pitch=mix(2.95,3.83,step(18.,h))+.61*fract(id*16.);
   float floors=max(1.,floor(h/pitch+.42));
   float bays=max(1.,floor(L/(2.3+1.18*fract(id*81.)-.53*steel)+.38));
   vec2 uv=surface.xy*vec2(bays/L,floors/h);
   vec2 q=fract(uv);
   float w=fract(81.*id);
   vec2 pane=mix(vec2(.241+.082*w,.259+.055*fract(56.*id)),vec2(.451,.431),steel);
   pane.x+=campus*.051;
   float detail=1.-smoothstep(.38,1.34,max(fwidth(uv.x),fwidth(uv.y)));
   vec3 base=cladding(family,id);
   float ledge=line(uv.y, .034);
   float coarse=line(uv.x,.037);
   if(family<.5) base*=1.-.179*line(surface.y/.235,.066);
   if(family>1.5&&family<2.5){
     float bond=line(surface.y/.105,.067)+line(surface.x/.273+.5*mod(floor(surface.y/.105),2.),.021);
     base+=bond*.061;
   }
   base*=1.-.217*ledge-.09*coarse;
   vec3 refl=reflect(-V,n);
   float sky=smoothstep(-.42,.22,refl.y);
   float edge=pow(1.-clamp(dot(n,V),0.,1.),3.);
   float random=hash(floor(uv)+id*73.);
   float band=hash(vec2(floor(uv.y),id*89.));
   float glint=pow(max(0.,dot(refl,normalize(vec3(.674,.59,.42)))),47.);
   vec3 glass=mix(vec3(.179,.237,.262),vec3(.51,.667,.766),sky+.25*edge);
   glass*=.817+(.296*band+.257*random)*detail;
   float towerFace=step(33.,h);
   float skyline=smoothstep(.2,.92,1.-depth)*(.16+.42*id);
   glass=mix(glass,mix(vec3(.298,.427,.514),vec3(.62,.752,.827),id),skyline*towerFace);
   glass+=.041*steel*vec3(.64,.91,1.);
   float trimBand=step(.5,family)*step(.14,w)*(.31*line(uv.y/4.,.032)+.48*line(uv.y/floors-.136,.008));
   base=mix(base,base*1.267,trimBand);
   float pilaster=line(uv.x/2.,.042)*stone;
   base=mix(base,base*1.18,pilaster);
   base*=1.-.12*line(uv.x/2.-.026,.015)*stone;

   glass=mix(glass,vec3(.747,.706,.642),step(.793,random)*step(q.y,.31+.49*fract(91.*random))*.46*detail);
   glass+=glint*.48;
   float border=inset(uv,pane+.051);
   float inside=inset(uv,pane);
   float masonry=1.-steel;
   float room=step(1.36,L)*(1.-step(.96,depth));
   float sill=line(uv.y-(.5+pane.y),.036);
   float central=line(uv.x-.5,.012)*step(.45,fract(id*7.));
   float spandrel=1.-smoothstep(.035,.064,abs(fract(uv.y*.333)-.5));
   glass=mix(glass,base*.71,central*detail);
   base=mix(base,base*.66,border*room*detail);
   base=mix(base,cladding(family,id)*1.13,sill*room*(.79-.53*steel)*detail);
   float mask=mix(.211+.49*steel,inside,detail)*room;
   vec3 facade=mix(base,glass,mask);
   float storefront=step(.4,h/14.)*step(floors-1.,floor(uv.y));
   facade=mix(facade,vec3(.16,.22,.25),storefront*inset(uv,vec2(.418,.354))*.65);
   facade*=1.-.12*spandrel*stone*detail;
   float plinth=smoothstep(.882,.998,depth);
   facade*=1.024-.156*depth-.142*plinth;
   facade+=.079*steel*line(uv.x,.036)*detail;
   facade+=.07*line(uv.y/floors-.058,.01)*step(15.,h);
   if(family<1.5){
     float garage=step(1.69,bays)*step(floors-1.,floor(uv.y))*step(floor(uv.x),.5);
     facade=mix(facade,cladding(family,id)*(.719-.19*line(uv.y*7.,.043)),garage*inset(uv,vec2(.465,.411)));
     facade=mix(facade,vec3(.817,.812,.716),line(uv.y,.046)*detail*.47);
   }
   facade*=1.-properties.w*(.079+.312*depth);
   facade*=1.-.134*(1.-smoothstep(.048,.293,surface.y))*detail;
   return facade;
 }
 vec3 roof(float type,float h,float family,float id,vec3 n){
   vec2 uv=surface.xy;
   float aa=max(fwidth(uv.x),fwidth(uv.y));
   float detail=1.-smoothstep(.5,2.5,aa);
   float grit=hash(floor(P.xz*1.75));
   if(type<2.5){
    float luminance=mod(floor(tone+.25),64.)/62.;
    bool warm=tone>63.;
    vec3 color=warm?mix(vec3(.469,.246,.18),vec3(.797,.482,.33),id):
      mix(vec3(.245,.259,.257),vec3(.562,.528,.491),id);
    if(type<1.5){
      color=mix(color,mix(vec3(.366,.367,.354),vec3(.879,.856,.819),fract(id*76.)),.638);
      float seam=line(uv.y/3.6,.023)+line(uv.x/7.2,.012);
      color*=1.-.083*seam;
      if(h>36.)color*=1.08;
      color*=1.-(.122*line(uv.y/2.47,.014)+.13*line(uv.x/6.6,.009));
    }else{
      color*=1.-.14*line(uv.y/.354,.056)-.09*line(uv.x/.538,.041);
      float cap=1.-smoothstep(.104,.37+aa,abs(uv.y));
      color=mix(color,color*1.33,cap*detail);
    }
    color=mix(color,vec3(.049+luminance,.051+luminance,.049+luminance),warm?.21:.48);
    return color*(1.+.091*(grit-.5)*detail-.106*properties.w);
   }
   vec3 b=type<3.5?vec3(.425,.405,.374):vec3(.685,.685,.651);
   if(type>4.5&&type<5.5){
     if(tone>.5){
       float fan=length(uv-.5);
       b=mix(vec3(.134,.155,.159),b,smoothstep(.303,.39,fan));
       b+=.121*line(fan*11.,.14);
     }else b*=.55+line(uv.y*7.,.072)*.29;
   }
   if(type>5.5&&type<6.5)b=vec3(.246,.323,.397)+.15*line(uv.x*4.,.041)+.076*line(uv.y*3.,.046);
   if(type>6.5)b=mix(vec3(.368,.366,.331),vec3(.84,.836,.796),tone);
   return b;
 }
 void main(){
  #include <logdepthbuf_fragment>
  vec3 V=normalize(cameraPosition-P);
  vec3 n=normalize(cross(dFdx(P),dFdy(P)));
  if(dot(n,V)<0.)n=-n;
  float h=properties.z,seed=properties.y,family=properties.x;
  float id=fract(seed*.6180339);
  float type=surface.w;
  vec3 col=type<.5?windows(family,h,id,n,V):roof(type,h,family,id,n);
  float lit=clamp(dot(n,normalize(vec3(.67,.571,.42))),0.,1.);
  float vis=visibility(P);
  vec3 sky=vec3(.664,.729,.811)*(.833+.12*max(0.,n.y));
  vec3 direct=vec3(.623,.579,.514)*lit;
  col*=sky+direct*(.126+.874*vis);
  float d=length(P-cameraPosition);
  float fog=1.-exp(-d/15800.);
  vec3 c=mix(clamp(col,vec3(.054),vec3(.977)),vec3(.781,.858,.894),fog);
  if(evening+darkness>.01){
   c=mix(c,c*vec3(.915,.582,.452)+vec3(.084,.053,.085),evening);
   c=mix(c,c*vec3(.115,.173,.267),darkness);
   if(type<.5){
    vec2 pane=surface.xy/vec2(3.04,3.39);
    vec2 cell=abs(fract(pane)-.5);
    float variation=hash(floor(pane)+id*61.);
    float detail=1.-smoothstep(.19,.93,max(fwidth(pane.x),fwidth(pane.y)));
    float lit=step(.64,variation)*(1.-smoothstep(.235,.36,cell.y))*(1.-smoothstep(.24,.34,cell.x));
    vec3 warm=mix(vec3(1.,.693,.32),vec3(.67,.824,1.),step(.893,variation));
    c+=warm*mix(.049,lit,detail)*(.79*darkness+.38*evening)*(1.-fog)*(.42+.54*fract(id*61.));
   }
  }
  gl_FragColor=vec4(c,1.);
 }`,
  });
}
