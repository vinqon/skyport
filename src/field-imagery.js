import * as T from "three";
import { readTiles } from "./city-tile-cache.js";
import metadata from "../data/field-imagery.json";
import KSMF from "../data/field-KSMF.bin";
import KSTS from "../data/field-KSTS.bin";
import KAPC from "../data/field-KAPC.bin";
import KMOD from "../data/field-KMOD.bin";
import KMRY from "../data/field-KMRY.jpg";
import KSCK from "../data/field-KSCK.jpg";
import KNUQ from "../data/field-KNUQ.jpg";
import KOAK from "../data/field-KOAK.jpg";
import KSJC from "../data/field-KSJC.jpg";
import KTVL from "../data/field-KTVL.bin";
import KTRK from "../data/field-KTRK.bin";
import KMHR from "../data/field-KMHR.bin";
import KRNO from "../data/field-KRNO.bin";
import KMER from "../data/field-KMER.bin";
import KFAT from "../data/field-KFAT.bin";
import KSBP from "../data/field-KSBP.bin";
import KSMX from "../data/field-KSMX.bin";
import KSBA from "../data/field-KSBA.bin";
import KLAX from "../data/field-KLAX.bin";
import KLGB from "../data/field-KLGB.bin";
import KSNA from "../data/field-KSNA.bin";
import KSAN from "../data/field-KSAN.bin";
const tiles = {
  KSNA,
  KSAN,
  KSBA,
  KLAX,
  KLGB,
  KSBP,
  KSMX,
  KFAT,
  KMER,
  KTVL,
  KTRK,
  KMHR,
  KRNO,
  KSMF,
  KSTS,
  KAPC,
  KMOD,
  KMRY,
  KSCK,
  KNUQ,
  KOAK,
  KSJC,
};

// Only decode when approaching a new field. Do not install stale texture data
// if the pilot moves straight to another airport via a practice shortcut.
export function addFieldPhotos(uniforms) {
  const loader = new T.TextureLoader();
  const slot = (uniforms.airportInset = { value: uniforms.westPhoto.value });
  const bounds = (uniforms.insetFrame = {
    value: new T.Vector4(-1e7, -1e7, 1, 1),
  });
  const scale = (uniforms.insetZoom = { value: 0 });
  let active = null,
    requested = null;
  return (camera) => {
    const { x, z } = camera.position;
    let best,
      dist = 14500;
    for (const [id, p] of Object.entries(metadata)) {
      const d = Math.hypot(x - p.cx, z - p.cz) - (requested === id ? 1800 : 0);
      if (d < dist) {
        dist = d;
        best = id;
      }
    }
    if (!best || requested === best) return;
    requested = best;
    if (active === best) return;
    const tile = metadata[best];
    const job = tile.L
      ? readTiles({ ...tile, name: best }, tiles[best])
      : loader.loadAsync(tiles[best]);
    job
      .then((tex) => {
        if (best !== requested) {
          tex.dispose();
          return;
        }
        if (active) slot.value.dispose();
        active = best;
        tex.anisotropy = 4;
        slot.value = tex;
        scale.value = tile.L ? 2 ** tile.L : 0;
        if (tile.L) bounds.value.set(tile.left, tile.top, tile.cols, tile.rows);
        else
          bounds.value.set(
            tile.cx - tile.width / 2,
            tile.cz - tile.width / 2,
            tile.width,
            tile.width,
          );
      })
      .catch((e) => console.warn("Unable to load " + best + " imagery", e));
  };
}
