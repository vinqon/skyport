import * as T from "three";
import { texture, rng } from "./mesh.js";
let shared;
// A metre-sized tile of paint joins and flush rivets, filtered down to a
// nearly uniform colour at a distance so fast passes don't shimmer.
export function detailMap() {
  if (shared) return shared;
  shared = texture(512, 512, (c, w, h) => {
    const rnd = rng(31);
    c.fillStyle = "#d8d8d8";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 4800; i++) {
      c.fillStyle = rnd() > 0.5 ? "#151e2d10" : "#ffffff25";
      c.fillRect(rnd() * w, rnd() * h, 0.75 + rnd(), 0.44 + rnd() * 1.8);
    }
    for (let j = 0; j < 2; j++) {
      c.save();
      if (j) {
        c.translate(w, 0);
        c.rotate(Math.PI / 2);
      }
      for (let x of [68, 324]) {
        c.fillStyle = "#3a424d67";
        c.fillRect(x, 0, 1.2, h);
        c.fillStyle = "#f3fcff92";
        c.fillRect(x + 1.4, 0, 1.2, h);
        for (let k of [-1, 1])
          for (let i = 0; i < 32; i++) {
            const X = x + 6 * k;
            c.fillStyle = "#4c5961af";
            c.fillRect(X, i * 16 + 3, 2.2, 2.3);
            c.fillStyle = "#f4f6fa";
            c.fillRect(X + 1.3, i * 16 + 5.1, 1.7, 1.3);
          }
      }
      c.restore();
    }
  });
  shared.colorSpace = T.NoColorSpace;
  shared.wrapS = shared.wrapT = T.RepeatWrapping;
  return shared;
}

// Service markings share the existing livery texture and do not require a
// separate mesh, material, or texture per aircraft.
export function stencils(c, a, w, L, d, side) {
  const S = w / L;
  function mark(x, y, width, height) {
    c.strokeStyle = "#35435789";
    c.lineWidth = 0.8;
    c.beginPath();
    c.roundRect(
      x - width / 2,
      y - height / 2,
      width,
      height,
      Math.min(height * 0.25, 3),
    );
    c.stroke();
    c.fillStyle = "#59646ade";
    for (let k of [-1, 1])
      for (let j of [-1, 1])
        c.fillRect(
          x + k * (width / 2 - 1.6) - 0.5,
          y + j * (height / 2 - 1.6) - 0.5,
          1,
          1,
        );
    c.fillStyle = "#7b879176";
    c.fillRect(x - width * 0.27, y - height * 0.16, width * 0.54, 0.68);
    c.fillStyle = "#5c6a76a0";
    c.fillRect(x - width * 0.27, y + height * 0.04, width * 0.43, 0.81);
  }
  for (const [x, y, width, h] of [
    [1.098 * d, 312, 0.228, 13],
    [1.415 * d, 343, 0.398, 21],
    [1.07 * d, 281, 0.19, 8],
    [0.955 * d, 243, 0.13, 6],
    [1.641 * d, 251, 0.28, 11],
  ])
    mark(x * S, y, width * S, h);
  for (let i = 0; i < 5; i++) {
    c.fillStyle = "#cf382cba";
    c.fillRect((1.443 * d + i * 0.056) * S, 261, 1.9, 2.1);
  }
  for (let i = 0; i < 17; i++) {
    let y = 14 + i * 30;
    c.fillStyle = "#515d65ae";
    c.fillRect(0.66 * d * S, y, 0.041 * S, 1.65);
  }
  const row = a.i === 4 ? [0, -101] : [0];
  const rand = rng(70 + side);
  for (const y of row)
    for (let i = 0; i < 95; i++) {
      let x = (0.168 + 0.624 * rand()) * w;
      c.fillStyle = "rgba(60,63,66," + (0.004 + 0.023 * rand()) + ")";
      c.fillRect(x, 216 + y, 0.96 + rand() * 3, rand() * 96);
    }
  const serviceX = (0.5 - a.door / L) * w;
  mark(serviceX + 0.32 * S, 300, 0.54 * S, 16);
  if (side > 0) {
    for (let x of [0.2, 0.35, 0.671, 0.69, 0.811])
      mark(x * w, 332, 0.431 * S, 15);
  }
}
