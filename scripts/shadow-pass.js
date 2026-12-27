// Orthographic depth from the simulated sun. Store the highest surface hit by
// each parallel ray, including the instanced façades, roof plant and terminals.
import * as T from "three";
import { airport } from "../src/airport.js";
const scene = new T.Scene();
airport(scene);
const renderer = new T.WebGLRenderer({
  antialias: false,
  preserveDrawingBuffer: true,
});
const side = 2048,
  rt = new T.WebGLRenderTarget(side, side);
const camera = new T.OrthographicCamera(-4200, 4200, 4200, -4200, 1, 4400);
camera.up.set(0, 0, -1);
const u = new T.Vector3();
scene.overrideMaterial = new T.ShaderMaterial({
  uniforms: { crop: { value: u } },
  side: T.DoubleSide,
  vertexShader: `
 uniform vec3 crop;
 varying float high;
 void main(){
 vec4 pos=vec4(position,1.);
 #ifdef USE_INSTANCING
 pos=instanceMatrix*pos;
 #endif
 pos=modelMatrix*pos;
 vec2 p=(pos.xz-pos.y*vec2(1.01785714,.75)-crop.xy)/crop.z;
 high=clamp(pos.y/382.5,0.,1.);
 gl_Position=vec4(p*2.,1.-high*1.98,1.);
 }`,
  fragmentShader: `
 varying float high;
 void main(){gl_FragColor=vec4(high,0.,0.,1.);}
 `,
});
scene.traverse((obj) => {
  if (
    obj.isPoints ||
    obj.isSprite ||
    obj.isLine ||
    obj.geometry?.isInstancedBufferGeometry ||
    obj.material?.transparent
  )
    obj.visible = false;
});
window.capture = ([name, x, z, w, X, Z, n]) => {
  camera.position.set(x, 2700, z);
  camera.lookAt(x, 0, z);
  u.set(x, z, w);
  rt.setSize(n, n);
  renderer.setRenderTarget(rt);
  renderer.render(scene, camera);
  const raw = new Uint8Array(n * n * 4),
    data = new Uint8Array(n * n);
  renderer.readRenderTargetPixels(rt, 0, 0, n, n, raw);
  for (let i = 0; i < n * n; i++) data[i] = raw[i * 4];
  let s = "";
  for (let j = 0; j < data.length; j += 16384)
    s += String.fromCharCode(...data.subarray(j, j + 16384));
  return btoa(s);
};
