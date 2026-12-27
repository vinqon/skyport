import * as T from "three";
// Linear HDR sky for paint, window glass and brushed aluminium. The sun vector
// is shared with the apron shadow camera. The horizon includes low hangars.
export function reflections(scene) {
  const w = 512,
    h = 256,
    values = new Uint16Array(w * h * 4),
    sun = new T.Vector3(0.67, 0.57, 0.42).normalize();
  for (let j = 0; j < h; j++) {
    const v = (j + 0.5) / h,
      alt = (v - 0.5) * Math.PI,
      y = Math.sin(alt),
      radius = Math.cos(alt);
    for (let i = 0; i < w; i++) {
      const a = (i / w - 0.5) * Math.PI * 2,
        x = radius * Math.cos(a),
        z = radius * Math.sin(a);
      const glow = Math.pow(
        Math.max(0, x * sun.x + y * sun.y + z * sun.z),
        240,
      );
      const horizon = Math.exp(-Math.max(y, 0) * 6),
        building = y < 0.052 + 0.025 * Math.sin(11 * a) && y > -0.093;
      const stripe = (Math.floor(i / 17) % 4) * 0.087;
      let c = building
        ? [0.16 + stripe, 0.185 + stripe, 0.205 + stripe]
        : y < 0
          ? [0.35, 0.34, 0.315]
          : [
              0.12 + 0.88 * horizon + glow * 16,
              0.41 + 0.67 * horizon + glow * 14,
              0.89 + 0.24 * horizon + glow * 12,
            ];
      for (let k = 0; k < 4; k++)
        values[(w * j + i) * 4 + k] = T.DataUtils.toHalfFloat(c[k] ?? 1);
    }
  }
  const texture = new T.DataTexture(
    values,
    w,
    h,
    T.RGBAFormat,
    T.HalfFloatType,
  );
  texture.mapping = T.EquirectangularReflectionMapping;
  texture.magFilter = texture.minFilter = T.LinearFilter;
  texture.needsUpdate = true;
  scene.environment = texture;
  scene.environmentIntensity = 0.38;
}
export const atmosphere = `
 varying vec3 dir;
 void main(){
 vec3 d=normalize(dir);
 float a=max(0.,dot(d,sun));
 float h=max(0.,d.y+.00031*sqrt(max(0.,cameraPosition.y)));
 vec3 c=mix(horizon(d),mix(vec3(.29,.57,.806),vec3(.060,.232,.443),min(1.,h)),1.-exp(-h*5.25));
 c*=exp(-max(0.,cameraPosition.y)*.000061*h);
 c+=vec3(1.,.85,.59)*(.38*pow(a,19.)+1.4*pow(a,650.)+smoothstep(.99991,.99998,a));
 if(d.y>.012){
   float high=max(0.,10500.-cameraPosition.y);
   vec2 p=(cameraPosition.xz+d.xz*high/(d.y+.018))*vec2(.00041,.00016)+time*.002;
   float f=cloud(p+vec2(1.,.32)*cloud(p*1.3));
   c=mix(c,vec3(.995,.976,.954),smoothstep(.49,.78,f)*.55*smoothstep(.02,.13,d.y)*smoothstep(0.,2600.,high));
   // A cloud bank with darker bases, illuminated fringes and height parallax.
   float layer=2550.-cameraPosition.y;
   if(layer>0.){
     vec2 coord=cameraPosition.xz*.00068+d.xz*layer*.00068/(d.y+.009)+vec2(time*.004,0.);
     float shape=cloud(coord*.62);
     float n=cloud(2.14*coord+vec2(shape*2.7));
     float edge=cloud(6.3*coord+.31*n);
     float body=.62*shape+.28*n+.1*edge;
     float cover=smoothstep(.535,.635,body);
     float density=smoothstep(.56,.73,body);
     float lit=cloud(coord*.62+sun.xz*.36);
     vec3 col=mix(vec3(1.,.993,.972),vec3(.639,.727,.814),smoothstep(.03,.31,lit-body+.19)*density+.07);
     col+=vec3(.105,.08,.055)*pow(a,5.)*(1.-density);
     float haze=smoothstep(.015,.17,d.y);
     c=mix(c,col,cover*haze*smoothstep(0.,1400.,layer)*.85);
   }
 }
 gl_FragColor=vec4(c,1.);
 }`;
