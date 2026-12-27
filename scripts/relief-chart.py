"""Build chart relief from the DEM, independent of no-data holes in photography."""

from PIL import Image
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
import json
from pathlib import Path


def load(name, side):
    return np.fromfile(f"data/{name}.bin", dtype="<i2").reshape(
        side, side
    ) * np.float32(0.5)


def sample(a, sx, sz, spacing=1, x=0, z=0):
    center = (a.shape[0] - 1) * 0.5
    return map_coordinates(
        a,
        [center + (sz - z) / spacing, center + (sx - x) / spacing],
        order=1,
        mode="nearest",
    )


def blend(A, B, dist, begin, end):
    f = np.clip((dist - begin) / (end - begin), 0, 1)
    return (1 - f) * A + f * B


nx_chart, nz_chart = 4000, 2400
step = 418
j, i = np.mgrid[:nz_chart, :nx_chart]
x = (i - nx_chart / 2).astype("float32") * step + 175000
z = (j - nz_chart / 2).astype("float32") * step + 174000
h = sample(load("terrain7", 1601), x, z, 1000)
atlas = load("city-west-heights", 2052)
regions = json.loads(Path("data/city-west-heights.json").read_text())
for _, cx, cz, dx, count, c, r in regions:
    patch = atlas[r : r + count, c : c + count]
    sz = (count - 1) * 0.5 * dx
    h = blend(
        h,
        sample(patch, x, z, dx, cx, cz),
        np.maximum(abs(x - cx), abs(z - cz)),
        sz,
        sz * 0.9,
    )
h = blend(
    h,
    sample(load("terrain10", 1601), x, z, 125),
    np.maximum(abs(x), abs(z)),
    98000,
    94000,
)
h = blend(
    h,
    sample(load("city-relief", 1281), x, z, 31.25, 2000, -11000),
    np.maximum(abs(x - 2000), abs(z + 11000)),
    19600,
    18600,
)
for source, width in [
    ("sierra", 2052),
    ("yosemite", 1538),
    ("coast", 1538),
    ("angeles", 2052),
    ("diego", 2052),
]:
    dem = (
        np.fromfile(f"data/{source}-relief.bin", dtype="<i2")
        .reshape(-1, width)
        .cumsum(axis=1, dtype=np.int32)
    )
    for _, X, Z, spacing, nx, nz, left, top, _zoom in sorted(
        json.loads(Path(f"data/{source}-grids.json").read_text()),
        key=lambda grid: -grid[3],
    ):
        region = (
            (x >= X)
            & (x <= X + (nx - 1) * spacing)
            & (z >= Z)
            & (z <= Z + (nz - 1) * spacing)
        )
        px = (x[region] - X) / spacing
        pz = (z[region] - Z) / spacing
        delta = np.minimum(np.minimum(px, nx - 1 - px), np.minimum(pz, nz - 1 - pz))
        ph = map_coordinates(
            dem[top : top + nz, left : left + nx], [pz, px], order=1, mode="nearest"
        )
        weight = np.clip(delta / 22, 0, 1)
        h[region] += (ph - h[region]) * weight
for stem in ("mountain", "water", "southern", "pacific", "socal", "southcoast"):
    if stem not in ("pacific", "socal", "southcoast"):
        mask = np.unpackbits(
            np.fromfile(f"data/{stem}-mask.bin", dtype=np.uint8)
        ).reshape((4096, 4096))
    if stem in ("pacific", "socal", "southcoast"):
        mask = (
            np.fromfile(f"data/{stem}-distance.bin", dtype=np.uint8).reshape(4096, 4096)
            >= 128
        )
    for X, Z, stepSize, U, V, W, H in json.loads(
        Path(f"data/{stem}-regions.json").read_text()
    ):
        col = ((x - X) // stepSize).astype("int32")
        row = ((z - Z) // stepSize).astype("int32")
        valid = (col >= 0) & (row >= 0) & (col < W) & (row < H)
        wet = mask[V + row[valid], U + col[valid]] == 0
        h[valid] = np.where(wet, -0.5, np.maximum(h[valid], 0.6))
north, east = np.gradient(gaussian_filter(h, 1.1))
shade = np.clip((north + east) / step, -0.56, 0.64)
contour = np.where((np.mod(h, 200) < 15) & (h > 150), -6, 0)
t = np.clip(h / 1950, 0, 1)
land = (
    np.stack([45 + 68 * t, 80 + 35 * t, 78 + t * 14], axis=2)
    + (shade * 65 + contour)[:, :, None]
)
water = np.stack([13 + 0 * t, 44 + 0 * t, 64 + 0 * t], axis=2)
shore = np.maximum(0, gaussian_filter((h > 0).astype("float32"), 2) - (h > 0))
out = np.where((h > 0)[:, :, None], land, water + shore[:, :, None] * 47)
Image.fromarray(np.clip(out, 0, 255).astype("uint8")).quantize(
    96, dither=Image.Dither.NONE
).save("data/relief-chart.png")
