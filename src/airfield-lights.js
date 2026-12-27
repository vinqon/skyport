import * as T from "three";
import { bake, box, group, sign, texture } from "./mesh.js";
import { env } from "./world.js";
import { darkness, evening } from "./time-of-day.js";
import { wetness } from "./rain.js";

// Local point sprites are aimed down the runway. Their colours swap at
// the opposite threshold and in the caution zone. One draw per strip.
const labels = new Map();
function remaining(n) {
  if (labels.has(n)) return labels.get(n);
  const t = texture(128, 128, (c) => {
    c.fillStyle = "#16191d";
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = "#fffef6";
    c.font = "bold " + (n < 10 ? 113 : 89) + "px Arial";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(n, 64, 68);
  });
  labels.set(n, t);
  return t;
}
export function airfieldLights(base, r, primary) {
  const verts = [],
    marks = [];
  const lamp = (x, y, z, k, state = 0) => {
    verts.push(x, y, -z);
    marks.push(k, z, state);
  };
  for (let t = 0; t < r.len; t += 60.96)
    for (const k of [-1, 1]) lamp(k * (r.width * 0.5 + 0.87), 0.427, t, 0);
  for (const [i, t] of [0, r.len].entries()) {
    for (let j = 0; j < 16; j++)
      lamp(((j - 7.5) * r.width) / 16, 0.217, t, 1, i);
  }
  if (primary && r.len > 2300)
    for (let t = 22.86, j = 0; t < r.len - 22; t += 15.24, j++)
      lamp(0, 0.163, t, 2, j % 2);
  if (primary) {
    const posts = group(base);
    for (let n = 1; n * 304.8 < r.len - 70; n++) {
      const along = r.len - n * 304.8;
      for (const k of [-1, 1]) {
        const across = k * (r.width / 2 + 15.6);
        const [x, z] = r.at(along, across);
        if (
          !env.rough(x, z) ||
          env.water(x, z) ||
          Math.abs(env.height(x, z) - r.y) > 1.4
        )
          continue;
        box(posts, 0x323536, across, 1.04, -along, 1.57, 1.47, 0.165);
        for (const d of [-0.52, 0.52])
          box(posts, 0x76777b, across + d, 0.204, -along, 0.061, 0.41, 0.079);
        sign(posts, across, 1.04, -along + 0.092, 1.45, 1.43, remaining(n));
      }
    }
    bake(posts, false);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  geo.setAttribute("mark", new T.Float32BufferAttribute(marks, 3));
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { evening, darkness, lengthM: { value: r.len }, wetness },
    vertexShader: `
    #include <common>
    #include <logdepthbuf_pars_vertex>
    attribute vec3 mark;
    uniform float wetness,lengthM,evening,darkness;
    varying vec3 tint;
    varying float glare;
    void main(){
      vec3 p=(modelMatrix*vec4(position,1.)).xyz;
      vec3 v=cameraPosition-p;
      float d=length(v);
      float axial=dot(v,(modelMatrix*vec4(0.,0.,1.,0.)).xyz);
      float remaining=axial>0.?lengthM-mark.y:mark.y;
      vec3 warm=vec3(1.,.90,.70),red=vec3(1.,.023,.006);
      if(mark.x<.5)tint=remaining<min(609.6,lengthM*.5)?vec3(1.,.51,.047):warm;
      else if(mark.x<1.5)tint=remaining>1.?vec3(.036,1.,.285):red;
      else tint=remaining<304.8||(remaining<914.4&&mark.z>.5)?red:warm;
      float aim=abs(axial)/max(1.,d);
      glare=(.56+wetness*.4+evening*.35+darkness*.64)*smoothstep(.48,.92,aim)*(1.-smoothstep(2100.,5900.-1750.*wetness,d));
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      gl_PointSize=clamp(2.6+darkness*3.+evening*1.25+wetness*2.+426./max(d,1.),2.,18.);
      #include <logdepthbuf_vertex>
    }`,
    fragmentShader: `
    #include <logdepthbuf_pars_fragment>
    varying vec3 tint;
    varying float glare;
    void main(){
      #include <logdepthbuf_fragment>
      float r=length(gl_PointCoord*2.-1.);
      gl_FragColor=vec4(tint,glare*(.39*exp(-4.*r*r)+.79*(1.-smoothstep(.13,.52,r))));
      #include <colorspace_fragment>
    }`,
  });
  base.add(new T.Points(geo, mat));
}
