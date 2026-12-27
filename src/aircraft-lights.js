import * as T from "three";

// One set of forward beams is shared by all flyable aircraft. Attaching the
// light to the scene also lights the apron when the exterior is hidden in the
// pilot's view. Keep a stable light count to avoid recompiling terrain shaders
// when the pilot moves a switch.
const sceneRig = new WeakMap();
function forwardBeams(scene) {
  if (sceneRig.has(scene)) return sceneRig.get(scene);
  const root = new T.Group();
  scene.add(root);
  const beam = (color, radius, spread) => {
    const lamp = new T.SpotLight(color, 0, radius, spread, 0.85, 2);
    root.add(lamp, lamp.target);
    return lamp;
  };
  const rig = {
    root,
    taxi: beam(0xffe3bf, 86, 0.39),
    landing: beam(0xfff7e9, 195, 0.168),
  };
  sceneRig.set(scene, rig);
  return rig;
}

const scratch = new T.Vector3();
const colors = {
  red: [1, 0.017, 0.006],
  green: [0.004, 1, 0.13],
  warm: [1, 0.803, 0.581],
  white: [0.91, 0.962, 1],
};

export function aircraftLights(scene, exterior, shape) {
  const emitters = [],
    rig = forwardBeams(scene);
  const { H, L, r, tall } = shape;
  function lamp(type, position, color, radius, direction = 0, joint = null) {
    emitters.push({
      type,
      position,
      color: colors[color],
      radius,
      direction,
      joint,
    });
  }
  lamp("beacon", [0, H + r * tall + 0.083, -L * 0.057], "red", 0.93);
  lamp("beacon", [0, H - r * tall - 0.09, -L * 0.094], "red", 0.82);
  lamp(
    "navLight",
    [0, H + r * tall * 0.767, L * 0.5 + 0.015],
    "white",
    0.485,
    1,
  );
  lamp("strobe", [0, H + r * tall * 0.815, L * 0.493], "white", 1.046, 1);
  let points, positions, intensities;
  function assemble() {
    const geom = new T.BufferGeometry();
    positions = new T.BufferAttribute(
      new Float32Array(emitters.length * 3),
      3,
    ).setUsage(T.DynamicDrawUsage);
    intensities = new T.BufferAttribute(
      new Float32Array(emitters.length),
      1,
    ).setUsage(T.DynamicDrawUsage);
    geom.setAttribute("position", positions);
    geom.setAttribute("power", intensities);
    geom.setAttribute(
      "lampColor",
      new T.Float32BufferAttribute(
        emitters.flatMap((l) => l.color),
        3,
      ),
    );
    geom.setAttribute(
      "sizeAndFacing",
      new T.Float32BufferAttribute(
        emitters.flatMap((l) => [l.radius, l.direction]),
        2,
      ),
    );
    // A light's white centre and scattered light share a single draw call.
    const material = new T.ShaderMaterial({
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
      vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec3 lampColor;
      attribute vec2 sizeAndFacing;
      attribute float power;
      varying vec3 vLamp;
      varying float vPower;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        vec3 viewAxis=normalize(modelViewMatrix[2].xyz);
        float cone=dot(viewAxis,normalize(-p.xyz))*sizeAndFacing.y;
        vLamp=lampColor;
        vPower=power*(sizeAndFacing.y==0.?1.:smoothstep(.22,.92,cone));
        gl_PointSize=clamp(1060.*sizeAndFacing.x/max(-p.z,1.),5.,78.);
        gl_Position=projectionMatrix*p;
        #include <logdepthbuf_vertex>
      }`,
      fragmentShader: `
      #include <logdepthbuf_pars_fragment>
      varying vec3 vLamp;
      varying float vPower;
      void main(){
        #include <logdepthbuf_fragment>
        vec2 p=gl_PointCoord*2.-1.;
        float d=dot(p,p);
        float a=vPower*(exp(-d*150.)*1.52+exp(-d*16.)*.38+exp(-d*5.)*.118);
        gl_FragColor=vec4(mix(vLamp,vec3(1.),.37*exp(-d*250.)),clamp(a,0.,1.));
      }`,
    });
    points = new T.Points(geom, material);
    points.frustumCulled = false;
    points.renderOrder = 7;
    exterior.add(points);
  }
  function update(f) {
    if (!f) {
      if (points) points.visible = false;
      if (rig.owner === exterior) {
        rig.landing.intensity = rig.taxi.intensity = 0;
        rig.owner = null;
      }
      return;
    }
    const s = f.systems || {},
      clock = f.simTime ?? performance.now() * 0.001;
    const live = s.bus === undefined || !!s.bus;
    const taxi = live && s.taxiLight && f.gearPos > 0.97;
    const landing = live && s.landingLight;
    const blink = clock % 1.23;
    const state = {
      taxiLight: taxi,
      landingLight: landing,
      navLight: live && s.navLight,
      beacon: live && s.beacon && clock % 1.09 < 0.15,
      strobe:
        live && s.strobe && (blink < 0.09 || (blink > 0.174 && blink < 0.269)),
    };
    if (!points) assemble();
    points.visible = Object.values(state).some(Boolean);
    if (points.visible) {
      for (const [i, l] of emitters.entries()) {
        scratch.fromArray(l.position);
        if (l.joint) {
          // The wing pivot and nose-wheel hinge are in airframe coordinates.
          scratch.y -= l.joint.position.y;
          scratch.applyQuaternion(l.joint.quaternion);
          scratch.y += l.joint.position.y;
        }
        positions.setXYZ(i, scratch.x, scratch.y, scratch.z);
        intensities.setX(i, state[l.type] ? 1 : 0);
      }
      positions.needsUpdate = intensities.needsUpdate = true;
    }
    rig.owner = exterior;
    rig.taxi.intensity = taxi ? 438 : 0;
    rig.landing.intensity = landing ? 4100 : 0;
    if (!taxi && !landing) return;
    rig.root.position.set(f.x, f.y, f.z);
    rig.root.rotation.set(f.pitch, -f.h, -f.bank, "YXZ");
    rig.taxi.position.set(0, 1.35, -L * 0.39);
    rig.taxi.target.position.set(5 * (f.steering || 0), -0.51, -L * 0.39 - 19);
    // Two leading-edge landing lamps are treated as one combined forward cone.
    rig.landing.position.set(0, H - r * 0.46, -L * 0.394);
    rig.landing.target.position.set(0, -0.82, -L * 0.394 - 51);
  }
  return { lamp, update };
}
