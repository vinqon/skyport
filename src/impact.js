import { tr } from "./i18n.js";
import { splash } from "./splash.js";
import * as T from "three";
import { clamp, kt } from "./flight.js";
import { rng } from "./mesh.js";

// Keep immutable samples before the first physical impact. The follow-up
// skid and debris are visual only and never fed back into the live aircraft.
export function impactSequence(scene, camera, height) {
  const history = [];
  const curtain = splash(scene);
  let last = -1,
    active = false,
    clock = 0,
    crash,
    kind = 0,
    saved,
    paused = false;
  const $ = (id) => document.getElementById(id);
  const random = rng(2917);
  const count = 1420,
    geo = new T.BufferGeometry();
  geo.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      Array.from({ length: count * 3 }, () => random()),
      3,
    ),
  );
  const uniforms = {
    age: { value: 0 },
    water: { value: 0 },
    velocity: { value: 0 },
    severity: { value: 0 },
    travel: { value: 0 },
  };
  const mat = new T.ShaderMaterial({
    uniforms,
    depthWrite: false,
    transparent: true,
    vertexShader: `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  uniform float age,water,velocity,severity,travel;
  varying vec3 base;varying float visible,glow;
  void main(){
   float a=position.x,b=position.y,c=position.z;
   float delay=a*a*(water>.5?1.125:2.58);
   float t=max(0.,age-delay);
   float direction=6.283185*b;
   float hot=step(.61,c)*(1.-water);
   float size=2.7+10.*t+4.*c;
   float h=(2.+c*8.)*t;
   float radius=(3.+a*13.)*(.35+t);
   float life=3.6;
   if(water>.5||hot>.5){
     h=t*((10.+18.*c)*severity)-4.9*t*t;
     radius=(2.+19.*c)*t;
     size=water>.5?(.48+2.31*t)*(.23+1.58*b):.16+.31*a;
     life=water>.5?2.78:1.43;
   }
   float drag=water>.5?1.24:.57;
   float d=velocity*(1.-exp(-drag*delay))/drag;
   if(water>.5)d*=.7;
   vec3 p=vec3(cos(direction)*radius,h+.44,-d+sin(direction)*radius-t*velocity*(.07+.14*b));
   vec4 eye=modelViewMatrix*vec4(p,1.);
   base=water>.5?vec3(.85,.938,.995):mix(vec3(.23,.226,.215)+a*.33,vec3(1.,.58,.156),hot);
   visible=step(delay,age)*step(.0,h)*(1.-smoothstep(.18,life,t))*mix(.166+.29*water,.97,hot);
   glow=hot;
   gl_Position=projectionMatrix*eye;
   gl_PointSize=clamp(size*771./max(1.,-eye.z),2.,180.);
   #include <logdepthbuf_vertex>
  }`,
    fragmentShader: `
   #include <logdepthbuf_pars_fragment>
   varying vec3 base;varying float visible,glow;
   void main(){
    #include <logdepthbuf_fragment>
    vec2 p=gl_PointCoord-.5;
    float r=length(p)*2.;
    float edge=1.-smoothstep(.07,.98,r);
    gl_FragColor=vec4(base,visible*edge);
   }`,
  });
  const ripple = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms,
      vertexShader: `
   #include <common>
   #include <logdepthbuf_pars_vertex>
   varying vec2 q;
   void main(){
    q=uv*2.-1.;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    #include <logdepthbuf_vertex>
   }`,
      fragmentShader: `
   #include <logdepthbuf_pars_fragment>
   uniform float age;
   varying vec2 q;
   float h(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.zxy+33.33);return fract((a.x+a.y)*a.z);}
   float n(vec2 p){vec2 i=floor(p),f=smoothstep(vec2(0.),vec2(1.),fract(p));return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
   void main(){
     #include <logdepthbuf_fragment>
     float chop=.4*n(q*10.-age*.71)+.36*n(q*37.+age)+.24*n(q*111.);
     float d=length(q)+chop*.28;
     float curl=sin(d*55.-age*3.);
     float a=smoothstep(.31,.68,chop+.12*curl)*(1.-smoothstep(.52,1.02,d));
     a+=.48*(1.-smoothstep(.03,.19,abs(d-.792)));
     gl_FragColor=vec4(.77,.929,.962,clamp(a,0.,.93)*(1.-smoothstep(2.,6.8,age)));
   }`,
    }),
  );
  ripple.visible = false;
  scene.add(ripple);
  const debris = new T.Points(geo, mat);
  debris.visible = false;
  debris.frustumCulled = false;
  scene.add(debris);
  function reset() {
    last = -1;
    history.length = 0;
    debris.visible = ripple.visible = false;
    curtain();
    active = false;
    crash = null;
    paused = false;
    $("impactBar").hidden = true;
  }
  function remember(f) {
    if (f.crash || f.park || f.simTime - last < 0.049) return;
    history.push({
      ...f,
      systems: { ...f.systems },
      landed: f.landed ? { ...f.landed } : null,
    });
    if (history.length > 400) history.shift();
    last = f.simTime;
  }
  function start(f) {
    crash = f;
    active = true;
    paused = false;
    clock = -Math.min(
      3.1,
      Math.max(0, f.simTime - (history[0]?.simTime ?? f.simTime)),
    );
    kind = f.crash.kind === "water" ? 1 : f.crash.kind === "obstacle" ? 2 : 0;
    const ground = height(f.x, f.z);
    const p = f.crash.point || { x: f.x, y: kind === 2 ? f.y : ground, z: f.z };
    debris.position.set(p.x, p.y, p.z);
    debris.rotation.y = -f.h;
    uniforms.water.value = +(kind === 1);
    uniforms.severity.value = clamp(0.66 + Math.abs(f.vs) / 15, 0.62, 1.65);
    uniforms.velocity.value = kind === 2 ? 0 : Math.min(f.speed, 115);
    saved = history.find((h) => h.simTime >= f.simTime - 12) || history[0];
    $("impactBar").hidden = false;
    $("filmFrozen").textContent = tr("暂停");
    $("recoverTime").hidden = !saved;
  }
  function restore() {
    if (!saved) return;
    const f = {
      ...saved,
      systems: { ...saved.systems },
      landed: saved.landed ? { ...saved.landed } : null,
    };
    f.crash = null;
    f.tour = false;
    f.autopilot = "";
    f.systems.athr = false;
    if (f.ground) {
      f.throttle = 0;
      f.power = 0;
    }
    reset();
    return f;
  }
  function advance(dt) {
    if (!paused) clock += dt * (clock > -0.46 && clock < 0.59 ? 0.51 : 1);
    const t = Math.max(0, clock);
    debris.visible = clock >= 0;
    ripple.visible = debris.visible && kind === 1;
    const run = (uniforms.velocity.value * (1 - Math.exp(-t * 1.24))) / 1.24;
    ripple.position.copy(debris.position);
    ripple.position.x += Math.sin(crash.h) * run * 0.36;
    ripple.position.z -= Math.cos(crash.h) * run * 0.36;
    ripple.position.y += 0.18;
    ripple.rotation.set(-Math.PI / 2, -crash.h, 0, "YXZ");
    ripple.scale.set(14 + 28 * t, 14 + 1.24 * run + 27 * t, 1);
    curtain(
      ripple.visible ? ripple.position : null,
      crash.h,
      t,
      Math.min(1.24, uniforms.severity.value),
    );
    const f = crash;
    const q = f.simTime + clock;
    let state;
    if (clock < 0 && history.length) {
      let i = history.length - 1;
      while (i > 0 && history[i].simTime > q) i--;
      const a = history[i],
        b = history[i + 1] || f;
      state = { ...a };
      const k = clamp(
        (q - a.simTime) / Math.max(0.0001, b.simTime - a.simTime),
        0,
        1,
      );
      for (const id of [
        "x",
        "y",
        "z",
        "speed",
        "vs",
        "bank",
        "pitch",
        "h",
        "gearPos",
        "distance",
        "simTime",
      ])
        state[id] = a[id] + (b[id] - a[id]) * k;
    } else {
      const water = kind === 1;
      const drag = water ? 1.24 : 0.57;
      const travel =
        (uniforms.velocity.value * (1 - Math.exp(-t * drag))) / drag;
      const x = f.x + Math.sin(f.h) * travel,
        z = f.z - Math.cos(f.h) * travel;
      const floor = height(x, z);
      const plunge = Math.min(1, Math.abs(f.vs) / 52);
      const drop = water
        ? f.a.dia * (0.34 * t + plunge * 1.54 * (1 - Math.exp(-t * 1.09)))
        : Math.min(2.7, f.a.deck * 0.6) * (1 - Math.exp(-t * 5));
      const y =
        Math.max(
          floor,
          kind === 2
            ? f.y - 4.9 * t * t
            : floor + (f.y - floor) * Math.exp(-t * 3.21),
        ) - drop;
      state = {
        ...f,
        x,
        z,
        y,
        bank:
          f.bank * Math.exp(-1.43 * t) +
          (water ? 0.09 : 0.22) * Math.sin(t * 4) * Math.exp(-0.51 * t),
        pitch:
          f.pitch * Math.exp(-2.4 * t) +
          0.045 * Math.sin(10 * t) * Math.exp(-t * 1.8) -
          (water ? 0.054 * t : 0),
        speed: f.speed * Math.exp(-drag * t),
        simTime: q,
        gearPos: f.gearPos * Math.max(0, 1 - t * 1.74),
        power: 0,
        ground: false,
        systems: { ...f.systems, engineLeft: false, engineRight: false },
      };
    }
    const a = state.a,
      L = Math.max(33, a.len),
      h = state.h;
    const side = L * (1.13 + t * 0.128),
      behind = L * (0.59 - 0.117 * t);
    const x = state.x + Math.cos(h) * side - Math.sin(h) * behind;
    const z = state.z + Math.sin(h) * side + Math.cos(h) * behind;
    camera.up.set(0, 1, 0);
    camera.position.set(
      x,
      Math.max(height(x, z) + 8, state.y + L * (0.34 + t * 0.073)),
      z,
    );
    camera.fov = 42;
    camera.updateProjectionMatrix();
    camera.lookAt(
      state.x,
      Math.max(state.y + a.deck, kind === 1 ? debris.position.y + 2 : -1e6),
      state.z,
    );
    uniforms.age.value = t;
    lastSpeed = Math.round(state.speed * kt);
    label();
    if (clock > 4.65) finish();
    return state;
  }
  let lastSpeed = 0;
  function label() {
    $("collisionState").textContent =
      clock < 0
        ? tr("撞击前 ") +
          (-clock).toFixed(1) +
          tr(" 秒　·　") +
          lastSpeed +
          " kt"
        : tr(crash.crash.reason);
  }
  function finish() {
    active = false;
    debris.visible = ripple.visible = false;
    curtain();
    $("impactBar").hidden = true;
  }
  function pause() {
    paused = !paused;
    $("filmFrozen").textContent = paused ? tr("继续") : tr("暂停");
  }
  return {
    get active() {
      return active;
    },
    get canRestore() {
      return !!saved;
    },
    relabel() {
      if (!active) return;
      label();
      $("filmFrozen").textContent = paused ? tr("继续") : tr("暂停");
    },
    reset,
    remember,
    start,
    advance,
    restore,
    finish,
    pause,
  };
}
