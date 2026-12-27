import { packedBytes } from "./packed.js";
import * as T from "three";
import { unzlibSync } from "fflate";
import groups from "../data/city-map-groups.json";
import eastbay from "../data/city-map-eastbay.bin";
import monterey from "../data/city-map-monterey.bin";
import stockton from "../data/city-map-stockton.bin";
import modesto from "../data/city-map-modesto.bin";
import napa from "../data/city-map-napa.bin";
import cruz from "../data/city-map-cruz.bin";

const packed = { eastbay, monterey, stockton, modesto, napa, cruz };
export const tiled = groups
  .filter(([name]) => packed[name])
  .map(([name, L, left, top, cols, rows, x, z, X, Z]) => ({
    name,
    L,
    left,
    top,
    cols,
    rows,
    x,
    z,
    w: X - x,
    h: Z - z,
  }));

// Keep each cache tile in its original encoding. Assemble the visible region
// once into a single texture. Pages fetches one file per area. The offline
// build reads its packed data directly.
export async function readTiles(item, packedSource = packed[item.name]) {
  const bytes =
    typeof packedSource === "function"
      ? await packedSource()
      : unzlibSync(packedBytes(packedSource));
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const surface = document.createElement("canvas");
  surface.width = 256 * item.cols;
  surface.height = 256 * item.rows;
  const ctx = surface.getContext("2d", { alpha: false });
  let offset = 0;
  const work = [];
  for (let i = 0; i < item.rows * item.cols; i++) {
    const n = view.getUint32(offset, true);
    offset += 4;
    const jpeg = bytes.subarray(offset, offset + n);
    offset += n;
    work.push(
      createImageBitmap(
        new Blob([jpeg], {
          type: jpeg[0] === 137 ? "image/png" : "image/jpeg",
        }),
      ).then((image) => {
        ctx.drawImage(
          image,
          (i % item.cols) * 256,
          Math.floor(i / item.cols) * 256,
        );
        image.close();
      }),
    );
  }
  await Promise.all(work);
  const tex = new T.CanvasTexture(surface);
  tex.anisotropy = 4;
  return tex;
}
