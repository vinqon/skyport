import { wetness } from "./rain.js";
import * as T from "three";
import { rng, texture } from "./mesh.js";
import { data } from "./world.js";
import { jetways, missingHalls } from "./airportSurvey.js";

// All pavement samples use metres in the local airport frame. No photo tiles
// or network requests are needed. One mipmapped microtexture serves the field,
// sealed pavement, road paint and the aluminium / glass facades.
function aggregate() {
  const random = rng(9817);
  const pixels = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < pixels.length; i++) pixels[i] = random() * 256;
  const t = new T.DataTexture(pixels, 256, 256);
  t.generateMipmaps = true;
  t.minFilter = T.LinearMipMapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}
function cracks() {
  const random = rng(973);
  return texture(1024, 1024, (c, w) => {
    c.fillStyle = "#fff";
    c.fillRect(0, 0, w, w);
    for (let i = 0; i < 40; i++) {
      const x = random() * w,
        y = random() * w;
      c.beginPath();
      c.moveTo(x, y);
      let a = random() * Math.PI * 2,
        b = x,
        d = y;
      const n = 4 + Math.floor(18 * random());
      for (let j = 0; j < n; j++) {
        a += random() * 1.84 - 0.92;
        const l = 1 + random() * 6;
        b += Math.cos(a) * l;
        d += Math.sin(a) * l;
        c.lineTo(b, d);
        if (random() > 0.8) {
          c.lineTo(b + Math.cos(a + 1.4) * l, d + Math.sin(a + 1.4) * l);
          c.moveTo(b, d);
        }
      }
      c.lineWidth = 1.6 + random() * 2.9;
      c.strokeStyle = "#00000017";
      c.stroke();
      c.lineWidth = 0.8 + random() * 0.83;
      c.strokeStyle = "#190e0470";
      c.stroke();
    }
    for (let i = 0; i < 85; i++) {
      const x = random() * w,
        y = random() * w;
      c.fillStyle = "#130b0315";
      c.beginPath();
      c.ellipse(x, y, random() * 6, random() * 9, random() * 4, 0, 6.283);
      c.fill();
    }
  });
}

// Bake the distant static shadows outside the high-resolution apron shadow
// camera. This texture is generated once in local X/Z, then sampled on the
// ground itself to keep markings and parked aircraft clear of z-fighting.
function airfieldOcclusion() {
  let context;
  const image = texture(2048, 2048, (c, w) => {
    context = c;
    c.fillStyle = "black";
    c.fillRect(0, 0, w, w);
    c.scale(w / 4352, w / 4352);
    c.translate(2500, 2200);
    c.fillStyle = "white";
    for (const [, h, p] of [...data.buildings, ...missingHalls]) {
      if (h > 120 || h <= 0) continue;
      const x = h * 1.018,
        z = h * 0.75;
      c.beginPath();
      for (const [a, b] of p) c.lineTo(a - x, b - z);
      c.closePath();
      c.fill();
      for (let j = 0; j < p.length; j++) {
        const [a, b] = p[j],
          [d, e] = p[(j + 1) % p.length];
        c.beginPath();
        c.moveTo(a, b);
        c.lineTo(d, e);
        c.lineTo(d - x, e - z);
        c.lineTo(a - x, b - z);
        c.fill();
      }
    }
    for (const [, pts] of jetways) {
      c.beginPath();
      for (const [x, z] of pts) c.lineTo(x - 6.8, z - 5.15);
      c.strokeStyle = "#eeeeee";
      c.lineWidth = 4.1;
      c.stroke();
    }
    c.beginPath();
    c.moveTo(-773, 461);
    c.lineTo(-834, 416);
    c.lineWidth = 13;
    c.lineCap = "round";
    c.stroke();
    c.beginPath();
    c.ellipse(-837, 414, 11, 9, 0.3, 0, Math.PI * 2);
    c.fill();
  });
  image.colorSpace = T.NoColorSpace;
  image.anisotropy = 1;
  const parked = (x, z, h) => {
    const c = context;
    c.save();
    c.translate(x - 4.3, z - 3.4);
    c.rotate(h);
    c.fillStyle = "#ececec";
    c.beginPath();
    c.ellipse(0, 0, 2.42, 19.3, 0, 0, 2 * Math.PI);
    c.fill();
    c.beginPath();
    for (const p of [
      [0, -4.8],
      [18, 3],
      [18, 5.7],
      [0, 3.3],
      [-18, 5.7],
      [-18, 3],
    ])
      c.lineTo(...p);
    c.closePath();
    c.fill();
    c.fillRect(-6, 13, 12, 2.7);
    c.restore();
  };
  return { image, parked };
}

const common = `
varying vec3 vAerodrome;
uniform sampler2D apronGrain;
uniform sampler2D apronWear;
uniform sampler2D apronShadow;
uniform float wetness;
float aprHash(vec2 cell){
 vec3 q=fract(cell.xyx*vec3(.1031,.1030,.0973));
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float aprNoise(vec2 p){
 vec2 f=fract(p);
 return texture2D(apronGrain,(floor(p)+f*f*(3.-2.*f)+.5)/256.).r;
}
float aprCloud(vec2 p){
 return .55*aprNoise(p)+.28*aprNoise(p*2.216)+.17*aprNoise(p*5.21)-.5;
}
vec2 aprJoint(vec2 p,float gap){
 vec2 fw=max(fwidth(p),vec2(.001));
 vec2 delta=abs(fract(p+.5)-.5);
 return (1.-smoothstep(max(vec2(0.),vec2(gap)-fw*.7),vec2(gap)+fw*.7,delta))*min(vec2(1.),(gap*2.)/fw);
}
`;
const floorDetail = `
 vec2 p=vAerodrome.xz;
 float d=length(cameraPosition-vAerodrome);
 float localDetail=1.-smoothstep(25.,290.,d);
 float oil=aprCloud(p*.061);
 float wash=aprCloud(p*.72);
 float area=aprCloud(p*.0061);
 vec4 grit=texture2D(apronGrain,p*.252);
 float chip=texture2D(apronWear,p/24.1).r;
 float granules=(grit.x-.5)*.54+(grit.w-.5)*.16;
 float roughStain=oil*.32+wash*.33+area*.51;
 vec3 apronColor=diffuseColor.rgb;
#ifdef APR_CONCRETE
 vec2 unit=p/5.65;
 vec2 joints=aprJoint(unit,.0024);
 vec2 margins=aprJoint(unit,.014+max(0.,wash)*.05);
 float joint=max(joints.x,joints.y);
 vec2 cell=floor(unit);
 float slab=aprHash(cell)-.5;
 float slabTint=aprHash(cell.yx+13.91)-.5;
 float repaired=step(.44,slab);
 apronColor*=1.+slab*.148-repaired*.145+roughStain+granules*.8;
 apronColor+=vec3(.024,.019,-.015)*(slabTint+oil);
 apronColor*=mix(1.,chip,.68)*max(.18,1.-joint*.78-max(margins.x,margins.y)*.144);
 apronColor*=1.+aprJoint(unit-.005,.0013).x*.233;
 float brush=texture2D(apronGrain,p*vec2(.006,.283)).g-.5;
 apronColor*=1.+brush*.082*localDetail;
#elif defined(APR_ASPHALT)
 float seam=max(aprJoint(vec2(dot(p,vec2(.467,-.884)),dot(p,vec2(.884,.467)))/vec2(4.88,38.),.003).x,0.);
 float tar=step(.812,aprHash(floor(p/vec2(9.,24.))));
 apronColor*=mix(1.,chip,.45)*(1.+granules*1.48+roughStain*1.36-seam*.244-tar*.18);
 apronColor*=1.+.129*(texture2D(apronGrain,p.yx*vec2(.018,.36)).z-.5)*localDetail;
#elif defined(APR_TURF)
 float row=sin(dot(p,vec2(.467,-.884))*.9);
 diffuseColor.a*=.28+.72*(1.-smoothstep(120.,369.,d));
 float ochre=smoothstep(-.35,.4,area*.68+oil*.73+wash*.445);
 apronColor=mix(vec3(.109,.132,.072),vec3(.333,.263,.144),ochre);
 apronColor*=1.+row*.052*(1.-smoothstep(360.,2700.,d))+granules*1.47+roughStain*.99;
#elif defined(APR_PAINT)
 float scuff=clamp((.52-grit.r)*1.55+wash*.74+oil*.62,0.,.78);
 apronColor*=mix(1.,chip,.78)*(1.-scuff+roughStain*.4);
#endif
 vec2 mask=(p+vec2(2500.,2200.))/4352.;
 float shadow=texture2D(apronShadow,vec2(mask.x,1.-mask.y)).r;
 diffuseColor.rgb=max(vec3(.012),apronColor*(1.-shadow*vec3(.58,.51,.42)));
`;
const facadeDetail = `
 vec3 p=vAerodrome;
 vec3 ray=normalize(cameraPosition-p);
 vec3 surfaceNormal=normalize(cross(dFdx(p),dFdy(p)));
 float roof=abs(surfaceNormal.y);
 float horizontal=dot(p.xz,vec2(.884,.467)) + dot(p.xz,vec2(.467,-.884));
 vec2 panel=vec2(horizontal,p.y);
 float heightFade=smoothstep(2.6,8.5,p.y);
 vec3 albedo=diffuseColor.rgb;
 bool glass=(albedo.b>albedo.r*1.55 && albedo.g>albedo.r*1.27 && roof<.85 && albedo.r<.19);
 if(glass){
    vec2 grid=panel/vec2(2.67,3.22);
    vec2 border=aprJoint(grid,.012);
    float shade=aprHash(floor(grid));
    vec3 lightDir=normalize(vec3(.67,.57,.42));
    vec3 bounce=reflect(-ray,surfaceNormal);
    float sky=smoothstep(-.27,.06,bounce.y);
    vec3 image=mix(vec3(.048,.071,.078),vec3(.251,.423,.591),sky);
    float cloud=smoothstep(.06,.19,aprCloud(bounce.xz*9.67+vec2(p.y*.11,p.x*.01)));
    image+=vec3(.245)*cloud*sky+vec3(.66,.58,.42)*pow(max(0.,dot(bounce,lightDir)),17.);
    float fresnel=pow(1.-abs(dot(ray,surfaceNormal)),3.);
    albedo=mix(vec3(.022,.046,.058),image,.28+fresnel*.54+shade*.195);
    albedo*=1.-max(border.x,border.y)*.61;
 }else if(roof>.82){
    vec2 cell=p.xz/vec2(3.75,16.);
    vec2 seam=aprJoint(cell,.008);
    albedo*=1.+aprCloud(.24*p.xz)*.32+aprCloud(.032*p.xz)*.27-max(seam.x,seam.y)*.31;
 }else{
    albedo*=.88+aprCloud(panel*vec2(.42,.093))*.22+heightFade*.13;
 }
 diffuseColor.rgb=albedo*(.62+.38*heightFade);
`;

export function airportSurfaces() {
  const grain = aggregate(),
    wear = cracks(),
    { image, parked } = airfieldOcclusion();
  wear.wrapS = wear.wrapT = T.RepeatWrapping;
  wear.anisotropy = 2;
  function coat(mat, kind) {
    if (kind === "TURF") {
      mat.transparent = true;
      mat.depthWrite = false;
      mat.forceSinglePass = true;
    }
    mat.defines = { ...mat.defines, ["APR_" + kind]: 1 };
    mat.customProgramCacheKey = () => "airport-" + kind;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.wetness = wetness;
      shader.uniforms.apronGrain = { value: grain };
      shader.uniforms.apronWear = { value: wear };
      shader.uniforms.apronShadow = { value: image };
      shader.vertexShader =
        "varying vec3 vAerodrome;\n" +
        shader.vertexShader.replace(
          "#include <project_vertex>",
          `
       #include <project_vertex>
       vAerodrome = (modelMatrix * vec4(transformed,1.)).xyz;
    `,
        );
      shader.fragmentShader =
        common +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          "#include <color_fragment>\n" +
            (kind === "FACADE" ? facadeDetail : floorDetail),
        );
      if (kind === "ASPHALT" || kind === "CONCRETE" || kind === "PAINT") {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <roughnessmap_fragment>",
          `
          #include <roughnessmap_fragment>
          float pooled=wetness*smoothstep(-.23,.138,oil+area+.24*wash);
          roughnessFactor=mix(roughnessFactor,.135,.52*wetness+.43*pooled);
          diffuseColor.rgb*=1.-.32*wetness-.17*pooled;
         `,
        );
      }
      if (kind === "FACADE") {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
      if(glass) roughnessFactor=.208;
      `,
        );
      }
    };
    return mat;
  }
  function ground(kind, color, roughness) {
    return coat(
      new T.MeshStandardMaterial({ color, roughness, side: T.DoubleSide }),
      kind,
    );
  }
  return {
    coat,
    parked,
    concrete: ground("CONCRETE", 0x9f9d97, 0.77),
    asphalt: ground("ASPHALT", 0x525151, 0.82),
    turf: ground("TURF", 0x858167, 0.99),
    paint: ground("PAINT", 0xeab32e, 0.64),
    shoulder: ground("ASPHALT", 0x827b6f, 0.95),
  };
}
