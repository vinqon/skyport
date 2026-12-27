import { urbanDetail } from "./city-close.js";
import { inland } from "./city-inland.js";
import { boroughs } from "./city-boroughs.js";
import { foliage } from "./city-foliage.js";
import * as T from "three";
import { rng } from "./mesh.js";
import { height, blocked, obstacle } from "./world.js";
import groves from "../data/groves.json";
import { neighborhoods } from "./city-neighborhoods.js";
import { landmarks } from "./city-landmarks.js";
import { bridges } from "./city-bridges.js";

export function buildCity(scene) {
  neighborhoods(scene);
  urbanDetail(scene);
  landmarks(scene);
  boroughs(scene);
  inland(scene);
  bridges(scene);
  foliage(scene);
  const canopy = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshLambertMaterial(),
    groves.length,
  );
  const rand = rng(719),
    tree = new T.Object3D(),
    color = new T.Color();
  let n = 0;
  for (const [x, z] of groves) {
    const y = height(x, z);
    if (y < 4 || blocked(x, z, y + 2)) continue;
    const r = 2.8 + rand() * 4.2,
      h = 5 + rand() * 12;
    tree.position.set(x, y + 0.45 * h, z);
    tree.scale.set(r, h * 0.59, r);
    tree.rotation.y = rand() * Math.PI;
    tree.updateMatrix();
    canopy.setMatrixAt(n, tree.matrix);
    canopy.setColorAt(
      n++,
      color.setHSL(
        0.228 + rand() * 0.055,
        0.28 + rand() * 0.15,
        0.186 + rand() * 0.11,
      ),
    );
    obstacle(x, z, r * 1.4, r * 1.4, h + y);
  }
  canopy.count = n;
  scene.add(canopy);
}
