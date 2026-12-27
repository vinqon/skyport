import * as T from "three";
// Linear HDR sky for paint, window glass and brushed aluminium. The sun vector
// is shared with the apron shadow camera. The horizon includes low hangars.
export function reflections(scene) {
  const w = 512,
    h = 256,
    values = new Uint16Array(w * h * 4),
    sun = new T.Vector3(285, 280, 210).normalize();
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
// Artist-calibrated daylight. The two optical depths represent aerosols and
// molecular scattering. Work in displayed sky colours to match the orthoimagery.
export const aerial = `
vec3 horizon(vec3 dir){
 float mu=max(0.,dot(dir,sun));
 float alt=max(cameraPosition.y,0.);
 vec3 low=mix(vec3(.731,.802,.863),vec3(.97,.899,.778),pow(mu,5.));
 vec3 high=mix(vec3(.636,.763,.876),vec3(.96,.857,.714),pow(mu,6.));
 return skyRim(mix(low,high,smoothstep(900.,9600.,alt)),dir);
}
vec3 distanceLight(vec3 c,vec3 d,float r,float ground){
 float mid=max(0.,(cameraPosition.y+max(0.,ground))*.5);
 float haze=.000026*exp(-mid/1740.);
 float air=.000015*exp(-mid/8650.);
 vec3 T=exp(-r*(vec3(haze)+vec3(.65,1.,1.64)*air));
 vec3 sky=horizon(d);
 vec3 tint=mix(vec3(.482,.641,.812),sky,smoothstep(14000.,70500.,r));
 tint=mix(tint,sky,max(evening*.79,darkness));
 return mix(tint,c,T);
}
`;
export const atmosphere = `
 varying vec3 dir;
 void main(){
 vec3 d=normalize(dir);
 float mu=clamp(dot(d,sun),0.,1.);
 float altitude=max(0.,cameraPosition.y);
 float dip=sqrt(2.*altitude/6371000.);
 float h=max(0.,d.y+dip);
 float angle=smoothstep(0.,.065,h);
 float density=exp(-altitude/8650.);
 float dust=exp(-altitude/1940.);
 vec3 zenith=vec3(.109,.341,.596)*pow(density,.467);
 vec3 base=vec3(.457,.661,.84)*pow(density,.302);
 vec3 c=mix(zenith,base,exp(-h*2.78));
 float optical=exp(-h*(8.1+4.1*(1.-dust)));
 c=mix(c,horizon(d),optical);
 c+=vec3(.93,.91,.836)*(.337*pow(mu,8.)+.088*mu*mu)*sqrt(density)*angle;
 c+=vec3(1.,.91,.696)*(.225*pow(mu,78.)+.43*pow(mu,1495.)+smoothstep(.999977,.999992,mu));
 c=skyTone(c,d,h,mu);
 if(d.y>.01&&altitude<10900.){
    vec2 p=(cameraPosition.xz+d.xz*(11100.-altitude)/(d.y+.009))*vec2(.00029,.000081)+time*.002;
    float f=cloud(p+vec2(.6,.24)*cloud(p*1.3));
    c=mix(c,mix(vec3(.995,.976,.954),vec3(.98,.53,.28),evening)*(1.-darkness*.88),smoothstep(.508,.794,f)*.37*smoothstep(.025,.17,d.y)*smoothstep(0.,1750.,11100.-altitude));
 }
 gl_FragColor=vec4(cloudsOver(c,d,500000.),1.);
 }`;
