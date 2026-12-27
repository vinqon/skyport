import { packedBytes } from "./packed.js";
import * as T from "three";
import { unzlibSync } from "fflate";
import trees from "../data/city-trees.bin";
import { height, blocked, obstacle } from "./world.js";
import { rng } from "./mesh.js";

// Small standalone trees are rendered as camera-facing canopies. Larger groves
// at the Presidio still use meshes to keep their volume at steep viewing angles.
export function foliage(scene) {
  const bytes = unzlibSync(packedBytes(trees));
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const centers = [],
    sizes = [],
    random = rng(6643);
  for (let i = 0; i < bytes.length; i += 5) {
    const x = view.getInt16(i, true),
      z = view.getInt16(i + 2, true),
      h = bytes[i + 4];
    // The Steiner block supplies measured-scale, three-dimensional street trees.
    if (x > -5123 && x < -5093 && z > -17386 && z < -17303) continue;
    // The plaza and lagoon have their own three-dimensional landscaping.
    if (Math.abs(x + 1682) < 137 && Math.abs(z + 19429) < 122) continue;
    if (Math.abs(x + 6477) < 68 && Math.abs(z + 20304) < 114) continue;
    const y = height(x, z);
    if (y < 1.7 || blocked(x, z, y + 2)) continue;
    centers.push(x, y + 0.51 * h, z);
    sizes.push(h, random());
    obstacle(x, z, h * 0.51, h * 0.51, h + y);
  }
  const geometry = new T.InstancedBufferGeometry();
  geometry.setAttribute(
    "position",
    new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
  );
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute(
    "center",
    new T.InstancedBufferAttribute(new Float32Array(centers), 3),
  );
  geometry.setAttribute(
    "sizeSeed",
    new T.InstancedBufferAttribute(new Float32Array(sizes), 2),
  );
  geometry.instanceCount = sizes.length / 2;
  geometry.boundingSphere = new T.Sphere(
    new T.Vector3(-5900, 130, -17500),
    16700,
  );
  const material = new T.ShaderMaterial({
    vertexShader: `
 #include <common>
 #include <logdepthbuf_pars_vertex>
 attribute vec3 center;
 attribute vec2 sizeSeed;
 varying vec2 uvP;
 varying float seed;
 varying float dist;
 void main(){
  vec4 eye=modelViewMatrix*vec4(center,1.);
  dist=-eye.z;
  seed=sizeSeed.y;
  uvP=position.xy;
  eye.xy+=position.xy*sizeSeed.x*vec2(.35+seed*.13,.58)*(1.-smoothstep(5300.,9000.,dist));
  gl_Position=projectionMatrix*eye;
  #include <logdepthbuf_vertex>
 }`,
    fragmentShader: `
 #include <logdepthbuf_pars_fragment>
 varying vec2 uvP;
 varying float seed;
 varying float dist;
 void main(){
  #include <logdepthbuf_fragment>
  float r=length(uvP);
  float detail=1.-smoothstep(420.,2500.,dist);
  float noise=fract(sin(dot(floor(uvP*9.),vec2(2.4,11.31))+seed*23.)*217.);
  if(r>.9+detail*(noise-.5)*.25)discard;
  float lit=.73+dot(uvP,vec2(.1,.33))+.19*(1.-r);
  vec3 tree=mix(vec3(.13,.242,.163),vec3(.4,.446,.235),seed)*lit+detail*(noise-.5)*.082;
  gl_FragColor=vec4(mix(tree,vec3(.76,.85,.91),1.-exp(-dist/21600.)),1.);
 }`,
  });
  scene.add(new T.Mesh(geometry, material));
}
