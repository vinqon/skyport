"""Build an aligned regional elevation atlas for the additional airport areas."""

from concurrent.futures import ThreadPoolExecutor
import json
from scipy.ndimage import map_coordinates
import numpy as np
from geo import get_tile

# Centre, spacing and source zoom. Detailed patches are packed in one atlas.
regions = [
    ("Northern California", 48000, -5000, 312.5, 9),
    ("East Bay", 13125, -20000, 46.875, 11),
    ("Sacramento", 73000, -113000, 62.5, 11),
    ("Monterey", 44875, 114875, 31.25, 12),
    ("Salinas", 62375, 103125, 62.5, 11),
    ("Stockton", 98500, -35625, 62.5, 11),
    ("Santa Rosa", -34000, -95000, 62.5, 11),
    ("Santa Cruz", 29500, 74875, 62.5, 11),
    ("Napa", 8375, -69000, 62.5, 11),
    ("Modesto", 124875, -2500, 62.5, 11),
    ("Richmond", 0, -44375, 62.5, 11),
    ("San Jose", 38500, 28250, 62.5, 11),
    ("Fremont", 33000, 4500, 62.5, 11),
]


def sample(x, z, n, step, zoom, pool):
    delta = (np.arange(n) - (n - 1) * 0.5) * step
    xx = ((delta + x) / 88250 - 122.375 + 180) / 360 * 2**zoom
    yy = (
        1 - np.arcsinh(np.tan(np.radians(37.62 - (delta + z) / 111000))) / np.pi
    ) * 2 ** (zoom - 1)
    x0, x1 = int(xx.min()), int(xx.max() + 1)
    y0, y1 = int(yy.min()), int(yy.max() + 1)
    tiles = list(
        pool.map(get_tile, [(x, y, zoom) for y in range(y0, y1) for x in range(x0, x1)])
    )
    h = np.block([tiles[i : i + x1 - x0] for i in range(0, len(tiles), x1 - x0)])
    py, px = np.meshgrid((yy - y0) * 256 - 0.5, (xx - x0) * 256 - 0.5, indexing="ij")
    grid = map_coordinates(h, [py, px], order=1)
    return np.rint(np.clip(grid, -15, 5500) * 2).astype("<i2")


atlas = np.zeros((2052, 2052), dtype="<i2")
data = []
with ThreadPoolExecutor(5) as pool:
    positions = [(0, 0)] + [
        (x, y) for y in range(4) for x in range(4) if x > 1 or y > 1
    ]
    for i, (name, x, z, step, zoom) in enumerate(regions):
        n = 1025 if i == 0 else 513
        a, b = [p * 513 for p in positions[i]]
        grid = sample(x, z, n, step, zoom, pool)
        print(name, grid.min(), grid.max(), flush=True)
        atlas[b : b + n, a : a + n] = grid
        data.append([name, x, z, step, n, a, b])
atlas.tofile("data/city-west-heights.bin")
json.dump(data, open("data/city-west-heights.json", "w"), indent=1)
