import {
  coatUniforms,
  coatFunctions,
  coating,
  skinNormal,
} from "./aircraft-coating.js";
import { detailMap } from "./aircraft-skin.js";
import * as T from "three";
import { bake } from "./mesh.js";

// Keep glass, dull primer, rubber, engine aluminium and enamel in one draw.
// These values are attached per vertex before the static mesh is uploaded.
const finishes = new Map([
  [0x132330, [0.106, 0.24, 1]],
  [0x0f2132, [0.106, 0.24, 1]],
  [0x132837, [0.105, 0.24, 1]],
  [0x19262f, [0.7, 0, 0]],
  [0x1b2027, [0.79, 0, 0]],
  [0x191e25, [0.86, 0, 0]],
  [0x0b1018, [0.88, 0, 0]],
  [0x151b20, [0.52, 0.29, 0]],
  [0x9eaeb9, [0.238, 0.665, 0.18]],
  [0xaab6c2, [0.216, 0.66, 0.23]],
  [0x677785, [0.31, 0.6, 0.11]],
  [0xcad1d8, [0.165, 0.83, 0.58]],
  [0x555c61, [0.42, 0.61, 0.17]],
  [0x494e51, [0.39, 0.63, 0.08]],
  [0x2d363e, [0.65, 0.33, 0]],
  [0x414a51, [0.68, 0.2, 0]],
  [0x34404b, [0.33, 0.71, 0.08]],
  [0x90989c, [0.242, 0.8, 0.21]],
  [0xd6dee3, [0.295, 0.28, 0.13]],
  [0xb5c0ca, [0.408, 0.23, 0.08]],
  [0xc1cbd5, [0.41, 0.18, 0.068]],
  [0xc8d2dc, [0.38, 0.18, 0.068]],
  [0xfca912, [0.31, 0.23, 0.12]],
  [0xe6ebef, [0.43, 0.24, 0.046]],
]);
export function finishBatch(root, shape, kind) {
  const surfaces = [];
  root.traverse((o) => {
    if (
      !o.isMesh ||
      !o.material.isMeshStandardMaterial ||
      o.material.map ||
      o.material.transparent ||
      o.material.vertexColors
    )
      return;
    const material = finishes.get(o.material.color.getHex()) || [
      0.296, 0.125, 0.22,
    ];
    const count = o.geometry.attributes.position.count;
    for (let i = 0; i < count; i++) surfaces.push(...material);
  });
  const fixed = bake(root, true);
  if (!fixed) return fixed;
  if (surfaces.length !== fixed.geometry.attributes.position.count * 3)
    throw new Error("Material finish alignment");
  fixed.geometry.setAttribute(
    "surface",
    new T.Float32BufferAttribute(surfaces, 3),
  );
  finishMaterial(fixed.material, shape, kind);
  return fixed;
}
export function finishMaterial(material, shape, kind, door) {
  const batch = !["paint", "skin", "cowling"].includes(kind);
  const body = ["paint", "wing", "skin", "tail"].includes(kind);
  const defines =
    (batch ? "#define PART_BATCH\n" : "") +
    (body ? "#define AIRFRAME\n" : "") +
    (kind === "wing" || kind === "skin" ? "#define WING_PANEL\n" : "") +
    (kind === "gear" ? "#define WHEEL_WELL\n" : "") +
    (kind === "tail" ? "#define TAIL\n" : "") +
    (kind === "cowling" ? "#define NACELLE\n" : "") +
    (kind === "paint" ? "#define LIVERY\n" : "") +
    (kind === "stairs" ? "#define LADDER\n" : "");
  material.customProgramCacheKey = () => "aircraft-2-" + kind;
  material.onBeforeCompile = (shader) => {
    if (kind === "paint") {
      shader.uniforms.coatDetail = { value: detailMap() };
      Object.assign(shader.uniforms, coatUniforms(shape));
    }
    shader.uniforms.dimensions = {
      value: new T.Vector3(shape.r, shape.H, shape.L),
    };
    shader.uniforms.doorSlot = { value: door || new T.Vector3(0, 0, 0) };
    const varying = `
 varying vec3 partPosition;
 varying vec3 axisLocal;
 varying vec3 sunLocal;
 #ifdef PART_BATCH
 varying vec3 partFinish;
 #endif
 `;
    shader.vertexShader =
      defines +
      varying +
      `
 #ifdef PART_BATCH
 attribute vec3 surface;
 #endif
 ` +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
 #include <begin_vertex>
 partPosition=position;
 axisLocal=normalize(mat3(modelViewMatrix)*vec3(0.,0.,1.));
 sunLocal=normalize(vec3(.67,.57,.42)*mat3(modelMatrix));
 #ifdef PART_BATCH
 partFinish=surface;
 #endif
 `,
      );
    shader.fragmentShader =
      defines +
      varying +
      `
 uniform vec3 dimensions;
 uniform vec3 doorSlot;
 #ifdef LIVERY
 uniform sampler2D coatDetail;
 ${coatFunctions}
 #endif
 ` +
      shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `
 #include <color_fragment>
 vec3 spec=vec3(.298,.09,.27);
 #ifdef PART_BATCH
 spec=partFinish;
 #endif
 #ifdef LIVERY
 vec2 edge=abs(partPosition.yz-doorSlot.yz)-vec2(.816,.348);
 if(doorSlot.x>.5 && partPosition.x<-.37*dimensions.x && length(max(edge,0.)) < .17)discard;
 ${coating}
 // Dark cabin glazing in the colour map responds more sharply than paint.
 float window=1.-smoothstep(.055,.16,max(diffuseColor.b,diffuseColor.g));
 spec=mix(spec,vec3(.14,.25,.83),window);
 #endif
 `,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <metalnessmap_fragment>",
      `
 #include <metalnessmap_fragment>
 metalnessFactor=spec.y;
 roughnessFactor=spec.x;
 `,
    );
    if (kind === "paint")
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        "#include <normal_fragment_maps>\n" + skinNormal,
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
 vec3 reflected = inverseTransformDirection(reflect(-normalize(vViewPosition),normal), viewMatrix);
 float edgeSky=exp(-abs(reflected.y)*13.);
 float sky=smoothstep(-.035,.038,reflected.y);
 vec3 bounce=mix(vec3(.16,.126,.106),mix(vec3(.37,.588,.79),vec3(.04,.173,.312),max(0.,reflected.y)),sky);
 bounce=mix(bounce,vec3(.68,.77,.84),edgeSky);
 float fresnel=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),4.);
 vec3 p=partPosition;
 #ifdef NACELLE
 float underPylon=exp(-abs(p.x)*4.)*smoothstep(.7,.995,p.y)*smoothstep(-1.,.2,p.z);
 outgoingLight*=1.-underPylon*.43;
 #endif
 float occlusion=1.;
 #ifdef AIRFRAME
 float r=dimensions.x;
 float len=dimensions.z;
 float h=p.y-dimensions.y;
 float hull=length(vec2(p.x,h))/r;
 float u=p.z/len;
 float blend=1.-smoothstep(.26,.44,abs(u));
 #ifdef WING_PANEL
 // A cylindrical fuselage projects a penumbra onto the wing box even
 // outside the small high-resolution airport shadow atlas.
 vec2 toSun=normalize(sunLocal.xy+vec2(.00001));
 float miss=abs(dot(vec2(p.x,h),vec2(toSun.y,-toSun.x)))/r;
 float behind=1.-smoothstep(-.3,.05,dot(vec2(p.x,h),toSun)/r);
 float penumbra=behind*(1.-smoothstep(.928,1.07,miss))*blend;
 occlusion*=1.-.47*penumbra;
 occlusion*=mix(.46,1.,smoothstep(.91,1.58,hull));
 // Panel-to-panel variance in the aluminium and enamel sheets.
 vec2 uv=vec2(abs(p.x),p.z);
 vec2 local=vec2(uv.x,(uv.y-.25*uv.x));
 float panel=fract(sin(dot(floor(local*vec2(.68,.476)),vec2(57.13,41.31)))*437.98);
 occlusion*=.942+.058*panel;
 #endif
 #ifdef LIVERY
 float rootWing=exp(-abs(h/r+.435)*4.1)*(1.-smoothstep(.122,.177,abs(u)));
 float rootFin=exp(-abs(p.x/r)*3.)*smoothstep(.246,.38,u);
 occlusion*=1.-.275*rootWing-.195*rootFin;
 occlusion*=mix(.77,.962,smoothstep(-.95,.8,h/r));
 #endif
 #ifdef TAIL
 occlusion*=mix(.64,1.,smoothstep(.86,1.53,hull))*smoothstep(-.1, .275, u)+1.-smoothstep(-.1,.275,u);
 #endif
 #endif
 #ifdef WHEEL_WELL
 float seam=abs(fract(p.y*8.)-.5);
 occlusion*=.57+.231*smoothstep(.27,.91,length(p.yz))+.068*smoothstep(.21,.64,abs(p.x));
 outgoingLight*=vec3(.951,.967,1.);
 #endif
 #ifdef LADDER
 float edges=1.-smoothstep(.49,.83,abs(p.x));
 occlusion*=.81+.18*edges;
 #endif
 // Reflect the low-angle horizon through the physically lit base. The
 // underlying standard material also samples the scene's environment map.
 float clear=spec.z;
 outgoingLight=outgoingLight*occlusion+clear*bounce*(.147+fresnel*.45);
 if(clear>.94){
 float streak=.5+.5*sin(7.*reflected.x+2.*reflected.z);
 vec3 glass=bounce*(.195+streak*.111+fresnel*.413);
 float glint=pow(max(0.,dot(reflected,normalize(vec3(.67,.57,.42)))),42.);
 glass+=vec3(.31,.33,.30)*glint;
 outgoingLight=outgoingLight*.42+glass;
 }
 #ifdef LIVERY
 if(!gl_FrontFacing)outgoingLight=vec3(.009,.013,.018);
 #endif
 // Preserve panel joints in direct daylight rather than clipping white
 // paint. Compress the bright end uniformly, retaining the livery hue.
 float peak=max(max(outgoingLight.r,outgoingLight.g),outgoingLight.b);
 float shoulder=.56+.44*(1.-exp(-max(0.,peak-.56)/.44));
 outgoingLight*=min(1.,shoulder/max(peak,.001));
 #include <opaque_fragment>
 `,
    );
  };
  return material;
}
