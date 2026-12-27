"""Sierra Nevada elevation, public Terrarium data at three map scales."""

from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import json
import numpy as np
from scipy.ndimage import map_coordinates
from geo import get_tile

# Name, top-left corner, x/z interval, grid dimensions, atlas origin, zoom
pieces = [
    ("Sierra", 50000, -252000, 156.25, 1537, 1537, 0, 0, 10),
    ("Tahoe", 194000, -189000, 62.5, 513, 833, 1538, 0, 11),
    ("Reno", 211500, -226000, 62.5, 513, 513, 1538, 834, 11),
    ("Emerald Bay", 192000, -156000, 31.25, 513, 513, 1538, 1348, 12),
    ("Donner", 173000, -207000, 62.5, 1025, 505, 0, 1538, 11),
    ("Carson", 224000, -179000, 62.5, 513, 505, 1025, 1538, 11),
]


def tile(p):
    import time

    for n in range(4):
        try:
            return get_tile(p)
        except Exception:
            if n == 3:
                raise
            time.sleep(1 + n)


def sample(x, z, step, n, m, zoom, pool):
    xx = ((np.arange(n) * step + x) / 88250 - 122.375 + 180) / 360 * 2**zoom
    yy = (
        1
        - np.arcsinh(np.tan(np.radians(37.62 - (np.arange(m) * step + z) / 111000)))
        / np.pi
    ) * 2 ** (zoom - 1)
    x0, x1 = int(xx.min() - 0.01), int(xx.max() + 1.01)
    y0, y1 = int(yy.min() - 0.01), int(yy.max() + 1.01)
    tiles = list(
        pool.map(tile, [(i, j, zoom) for j in range(y0, y1) for i in range(x0, x1)])
    )
    h = np.block([tiles[i : i + x1 - x0] for i in range(0, len(tiles), x1 - x0)])
    py, px = np.meshgrid((yy - y0) * 256 - 0.5, (xx - x0) * 256 - 0.5, indexing="ij")
    return np.rint(map_coordinates(h, [py, px], order=1)).astype("<i2")


if __name__ == "__main__":
    atlas = np.zeros((2044, 2052), dtype="<i2")
    with ThreadPoolExecutor(6) as pool:
        for name, x, z, step, n, m, i, j, L in pieces:
            h = sample(x, z, step, n, m, L, pool)
            print(name, h.min(), h.max(), np.median(h), flush=True)
            atlas[j : j + m, i : i + n] = h
    atlas.tofile("cache/sierra-raw.bin")
    # Delta coding helps the existing DEFLATE build avoid shipping full absolute heights.
    delta = np.diff(atlas, axis=1, prepend=np.zeros((2044, 1), dtype="<i2")).astype(
        "<i2"
    )
    delta.tofile("data/sierra-relief.bin")
    Path("data/sierra-grids.json").write_text(json.dumps(pieces, indent=1))
