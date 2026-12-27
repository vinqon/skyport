import * as T from "three";
import depthUrl from "../data/city-shade.png";
let depth;
export function shadowSheet() {
  if (!depth) {
    depth = new T.TextureLoader().load(depthUrl);
    depth.anisotropy = 2;
  }
  return depth;
}
// Static directional visibility in the financial district, aligned to the game sun.
export const cityShadow = `
uniform sampler2D shadeAtlas;
float visibility(vec3 point){
 vec2 uv=(point.xz+vec2(6400.,22120.)-point.y*vec2(1.02,.75))/6144.;
 vec2 e=min(uv,1.-uv);
 if(min(e.x,e.y)<0.)return 1.;
 float top=texture2D(shadeAtlas,vec2(uv.x,1.-uv.y)).r*382.5;
 return 1.-smoothstep(3.,16.,top-point.y)*smoothstep(0.,.04,min(e.x,e.y));
}
`;
