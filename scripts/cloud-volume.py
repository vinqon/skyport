"""Generate seamless scalar fields for the cumulus density and light samples."""

from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

rng = np.random.default_rng(201712)
shape = (64, 128, 128)


def smooth(sigma):
    f = gaussian_filter(rng.standard_normal(shape).astype("f"), sigma, mode="wrap")
    return (f - f.mean()) / f.std()


def cells(period):
    dims = np.array(shape)
    centres = rng.random((int(dims.prod() / period**3), 3)) * dims
    tree = cKDTree(centres, boxsize=dims)
    layers = []
    for j in range(0, dims[0], 8):
        xyz = np.mgrid[j : j + 8, :128, :128].reshape(3, -1).T
        layers.append(tree.query(xyz, workers=3)[0].reshape(8, 128, 128))
    field = np.concatenate(layers)
    return (field - field.mean()) / field.std()


# The two octaves of cell boundaries erode softer bodies and give a
# rounded, irregular outline. Both dimensions of the XY tile repeat.
field = (
    0.51 * smooth(10.0)
    + 0.22 * smooth(4.0)
    + 0.09 * smooth(1.5)
    - 0.27 * cells(14)
    - 0.13 * cells(6)
    - 0.10 * cells(3)
)
data = np.round(np.clip(125 + 54 * field, 0, 255)).astype(np.uint8)
print(np.percentile(data, [5, 20, 50, 70, 85, 95]))
Path("data/cloud-volume.bin").write_bytes(data.tobytes())
