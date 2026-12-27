import { cityShadow, shadowSheet } from "./city-light.js";
import * as T from "three";
import { height } from "./world.js";
import { readTiles } from "./city-tile-cache.js";
import groups from "../data/city-close.json";
import oakland from "../data/city-close-oakland.bin";
import university from "../data/city-close-university.bin";
import downtown from "../data/city-close-downtown.bin";
import seaport from "../data/city-close-seaport.bin";
import waterfront from "../data/city-close-waterfront.bin";
import harbour from "../data/city-close-harbour.bin";
import cruzpier from "../data/city-close-cruzpier.bin";

const sources = {
  seaport,
  oakland,
  university,
  downtown,
  waterfront,
  harbour,
  cruzpier,
};
const W = 65536;
const longitude = (i) => ((i * 360) / W - 57.625) * 88250;
const latitude = (j) =>
  (37.62 -
    (Math.atan(Math.sinh((1 - (2 * j) / W) * Math.PI)) * 180) / Math.PI) *
  111000;
// The near terrain uses 31.25 m squares aligned to the regional origin. Use
// the same vertices and triangle diagonal so the image follows the relief.
export function urbanDetail(scene) {
  for (const [name, left, top, cols, rows] of groups) {
    const step = 31.25;
    const x = Math.floor(longitude(left) / step) * step;
    const z = Math.floor(latitude(top) / step) * step;
    const nx = Math.ceil((longitude(left + cols) - x) / step),
      nz = Math.ceil((latitude(top + rows) - z) / step);
    const geo = new T.PlaneGeometry(nx * step, nz * step, nx, nz);
    const { position, uv } = geo.attributes;
    for (let i = 0; i < position.count; i++) {
      const X = x + step * (i % (nx + 1)),
        Z = z + step * (nz - Math.floor(i / (nx + 1)));
      const y = height(X, Z);
      const tx = ((X / 88250 + 57.625) * W) / 360;
      const ty =
        ((1 -
          Math.asinh(Math.tan(((37.62 - Z / 111000) * Math.PI) / 180)) /
            Math.PI) *
          W) /
        2;
      position.setXYZ(i, X, y, Z);
      uv.setXY(i, (tx - left) / cols, 1 - (ty - top) / rows);
    }
    geo.computeBoundingSphere();
    const uniforms = {
      shadeAtlas: { value: shadowSheet() },
      surface: { value: null },
      loaded: { value: 0 },
    };
    const material = new T.ShaderMaterial({
      uniforms,
      side: T.BackSide,
      transparent: true,
      depthWrite: false,
      vertexShader: `
    #include <common>
    #include <logdepthbuf_pars_vertex>
    varying vec2 coord;varying vec3 groundPoint;
    varying float alt;
    varying float range;
    void main(){
      coord=uv;groundPoint=position;
      alt=position.y;
      vec3 p=position;
      vec2 d=p.xz-cameraPosition.xz;
      range=length(cameraPosition-p);
      p.y+=.095-dot(d,d)/12742000.;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      #include <logdepthbuf_vertex>
    }
   `,
      fragmentShader: `
    #include <logdepthbuf_pars_fragment>
    varying vec2 coord;varying vec3 groundPoint;
    varying float alt;
    varying float range;
    ${cityShadow}
    uniform sampler2D surface;
    uniform float loaded;
    void main(){
      #include <logdepthbuf_fragment>
      vec2 d=min(coord,1.-coord);
      float alpha=loaded*.89*smoothstep(.002,.085,min(d.x,d.y))*smoothstep(.15,1.2,alt)*(1.-smoothstep(1950.,3220.,range));
      if(alpha<.01||landAt(groundPoint.xz,alt)<.5)discard;
      vec3 rgb=texture2D(surface,coord).rgb;
      rgb=(rgb-.4)*1.065+.397;
      rgb*=mix(vec3(.52,.59,.66),vec3(1.),visibility(groundPoint));
      gl_FragColor=vec4(rgb,alpha);
    }
   `,
    });
    const mesh = new T.Mesh(geo, material);
    mesh.renderOrder = -2;
    let loading = false;
    mesh.onBeforeRender = (_renderer, _scene, camera) => {
      const distance = camera.position.distanceTo(geo.boundingSphere.center);
      if (distance > 6500 || loading || uniforms.loaded.value) return;
      loading = true;
      readTiles({ name, cols, rows }, sources[name])
        .then((tex) => {
          uniforms.surface.value = tex;
          uniforms.loaded.value = 1;
        })
        .catch((err) =>
          console.warn("Could not assemble local tile set", name, err),
        );
    };
    scene.add(mesh);
  }
}
