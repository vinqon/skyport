import * as T from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";

// Render a second, reflected view of the colonnade only when close to the
// lagoon. The shoreline in the main scene remains visible around the edge.
export function lagoon(scene) {
  const points = [
    [-6490, -20305],
    [-6482, -20419],
    [-6408, -20432],
    [-6384, -20416],
    [-6364, -20360],
    [-6331, -20296],
    [-6353, -20237],
    [-6387, -20199],
    [-6478, -20192],
  ];
  const shape = new T.Shape(
    points.map(([x, z]) => new T.Vector2(x + 6400, -z - 20300)),
  );
  const shader = {
    ...Reflector.ReflectorShader,
    name: "LagoonGlass",
    uniforms: { ...Reflector.ReflectorShader.uniforms, clock: { value: 0 } },
    vertexShader:
      `varying vec2 surface;\n` +
      Reflector.ReflectorShader.vertexShader.replace(
        "vUv = textureMatrix",
        "surface=position.xy; vUv = textureMatrix",
      ),
    fragmentShader: `
   uniform float clock;
   uniform sampler2D tDiffuse;
   varying vec4 vUv;
   varying vec2 surface;
   #include <logdepthbuf_pars_fragment>
   float n(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float noise(vec2 p){
     vec2 i=floor(p),f=fract(p);
     f=f*f*(3.-2.*f);
     return mix(mix(n(i),n(i+vec2(1,0)),f.x),mix(n(i+vec2(0,1)),n(i+vec2(1,1)),f.x),f.y);
   }
   void main(){
     #include <logdepthbuf_fragment>
     vec2 p=vUv.xy/vUv.w;
     float w=noise(surface*vec2(4.,.43)+clock*.42)+.55*noise(surface*vec2(10.,.7)-clock*.35)+.2*noise(surface*23.);
     vec2 d=vec2(.003,.014)*(w-.85);
     vec3 tint=vec3(.037,.117,.121)+.035*w;
     vec3 spec=texture2D(tDiffuse,p+d).rgb;
     gl_FragColor=vec4(mix(tint,min(spec,vec3(1.)),.52)+.04*vec3(w-.8),1.);
     #include <colorspace_fragment>
   }`,
  };
  const mirror = new Reflector(new T.ShapeGeometry(shape), {
    textureWidth: 768,
    textureHeight: 512,
    multisample: 0,
    clipBias: 0.002,
    shader,
  });
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.set(-6400, 1.09, -20300);
  const lod = new T.LOD();
  lod.position.copy(mirror.position);
  mirror.position.set(0, 0, 0);
  lod.addLevel(mirror, 0);
  lod.addLevel(new T.Group(), 470, 0.1);
  const previous = mirror.onBeforeRender;
  mirror.onBeforeRender = function (renderer, scene, camera, ...args) {
    mirror.material.uniforms.clock.value = performance.now() * 0.001;
    const background = scene.background;
    // Avoid introducing a second terrain pass or inverting the live LOD cache.
    const hidden = scene.children.filter(
      (o) => o.visible && !o.isLight && o !== lod && !o.userData.lagoonBank,
    );
    hidden.forEach((o) => (o.visible = false));
    scene.background = new T.Color(0x9fbcca);
    try {
      previous.call(this, renderer, scene, camera, ...args);
    } finally {
      hidden.forEach((o) => (o.visible = true));
      scene.background = background;
    }
  };
  scene.add(lod);
}
