import * as T from "three";
import { rod, mesh, face, texture, rng } from "./mesh.js";

let atlas;
function doors() {
  if (atlas) return atlas;
  // One 1.48 m × 2.32 m decal shared by all full-size emergency exits.
  // Viewed from the aircraft exterior on either side, arrows and type read
  // in their normal direction. No full-fuselage 8K maps are needed.
  atlas = texture(896, 1408, (c, w, h) => {
    const rnd = rng(214);
    function rect(x, y, w, h, r, fill, stroke = "", weight = 2) {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
      if (fill) {
        c.fillStyle = fill;
        c.fill();
      }
      if (stroke) {
        c.strokeStyle = stroke;
        c.lineWidth = weight;
        c.stroke();
      }
    }
    function words(x, y, text, sz, col = "#282b30") {
      c.font = "bold " + sz + "px Arial";
      c.textAlign = "center";
      c.fillStyle = col;
      c.fillText(text, x, y);
    }
    function fastener(x, y) {
      c.fillStyle = "#6a747b";
      c.beginPath();
      c.arc(x, y, 2.15, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#f8fafb";
      c.beginPath();
      c.arc(x - 0.35, y - 0.35, 1.51, 0, Math.PI * 2);
      c.fill();
    }
    rect(87, 56, 722, 1293, 116, "#f3f5f7", "#afbdc7", 1.65);
    rect(111, 73, 674, 1260, 104, "#e9edf1", "#f3f7f8", 3);
    rect(128, 83, 640, 1240, 91, "#303e46", "#919ba0", 3);
    rect(135, 92, 626, 1224, 84, "#e7ebed", "#0d1a22", 2.9);
    rect(141, 98, 614, 1212, 78, "#f0f3f5", "#d5dadd", 2.5);
    for (let y = 173; y < 1237; y += 26)
      for (let side of [-1, 1]) {
        fastener(448 + side * 333, y);
        fastener(448 + side * 289, y + 2);
      }
    for (let x = 206; x <= 712; x += 26)
      for (let dy of [66, 115, 1291, 1340]) fastener(x, dy);
    for (let y of [292, 672, 1113])
      for (const k of [-1, 1]) {
        const x = 448 + k * 328;
        rect(x - 29, y - 11, 58, 22, 4, "#e4e9eb", "#84929a", 1.2);
        rect(x - 11, y - 6, 22, 12, 2, "#a8b0b6");
      }
    for (const k of [-1, 1]) {
      rect(448 + k * 257 - 11, 406, 22, 42, 4, "#eef1f6", "#a0a9b2");
      fastener(448 + k * 257, 415);
      fastener(448 + k * 257, 439);
    }
    // Laminated porthole and stepped seal.
    rect(346, 298, 204, 253, 79, "#e5e9ec", "#97a2ad", 1.6);
    rect(357, 308, 182, 235, 70, "#9ca7ae", "#707b85", 4);
    rect(363, 315, 170, 221, 65, "#324253", "#0f161d", 5);
    const sky = c.createLinearGradient(0, 317, 0, 528);
    ["#254059", "#182c3c", "#496174", "#152433", "#293744"].forEach((s, i) =>
      sky?.addColorStop(i / 4, s),
    );
    rect(371, 322, 154, 207, 62, sky || "#223344", "#142635", 2.4);
    words(448, 204, "EXIT", 43, "#a62520");
    words(448, 226, "EMERGENCY EXIT", 13, "#a62520");
    // Recessed lift handle, operating direction arrow, inspection covers.
    rect(318, 679, 280, 94, 21, "#dfE4e7", "#a2acb1", 2);
    rect(331, 690, 254, 72, 14, "#747d82", "#5a656f", 1.8);
    rect(341, 697, 234, 49, 9, "#adbac1", "#7e8a93", 2.7);
    rect(355, 704, 204, 30, 5, "#e3e8ed", "#8899a1", 1.5);
    rect(398, 735, 125, 8, 3, "#5b6770");
    for (const x of [353, 564]) fastener(x, 719);
    words(457, 725, "LIFT", 14);
    words(455, 814, "DOOR HANDLE", 16);
    c.strokeStyle = "#bc3526";
    c.lineWidth = 8;
    c.beginPath();
    c.moveTo(569, 646);
    c.bezierCurveTo(427, 628, 337, 650, 287, 722);
    c.stroke();
    c.beginPath();
    c.moveTo(275, 746);
    c.lineTo(284, 701);
    c.lineTo(310, 720);
    c.closePath();
    c.fillStyle = "#bc3526";
    c.fill();
    words(455, 627, "OPEN", 18, "#a9221c");
    rect(555, 1022, 128, 58, 3, "#f1f3f2", "#67727e");
    words(619, 1040, "CAUTION", 13, "#a11e19");
    for (let i = 0; i < 4; i++)
      rect(572, 1047 + 6 * i, 80 + rnd() * 15, 2, 0, "#535e66");
    for (let y of [1138, 1186]) {
      rect(263, y, 71, 23, 6, "#b9c1c6", "#78838b");
      rect(271, y + 4, 48, 11, 3, "#65707a");
    }
    for (let i = 0; i < 1300; i++) {
      c.fillStyle = rnd() > 0.5 ? "#4656620b" : "#fcffff1a";
      c.fillRect(
        153 + rnd() * 592,
        138 + 1130 * rnd(),
        1 + rnd() * 4,
        0.7 + rnd() * 2.2,
      );
    }
  });
  return atlas;
}

export function coatUniforms(shape) {
  const [first, second, third, fourth, last] = shape.doorStations;
  return {
    fullDoors: { value: doors() },
    stationsZ: { value: new T.Vector4(first, second, third, fourth) },
    stationInfo: {
      value: new T.Vector4(
        last,
        shape.r * shape.tall,
        shape.composite ? 0.39 : 1,
        shape.d,
      ),
    },
  };
}

export const coatFunctions = `
uniform sampler2D fullDoors;
uniform vec4 stationsZ,stationInfo;
float servicePanel(float p){
 vec4 d=p-stationsZ;
 float a=abs(d.x)<abs(d.y)?d.x:d.y;
 float b=abs(d.z)<abs(d.w)?d.z:d.w;
 float c=abs(a)<abs(b)?a:b;
 float e=p-stationInfo.x;
 return abs(c)<abs(e)?c:e;
}
float fastener(float p,float width){
 float pe=abs(fract(p+.5)-.5);
 float px=max(.0001,fwidth(p)*.5);
 return (1.-smoothstep(max(0.,width-px),width+px,pe))*clamp(width/px,0.,1.);
}`;

export const coating = `
 float relative=servicePanel(partPosition.z)*-sign(partPosition.x);
 float wrap=(256.-abs(vMapUv.y-.5)*1024.)*stationInfo.y/163.;
 float secondDeck=step(4.,stationInfo.y)*step(2.,wrap);
 vec2 doorUV=vec2(relative/1.48+.5,(wrap-.71-secondDeck*2.56)/2.32+.5);
 vec2 edgeDist=abs(doorUV-.5);
 float door=0.;
 if(max(edgeDist.x,edgeDist.y)<.499){
    vec4 stamp=texture2D(fullDoors,doorUV);
    door=stamp.a;
    diffuseColor.rgb=mix(diffuseColor.rgb,stamp.rgb,door);
 }
 // Flush joints repeat along the pressure barrel; composite skins have
 // fewer visible fasteners. Fade the high frequencies before they alias.
 vec2 skinUV=vec2(partPosition.z,vMapUv.y*6.283185*stationInfo.y)/1.85;
 float coat=texture2D(coatDetail,skinUV).r-.845;
 float region=smoothstep(-.483,-.412,partPosition.z/dimensions.z);
 float strength=region*stationInfo.z*(1.-door);
 float sheetRib=fastener(skinUV.x*2.-.266,.0035);
 float longRib=fastener(skinUV.y-.132,.0029);
 float layer=fract(sin(dot(floor(skinUV*vec2(2.,1.)-.263),vec2(.83,93.37)))*4387.);
 float glaze=1.+strength*(coat*.74-.047*sheetRib-.051*longRib+.014*(layer-.5));
 float band=abs(partPosition.z+dimensions.z*.5-.655*stationInfo.w);
 float radome=1.-smoothstep(.655*stationInfo.w,.66*stationInfo.w,partPosition.z+dimensions.z*.5);
 vec2 decal=texture2D(coatDetail,skinUV*3.4).rg;
 diffuseColor.rgb*=glaze*(1.-.142*exp(-band*114.))*(1.-.035*radome);
 spec.x=clamp(.257+radome*.087-coat*strength*.29+.045*(layer-.5)+.047*decal.x,.168,.562);
 spec.y=.092;
`;

export const skinNormal = `
  vec3 aDir=axisLocal;
  vec3 nDir=cross(aDir,normal);
  float fade=(1.-smoothstep(.014,.132,max(fwidth(skinUV.x),fwidth(skinUV.y))))*region;
  float ripple=.0042*sin(16.1*skinUV.x+11.2*skinUV.y)+.0035*cos(35.2*skinUV.y);
  normal=normalize(normal+fade*(nDir*(ripple+(decal.r-.844)*.052)+aDir*.004*sin(12.57*skinUV.x)));
`;

// The navigation sensors stand out from the skin at grazing angles. The
// curved backing plates, probes and vane guard remain in the fuselage batch.
export function sensors(parent, shape, grid) {
  const { L, d, xyz } = shape;
  for (const side of [-1, 1]) {
    const tone = 0x667583,
      steel = 0xaab6c2;
    for (const [pos, azimuth] of [
      [1.18, 1.748],
      [1.458, 1.81],
      [1.741, 1.884],
    ]) {
      const z = -L * 0.5 + pos * d;
      const point = (u, v, t) => xyz(z + u, side * (azimuth + v / shape.r), t);
      const backing = (r, o, c) => {
        mesh(
          parent,
          grid(3, 19, (i, j) => {
            const t = (j * 2 * Math.PI) / 19;
            return point(
              ((r * i) / 3) * Math.sin(t),
              ((r * 0.78 * i) / 3) * Math.cos(t),
              o + i * 0.00075,
            );
          }),
          c,
        );
      };
      backing(0.089, 0.004, 0x76818c);
      backing(0.079, 0.009, 0xc3cad1);
      for (let n = 0; n < 6; n++) {
        const t = (n * Math.PI) / 3;
        rod(
          parent,
          tone,
          point(0.064 * Math.sin(t), 0.05 * Math.cos(t), 0.009),
          point(0.064 * Math.sin(t), 0.05 * Math.cos(t), 0.016),
          0.005,
          5,
        );
      }
      if (pos !== 1.741) {
        const base = point(0.004, 0, 0.013),
          bend = point(-0.057, 0, 0.117);
        rod(parent, steel, base, bend, 0.023, 9);
        rod(parent, 0x969d99, bend, point(-0.22, 0, 0.116), 0.014, 12);
        rod(
          parent,
          0x22292d,
          point(-0.206, 0, 0.116),
          point(-0.228, 0, 0.116),
          0.012,
          8,
        );
      } else {
        rod(
          parent,
          0x38404b,
          point(0, 0, 0.011),
          point(0, 0, 0.032),
          0.039,
          14,
        );
        face(parent, steel, [
          point(0, 0.014, 0.034),
          point(0.11, 0.034, 0.064),
          point(0.108, -0.012, 0.082),
          point(0, -0.012, 0.042),
        ]);
      }
    }
    const station = -L * 0.5 + d * 0.656;
    // Sparse radome hinge covers around the main perimeter seam.
    for (const theta of [0.645, 1.512, 2.381]) {
      const p = (offset, t) =>
        xyz(station + offset, side * (theta + t / shape.r), 0.007);
      face(parent, 0x86919b, [
        p(0.005, -0.041),
        p(0.023, -0.041),
        p(0.023, 0.041),
        p(0.005, 0.041),
      ]);
      for (let t of [-0.027, -0.009, 0.009, 0.027])
        rod(parent, steel, p(-0.006, t), p(0.033, t), 0.0044, 6);
    }
  }
}
