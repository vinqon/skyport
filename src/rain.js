import * as T from "three";
import { weather } from "./cumulus.js";
export const wetness = { value: 0 };
// Rain is local to the layer below the modelled cloud base. Water beads live
// in windshield coordinates, ahead of the outside view and behind the panel.
export function createRain(renderer, scene, sun, puddles) {
  const quadScene = new T.Scene(),
    flat = new T.Camera();
  const dims = new T.Vector2(),
    glass = new T.Matrix4(),
    rotation = new T.Euler();
  const view = { value: null },
    clock = { value: 0 },
    cockpit = { value: false },
    wipe = { value: 0 },
    speed = { value: 0 };
  const upper = { value: false };
  const uniforms = {
    upper,
    view,
    clock,
    cockpit,
    wipe,
    speed,
    wetness,
    screenSize: { value: dims },
    glass: { value: glass },
  };
  const mat = new T.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    uniforms,
    vertexShader: `
 varying vec2 uv0;
 void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
 uniform sampler2D view;
 uniform float clock,wetness,speed,wipe;
 uniform vec2 screenSize;
 uniform bool cockpit,upper;
 uniform mat4 glass;
 varying vec2 uv0;
 vec3 hash(vec2 p){
   vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
   a+=dot(a,a.yzx+33.33);
   return fract((a.xxy+a.yzz)*a.zyx);
 }
 vec3 beads(vec2 q,float freq,float falling){
    vec2 cell=q*freq;
    float lane=hash(vec2(floor(cell.x),36.)).y;
    cell.y+=falling*clock*(.4+lane*1.74)*(1.-speed*1.6);
    vec2 i=floor(cell),uv=fract(cell);
    vec3 seed=hash(i);
    vec2 center=vec2(.18)+seed.xy*.64;
    float t=fract(clock*(.20+.27*seed.x)+seed.z);
    float life=smoothstep(.0,.08,t)*(1.-smoothstep(.69,1.,t));
    float radius=(.038+.130*seed.z)*life*(1.05-speed*.25);
    vec2 diff=uv-center;
    diff.y*=1.-falling*.43;
    diff.x+=sin(cell.y*5.+seed.x)*.009*falling;
    vec2 n=diff/max(.0001,radius);
    float inside=(1.-smoothstep(.73,1.08,length(n)))*life;
    return vec3(clamp(n,vec2(-1.),vec2(1.))*inside,inside);
 }
 float swept(vec2 glassPoint){

    vec2 q=vec2(.798-abs(glassPoint.x),glassPoint.y+.205);
    if(upper){
      glassPoint*=.908/1.105;
      q=vec2((glassPoint.x<0.?.586:.453)-abs(glassPoint.x),.342-glassPoint.y)/.762;
    }
    float angle=atan(q.y,q.x);
    float radius=length(q);
    float coverage=smoothstep(.215,.257,radius)*(1.-smoothstep(.583,.625,radius));
    coverage*=smoothstep(.006,.14,angle)*(1.-smoothstep(1.48,1.62,angle));
    float phase=acos(clamp(1.-(angle-.114)/.71,-1.,1.));
    float elapsed=min(mod(clock*4.7-phase,6.283185),mod(clock*4.7+phase,6.283185))/4.7;
    return coverage*wipe*(1.-.44*smoothstep(.23,1.25,elapsed));
 }
 void main(){
   vec3 base=texture2D(view,uv0).rgb;
   float t=clock;
   vec2 screen=uv0*screenSize;
   float streaks=0.;
   for(int i=0;i<2;i++){
      vec2 pos=vec2(screen.x+screen.y*.238,screen.y)/(11.+float(i)*8.);
      pos.y+=(t*(31.+float(i)*12.));
      vec3 noise=hash(floor(pos));
      vec2 pt=fract(pos)-.5;
      float line=1.-smoothstep(.0,.087,abs(pt.x-.71*(noise.y-.5)));
      streaks+=line*(1.-smoothstep(.05,.5,abs(pt.y)))*step(.908,noise.z);
   }
   vec3 color=base+vec3(.14,.156,.17)*streaks;
   if(cockpit){
    vec3 dir=(glass*vec4(uv0*2.-1.,1.,1.)).xyz;
    vec2 q=dir.xy*1.105/max(.34,-dir.z);
    float clear=swept(q);
    vec3 water=(beads(q,27.,.89)+beads(q*1.014,66.,0.)*.85+beads(q,119.,0.)*.47)*(1.-clear);
    vec2 bend=vec2(.016,.025)*water.xy;
    vec3 shifted=texture2D(view,uv0+bend).rgb;
    float lobe=clamp(dot(water.xy,vec2(-.64,.91)),0.,1.);
    color=mix(color,shifted*.71+.115,clamp(water.z,0.,1.));
    color+=.46*pow(lobe,2.4)-.23*max(0.,-water.y);
    color+=.042*(1.-clear);
   }
   gl_FragColor=vec4(mix(base,color,wetness),1.);
 }`,
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  quadScene.add(quad);
  let last = -1;
  const mist = new T.Color(0x8e9baa);
  return {
    light(camera, elapsed) {
      const p = camera.position;
      const base = 1590 + 1830 * T.MathUtils.smoothstep(p.x, 143000, 225000);
      const wet =
        weather.value === 3
          ? 1 - T.MathUtils.smoothstep(p.y, base - 230, base + 1250)
          : 0;
      wetness.value = wet;
      puddles(camera, wet, elapsed);
      sun.intensity = 2.36 * (1 - 0.88 * wet);
      scene.environmentIntensity = 0.38 * (1 - 0.45 * wet);
      scene.fog.density = 0.000046 + wet * 0.000285;
      scene.fog.color.set(0xc4dae7).lerp(mist, wet);
    },
    draw(camera, flight, front, look, tilt, elapsed) {
      if (!wetness.value) return;
      const sys = flight?.systems;
      clock.value = flight?.simTime ?? elapsed;
      upper.value = !!flight && flight.a.i >= 3;
      speed.value = Math.min(1, (flight?.speed || 0) / 85);
      cockpit.value = !!flight && front;
      if (sys?.bus && sys.wiper) last = clock.value;
      if (clock.value < last) last = -1;
      wipe.value =
        last < 0 ? 0 : 1 - T.MathUtils.smoothstep(clock.value - last, 0.0, 1.8);
      rotation.set(-0.167 + tilt, -look, 0, "YXZ");
      glass
        .makeRotationFromEuler(rotation)
        .multiply(camera.projectionMatrixInverse);
      renderer.getDrawingBufferSize(dims);
      if (
        !view.value ||
        view.value.image.width !== dims.x ||
        view.value.image.height !== dims.y
      ) {
        view.value?.dispose();
        view.value = new T.FramebufferTexture(dims.x, dims.y);
        view.value.minFilter = view.value.magFilter = T.LinearFilter;
      }
      renderer.copyFramebufferToTexture(view.value);
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      renderer.render(quadScene, flat);
      renderer.autoClear = auto;
    },
  };
}
