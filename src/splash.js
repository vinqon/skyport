import * as T from "three";
// A flared water curtain around the contact point. Section velocities vary
// with angle; transparent mist breaks up the rim as gravity draws it down.
export function splash(scene) {
  const shape = new T.PlaneGeometry(1, 1, 168, 32);
  const uniforms = { age: { value: 0 }, impact: { value: 0 } };
  const spray = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `
   #include <common>
   #include <logdepthbuf_pars_vertex>
   varying vec2 sheet;
   varying float level;
   uniform float age,impact;
   void main(){
      float theta=uv.x*6.283185;
      float lobe=.72+.13*sin(7.*theta)+.096*cos(11.*theta)+.073*sin(23.*theta);
      float splash=age*max(0.,28.*impact-4.905*age);
      float rim=2.+age*(6.6+5.1*lobe);
      float h=uv.y;
      float r=rim*(.39+.6*h*h+.12*sin(11.*theta+h*4.));
      vec3 p=vec3(sin(theta)*r,splash*h*lobe,cos(theta)*r*1.21);
      p.z+=2.*age*h*sin(5.*theta);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      sheet=uv;
      level=lobe;
      #include <logdepthbuf_vertex>
   }`,
    fragmentShader: `
   #include <logdepthbuf_pars_fragment>
   varying vec2 sheet;
   varying float level;
   uniform float age;
   float rand(vec2 a){
    vec3 p=fract(a.xyx*vec3(.1031,.11369,.13787));p+=dot(p,p.yzx+31.37);return fract((p.x+p.y)*p.z);
   }
   float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
    return mix(mix(rand(i),rand(i+vec2(1,0)),f.x),mix(rand(i+vec2(0,1)),rand(i+1.),f.x),f.y);}
   void main(){
    #include <logdepthbuf_fragment>
    vec2 p=vec2(sheet.x*83.,sheet.y*5.-age*3.);
    float foam=.48*n(p)+.33*n(p*3.7)+.19*n(p*14.);
    float body=1.-smoothstep(.0,.89,sheet.y+.57-.96*foam);
    float fingers=smoothstep(.43,.69,foam)*(1.-sheet.y);
    float alpha=clamp(body+fingers,0.,1.)*(1.-smoothstep(.63,2.12,age));
    gl_FragColor=vec4(mix(vec3(.37,.55,.632),vec3(1.,1.,1.),foam*.83+level*.24),alpha*.91);
   }`,
  });
  const mesh = new T.Mesh(shape, spray);
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  return (pos, heading, t, strength) => {
    mesh.visible = !!pos && t > 0 && t < 2.13;
    if (!mesh.visible) return;
    mesh.position.copy(pos);
    mesh.rotation.y = -heading;
    uniforms.age.value = t;
    uniforms.impact.value = strength;
  };
}
