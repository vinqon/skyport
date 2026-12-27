import southMask from "../data/yosemite-canopy.bin";
import southGrids from "../data/yosemite-grids.json";
import * as T from "three";
import { unzlibSync } from "fflate";
import packed from "../data/sierra-canopy.bin";
import grids from "../data/sierra-grids.json";
import { shoreShader } from "./hydrology.js";
import { regional } from "./fields.js";

// Use the identical elevation atlas and distance blend as the Sierra surface.
// Candidate trunks sit on a world-space grid so they stay put in flight.
const ground = (grids, south = false) =>
  grids
    .map(
      ([name, x, z, d, n, m, i, j], id) => `{
 vec2 u=(p-vec2(${x}.,${z}.))/${d};
 vec2 edge=min(u,vec2(${n - 1}.,${m - 1}.)-u);
 float gap=min(edge.x,edge.y)*${d};
 if(gap>0.){
  float terrain=texture2D(dem,(u+vec2(${i + (south ? 2052 : 0)}.5,${j + (south ? 0 : 2052)}.5))/vec2(3590.,4096.)).r;
  alt=mix(alt,terrain,min(1.,gap/${south ? (d > 100 ? 12000 : d < 20 ? 700 : 1800) : id === 0 ? 10000 : 1500}.));
  if(${Number(d).toFixed(4)}<20.){
   vec2 t=(u+vec2(${i + (south ? 2052 : 0)}.5,${j + (south ? 0 : 2052)}.5))/vec2(3590.,4096.);
   vec2 dx=vec2(1./3590.,0.),dz=vec2(0.,1./4096.);
   float rise=max(abs(texture2D(dem,t+dx).r-texture2D(dem,t-dx).r),abs(texture2D(dem,t+dz).r-texture2D(dem,t-dz).r));
   if(rise>34.+11.*r.x){gl_Position=vec4(2.,2.,2.,1.);return;}
  }
 }
}`,
    )
    .join("\n");
const airportExclusion = regional
  .filter((f) => f.r.x > 99000)
  .flatMap(({ strips }) =>
    strips
      .filter((r, i) => i % 2 === 0)
      .map(
        (r) => `{
 vec2 a=vec2(${r.x},${r.z}),b=vec2(${r.dx},${r.dz});
 vec2 d=p-a;
 if(length(d-b*clamp(dot(d,b),0.,${r.len}))<950.) density=0.;
}`,
      ),
  )
  .join("\n");
function foliageMask() {
  const src = new Uint8Array(1536 * 1280);
  for (const [i, url] of [packed, southMask].entries())
    src.set(
      unzlibSync(Uint8Array.from(atob(url), (c) => c.charCodeAt(0))),
      i * 1536 * 640,
    );
  const mask = new Uint8Array(src.length * 2);
  for (let i = 0; i < src.length; i++) {
    mask[2 * i] = (src[i] & 15) * 17;
    mask[2 * i + 1] = (src[i] >> 4) * 17;
  }
  const tex = new T.DataTexture(mask, 1536, 2560, T.RedFormat);
  tex.magFilter = tex.minFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
function ring(scene, uniforms, size, spacing, low, far) {
  const g = new T.InstancedBufferGeometry();
  g.setAttribute(
    "position",
    new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3),
  );
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.instanceCount = size * size;
  const mat = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
 #include <common>
 #include <logdepthbuf_pars_vertex>
 uniform sampler2D shadeAtlas,dem,foliage;
 varying vec2 uvP;varying vec3 c;
 ${shoreShader}
 vec3 hash23(vec2 cell){
  vec3 p=fract(cell.xyx*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.xxy+p.yzz)*p.zyx);
 }
 void main(){
  vec2 ij=vec2(gl_InstanceID%${size},gl_InstanceID/${size});
  const float stride=${spacing}.;
  vec2 cell=ij-${size * 0.5}.+floor(cameraPosition.xz/stride);
  vec3 r=hash23(cell);
  vec2 p=(cell+r.xy)*stride;
  vec2 delta=p-cameraPosition.xz;
  float d=length(delta);
  uvP=position.xy; c=vec3(0.);
  bool south=p.y>-65000.;
  vec2 uv=(p-(south?vec2(159000.,-59000.):vec2(113000.,-223000.)))/vec2(147456.,245760.);
  if(south)uv.y+=.5;
  float density=texture2D(foliage,uv).r;
  float valley=smoothstep(229000.,234000.,p.x)*(1.-smoothstep(250000.,255000.,p.x))*(1.-smoothstep(5100.,8500.,abs(p.y+13100.)));
  density=mix(density,min(1.,density*1.3+.128),valley);
  ${airportExclusion}
  if(d>${far}.|| d<${low}. || density<.086 || r.z>min(.94,density*1.42)){
    gl_Position=vec4(2.,2.,2.,1.);return;
  }
  float alt=0.;
  if(south){${ground(
    [...southGrids].sort((a, b) => b[3] - a[3]),
    true,
  )}}else{ ${ground(grids)} }
  if(alt<475.||alt>3040.-200.*r.x||landAt(p,alt)<.5){
    gl_Position=vec4(2.,2.,2.,1.);return;
  }
  float extent=1.-smoothstep(${far * 0.75}.,${far}.,d);
  ${low ? "extent*=smoothstep(" + low + ".," + (low + 550) + ".,d);" : ""}
  float tree=(14.+r.y*19.+valley*8.)*extent;
  vec4 view=viewMatrix*vec4(p.x,alt-2.5-valley*1.3-dot(delta,delta)/12742000.,p.y,1.);
  view.xy+=vec2(position.x*tree*${low ? ".38" : ".232"},position.y*tree);
  gl_Position=projectionMatrix*view;
  c=vec3(r.z,d,tree);
  #include <logdepthbuf_vertex>
 }`,
    fragmentShader: `
 #include <logdepthbuf_pars_fragment>
 varying vec2 uvP;varying vec3 c;
 void main(){
  #include <logdepthbuf_fragment>
  float t=uvP.y;
  float needle=fract(sin(dot(floor(vec2(26.,37.)*uvP),vec2(.842,92.423))+c.x)*89.58);
  float branches=.50+.44*fract((t+c.x)*(7.4+4.*c.x))+.29*needle;
  branches*=.92+.18*sin(t*38.+c.x*149.+sign(uvP.x)*1.85);
  float envelope=(1.-t*.91)*branches*smoothstep(0.,.22,t)*1.28;
  if(abs(uvP.x)>max(.038,envelope))discard;
  vec3 pine=mix(vec3(.063,.112,.097),vec3(.217,.281,.161),c.x);
  pine*=.54+.51*t+.34*uvP.x+.45*needle;
  pine=mix(pine,vec3(.70,.799,.864),1.-exp(-c.y/24200.));
  gl_FragColor=vec4(pine,1.);
 }`,
  });
  const mesh = new T.Mesh(g, mat);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
}
export function trees(scene, terrain) {
  const uniforms = {
    foliage: { value: foliageMask() },
    dem: terrain.westHeights,
    shadeAtlas: terrain.shadeAtlas,
  };
  const group = [
    ring(scene, uniforms, 264, 9, 0, 1160),
    ring(scene, uniforms, 256, 16, 680, 2000),
    ring(scene, uniforms, 258, 34, 1400, 4300),
  ];
  return (camera) => {
    const { x, y, z } = camera.position;
    const visible =
      ((x > 112000 && x < 259000 && z < -100000 && z > -223000) ||
        (x > 159000 && x < 298000 && z > -59000 && z < 63880)) &&
      y < 5650;
    for (const g of group) g.visible = visible;
  };
}
