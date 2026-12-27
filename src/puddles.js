import * as T from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";

// Reproject the nearby full-resolution airframes into a thin film of water.
// A single mirror moves between the apron and the nearest active runway.
export function puddles(scene, planes, destinations) {
  const shader = {
    ...Reflector.ReflectorShader,
    name: "RainSurface",
    uniforms: {
      ...Reflector.ReflectorShader.uniforms,
      clock: { value: 0 },
      amount: { value: 0 },
    },
    vertexShader:
      "varying vec3 ground;\n" +
      Reflector.ReflectorShader.vertexShader.replace(
        "vUv = textureMatrix",
        "ground=(modelMatrix*vec4(position,1.)).xyz;vUv = textureMatrix",
      ),
    fragmentShader: `
    varying vec4 vUv;varying vec3 ground;
    uniform sampler2D tDiffuse;
    uniform float clock,amount;
    #include <logdepthbuf_pars_fragment>
    float hash(vec2 p){
      vec3 r=fract(p.xyx*.1031);
      r+=dot(r,r.yzx+33.33);
      return fract((r.x+r.y)*r.z);
    }
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    void main(){
      #include <logdepthbuf_fragment>
      vec2 p=ground.xz;
      float film=.56*noise(p*.35)+.29*noise(p*1.27)+.15*noise(p*5.);
      float pooled=smoothstep(.38,.695,film);
      float d=length(cameraPosition-ground);
      float falloff=1.-smoothstep(42.,288.,d);
      vec2 st=p*1.78;
      float phase=fract(clock*1.7+hash(floor(st)));
      vec2 change=fract(st)-.5;
      float wave=sin((length(change)-phase*.44)*59.)*(1.-phase)*(1.-smoothstep(.27,.5,length(change)));
      float drop=wave*smoothstep(.44,.96,hash(floor(st)))*falloff;
      float fuzz=(noise(p*24.+clock*.6)-.5)*.019+(noise(p*4.)-.5)*.018;
      vec2 jitter=vec2(.21,.91)*fuzz*(1.15-pooled*.74)+drop*.008;
      vec2 uv=vUv.xy/vUv.w+jitter;
      vec3 light=texture2D(tDiffuse,uv).rgb;
      vec2 blur=vec2(.001,.0035)*(1.-pooled*.75);
      light=(light*2.+texture2D(tDiffuse,uv+blur).rgb+texture2D(tDiffuse,uv-blur).rgb)*.25;
      float incidence=1.-abs(normalize(cameraPosition-ground).y);
      float alpha=(.09+pooled*.37)*(.4+.6*incidence)*amount;
      gl_FragColor=vec4(light*.78+.026+drop*.32,alpha);
      #include <colorspace_fragment>
    }`,
  };
  const water = new Reflector(new T.PlaneGeometry(1, 1), {
    shader,
    textureWidth: 748,
    textureHeight: 440,
    multisample: 0,
  });
  water.material.transparent = true;
  water.material.depthWrite = false;
  water.rotation.order = "YXZ";
  water.rotation.x = -Math.PI / 2;
  water.visible = false;
  const reflect = water.onBeforeRender;
  const jets = planes.map((a) => a.g);
  const grey = new T.Color(0x9caabc);
  water.onBeforeRender = function (renderer, world, camera, ...args) {
    const bg = world.background,
      omit = [];
    for (const o of world.children)
      if (o.visible && !o.isLight && o !== this && !jets.includes(o)) {
        o.visible = false;
        omit.push(o);
      }
    world.background = grey;
    try {
      reflect.call(this, renderer, world, camera, ...args);
    } finally {
      world.background = bg;
      for (const o of omit) o.visible = true;
    }
  };
  scene.add(water);
  return (camera, amount, elapsed) => {
    water.visible = false;
    if (amount < 0.01) return;
    const { x, y, z } = camera.position;
    if (Math.abs(x + 545) < 315 && Math.abs(z + 826) < 140 && y < 96) {
      water.position.set(-545, 3.105, -826);
      water.rotation.y = 0;
      water.scale.set(417, 136, 1);
    } else {
      const r = destinations.find((r) => {
        if (Math.abs(y - r.y) > 117) return false;
        const [along, cross] = r.local(x, z);
        return (
          Math.abs(cross) < r.width * 2 && along > -240 && along < r.len + 200
        );
      });
      if (!r) return;
      const [X, Z] = r.at(r.len * 0.5);
      water.position.set(X, r.y + 0.142, Z);
      water.rotation.y = -r.h;
      water.scale.set(r.width - 0.1, r.len, 1);
    }
    water.visible = true;
    water.material.uniforms.amount.value =
      amount * (1 - T.MathUtils.smoothstep(y - water.position.y, 40, 111));
    water.material.uniforms.clock.value = elapsed;
  };
}
