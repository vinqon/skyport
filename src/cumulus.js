import * as T from "three";
import { unzlibSync } from "fflate";
import voxel from "../data/cloud-volume.bin";

// The volume stays in world coordinates. Integrate front to back once per
// view and use the same result above and below the geometrical horizon.
export const weather = { value: 1 };
export const conditions = ["晴空", "散云", "多云", "阵雨"];
const layer = `
precision highp sampler3D;
uniform sampler3D volume;
uniform float weather;
uniform float time;
uniform vec3 sun;
float humidity(vec3 p){
  // Higher condensation level over the Sierra.
  float mountain=smoothstep(143000.,225000.,p.x);
  float h=(p.y-1590.-mountain*1830.)/1590.;
  if(h<0.||h>1.)return 0.;
  vec3 q=vec3(p.x-time*7.3,p.z-time*2.1,p.y);
  vec3 v=q/vec3(15500.,15500.,7060.);
  vec3 w=vec3(.775*v.x+.632*v.y,.775*v.y-.632*v.x,v.z);
  float coarse=texture(volume,w*.477).r;
  float a=texture(volume,v).r;
  float b=texture(volume,w*3.16).r;
  float threshold=mix(.610,.501,weather-1.)+.29*h*h+.19*pow(1.-h,18.);
  float body= .36*coarse+.64*a+.22*(b-.52)-threshold;
  return smoothstep(-.034,.101,body)*smoothstep(.0,.098,h)*(1.-smoothstep(.73,1.,h));
}
`;
export const cloudRead = `
uniform sampler2D cloudView;
uniform vec2 bufferSize;
uniform vec3 cloudEye;
uniform float weather;
// Blue stores an independent orthographic projection of sunlight.
float sunTransmission(vec3 p){
 if(weather<.5)return 1.;
 vec2 u=(p.xz-sun.xz*(p.y/sun.y)-cloudEye.xz)/95000.;
 float dim=1.-smoothstep(.36,.485,max(abs(u.x),abs(u.y)));
 if(dim<.001)return 1.;
 dim*=smoothstep(20.,490.,cameraPosition.y);
 dim*=1.-smoothstep(1550.,2590.,p.y-1830.*smoothstep(143000.,225000.,p.x));
 return 1.-dim*.39*texture2D(cloudView,u+.5).b;
}
vec3 cloudsOver(vec3 original,vec3 ray,float range){
 float wet=weather>2.5?1.-smoothstep(1450.,3520.,cameraPosition.y-1830.*smoothstep(143000.,225000.,cameraPosition.x)):0.;
 float rainFade=1.-exp(-range*.00047);
 original=mix(original,mix(original*vec3(.58,.676,.737),vec3(.549,.613,.669)*(1.-.825*darkness),rainFade),wet);
 if(weather<.5||distance(cloudEye,cameraPosition)>.8)return original;
 vec2 uv=gl_FragCoord.xy/bufferSize;
 vec2 delta=vec2(.61)/vec2(textureSize(cloudView,0));
 vec4 cloudData=texture2D(cloudView,uv)*.2;
 cloudData+=.2*(texture2D(cloudView,uv+delta)+texture2D(cloudView,uv-delta)
             +texture2D(cloudView,uv+vec2(-delta.x,delta.y))+texture2D(cloudView,uv+vec2(delta.x,-delta.y)));
 if(cloudData.a<=.002)return original;
 float z=cloudData.g*52000./max(.001,cloudData.a);
 float blend=smoothstep(z-340.,z+230.,range);
 float alpha=clamp(cloudData.a*blend,0.,1.);
 float light=clamp(cloudData.r/cloudData.a,0.,1.);
 vec3 shade=mix(vec3(.47,.556,.654),vec3(1.,.994,.964),light);
 float haze=1.-exp(-z/43200.);
 shade=mix(shade,horizon(ray),.65*haze);
 shade=mix(shade,shade*.44+vec3(.198,.24,.27),wet);
 shade=mix(shade,mix(vec3(.205,.184,.29),vec3(1.,.628,.33),light*light)*(.75+.31*pow(max(0.,dot(ray,sun)),3.)),evening);
 shade=mix(shade,vec3(.045,.064,.114)+vec3(.115,.125,.174)*light,darkness);
 return mix(original,shade,alpha);
}
`;
export function skyPass(renderer, uniforms) {
  const eye = new T.Vector3(),
    dims = new T.Vector2(1, 1);
  Object.assign(uniforms, {
    weather,
    cloudView: { value: null },
    cloudEye: { value: eye },
    bufferSize: { value: dims },
  });
  if (!renderer) {
    uniforms.weather = { value: 0 };
    return () => {};
  }
  const bytes = unzlibSync(
    Uint8Array.from(atob(voxel), (c) => c.charCodeAt(0)),
  );
  const field = new T.Data3DTexture(bytes, 128, 128, 64);
  field.format = T.RedFormat;
  field.minFilter = field.magFilter = T.LinearFilter;
  field.wrapS = field.wrapT = field.wrapR = T.RepeatWrapping;
  field.needsUpdate = true;
  const rt = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  uniforms.cloudView.value = rt.texture;
  const scene = new T.Scene(),
    cam = new T.Camera();
  const proj = new T.Matrix4(),
    cameraToWorld = new T.Matrix4();
  const material = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      volume: { value: field },
      time: uniforms.time,
      sun: uniforms.sun,
      weather,
      eye: { value: eye },
      proj: { value: proj },
      cameraToWorld: { value: cameraToWorld },
    },
    vertexShader: `
    uniform mat4 proj,cameraToWorld;
    varying vec3 ray; varying vec2 shadowUV;
    void main(){
      shadowUV=position.xy*.5;
      ray=mat3(cameraToWorld)*(proj*vec4(position.xy,1.,1.)).xyz;
      gl_Position=vec4(position.xy,0.,1.);
    }`,
    fragmentShader:
      layer +
      `
    uniform vec3 eye;
    varying vec3 ray; varying vec2 shadowUV;
    void main(){
      vec3 d=normalize(ray);
      float y=d.y;
      if(abs(y)<.0002)y=.0002;
      float m=smoothstep(143000.,225000.,eye.x);
      float low=1590.+m*1830.,high=low+1590.;
      float a=(low-eye.y)/y,b=(high-eye.y)/y;
      float start=max(0.,min(a,b)), end=min(52000.,max(a,b));
      vec2 ground=eye.xz+95000.*shadowUV;
      float yBase=1590.+1830.*smoothstep(143000.,225000.,ground.x);
      float shade=0.;
      for(int i=0;i<5;i++){
         float alt=yBase+151.+float(i)*264.;
         shade+=humidity(vec3(ground.x,0.,ground.y)+sun*(alt/sun.y));
      }
      shade=1.-exp(-shade*1.19);
      gl_FragColor=vec4(0.,0.,shade,0.);
      if(start>=end)return;
      float ds=(end-start)/44.;
      float phase=dot(d,sun);
      float silver=pow(max(0.,phase),13.);
      float jitter=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
      float alpha=0.,illum=0.,depth=0.;
      for(int j=0;j<44;j++){
        float t=start+ds*(float(j)+.18+.64*jitter);
        vec3 p=eye+d*t;
        float density=humidity(p);
        if(density<.002)continue;
        float optical=humidity(p+sun*109.)*.88+humidity(p+sun*286.)*1.24+humidity(p+sun*603.)*1.8;
        float lit=exp(-optical*1.65);
        float h=clamp((p.y-low)/1590.,0.,1.);
        float ambient=.156+.43*h+.117*(1.-density);
        float radiance=ambient+(.709+.29*silver)*lit+.09*silver;
        float opacity=1.-exp(-density*ds*.0085);
        float weight=opacity*(1.-alpha);
        alpha+=weight;
        illum+=weight*min(1.,radiance);
        depth+=weight*t;
        if(alpha>.994)break;
      }
      gl_FragColor=vec4(illum,depth/52000.,0.,alpha)*(1.-smoothstep(15000.,51000.,depth/max(.001,alpha)))+vec4(0.,0.,shade,0.);
    }`,
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  scene.add(quad);
  let last = -1,
    previous = 0;
  return (camera) => {
    if (!weather.value) {
      previous = 0;
      return;
    }
    camera.updateMatrixWorld();
    renderer.getDrawingBufferSize(dims);
    const scale = Math.min(0.6, 886 / dims.x, 572 / dims.y);
    const w = Math.round(dims.x * scale),
      h = Math.round(dims.y * scale);
    if (
      previous === weather.value &&
      camera.matrixWorld.equals(cameraToWorld) &&
      proj.equals(camera.projectionMatrixInverse) &&
      Math.abs(uniforms.time.value - last) < 0.095 &&
      rt.width === w &&
      rt.height === h
    )
      return;
    previous = weather.value;
    last = uniforms.time.value;
    rt.setSize(w, h);
    eye.copy(camera.position);
    proj.copy(camera.projectionMatrixInverse);
    cameraToWorld.copy(camera.matrixWorld);
    const old = renderer.getRenderTarget();
    renderer.setRenderTarget(rt);
    renderer.render(scene, cam);
    renderer.setRenderTarget(old);
  };
}
