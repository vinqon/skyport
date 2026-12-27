import * as T from "three";
import { rng } from "./mesh.js";

// World-space tyre plumes. The parcel age is derived from simulation time,
// so replay, pause and slow motion reproduce the same spray.
export function wheelSpray(scene) {
  const count = 860,
    random = rng(251);
  const g = new T.BufferGeometry();
  g.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      Array.from({ length: count * 3 }, () => random()),
      3,
    ),
  );
  const uniforms = {
    tick: { value: 0 },
    since: { value: 0 },
    wet: { value: 0 },
    speed: { value: 0 },
    track: { value: 0 },
    span: { value: 0 },
    zMain: { value: 0 },
    touch: { value: 0 },
  };
  const m = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: `
    #include <common>
    #include <logdepthbuf_pars_vertex>
    uniform float tick,since,wet,speed,track,span,zMain,touch;
    varying vec3 mist;
    void main(){
      float dir=position.z>.5?1.:-1.;
      vec3 seed=position;
      float a=wet>.5 ? fract(tick*.69+seed.x) : (since-.17*seed.x)*.57;
      float age=clamp(a,0.,1.);
      float emit=step(0.,a)*(1.-step(1.,a))*step(age*1.38,since+.02);
      float drift=wet>.5?speed*age*(.81+.27*seed.z):max(0.,touch-age*8.);
      float size=wet>.5?(1.2+age*8.)*(.52+.7*seed.x):1.9+age*10.;
      float spread=age*(.14*span+2.1)+.73;
      float y=age*(2.7+seed.z*4.)+seed.x*.24;
      vec3 pos=vec3(dir*track+spread*(seed.y-.44)*2.,y+.17,zMain+drift+.24);
      vec4 eye=modelViewMatrix*vec4(pos,1.);
      gl_Position=projectionMatrix*eye;
      gl_PointSize=clamp(795.*size/max(1.,-eye.z),2.,198.);
      float power=wet>.5?smoothstep(7.,48.,speed):.68;
      float body=emit*power*(1.-smoothstep(.04,1.,age))*(.065+.095*seed.y);
      mist=vec3(body,age,seed.x);
      #include <logdepthbuf_vertex>
    }`,
    fragmentShader: `
    #include <logdepthbuf_pars_fragment>
    varying vec3 mist;
    uniform float wet;
    void main(){
      #include <logdepthbuf_fragment>
      float r=length(gl_PointCoord-.5)*2.;
      float a=mist.x*(1.-smoothstep(.03,1.,r));
      vec3 c=mix(vec3(.73,.743,.75),vec3(.84,.885,.918),wet);
      gl_FragColor=vec4(c+mist.z*.056,a);
    }`,
  });
  const points = new T.Points(g, m);
  points.frustumCulled = false;
  points.visible = false;
  scene.add(points);
  return (f, viewable = true) => {
    const t = f?.landed ? f.simTime - f.landed.time : Infinity;
    points.visible = !!(
      viewable &&
      f?.ground &&
      f.gearPos > 0.98 &&
      (f.wet ? f.speed > 7 : t < 1.94)
    );
    if (!points.visible) return;
    points.position.set(f.x, f.y, f.z);
    points.rotation.y = -f.h;
    uniforms.tick.value = f.simTime;
    uniforms.since.value = Math.min(10, t);
    uniforms.wet.value = +f.wet;
    uniforms.speed.value = f.speed;
    uniforms.track.value = f.a.span * 0.093;
    uniforms.zMain.value = f.a.len * 0.066;
    uniforms.span.value = f.a.span;
    uniforms.touch.value = f.landed?.roll || 0;
  };
}
