"""Sample Mapzen Terrarium z12 elevation at 31.25 m in the central Bay."""

from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from scipy.ndimage import map_coordinates
import numpy as np
from geo import get_tile

# Coordinates are integral multiples of 31.25m, aligned to the outer z10 grid.
zoom = 12
n = 1281
d = np.arange(n) * 31.25
xx = ((d - 18000) / 88250 - 122.375 + 180) / 360 * 2**zoom
yy = (1 - np.arcsinh(np.tan(np.radians(37.62 - (d - 31000) / 111000))) / np.pi) * 2 ** (
    zoom - 1
)
x0, x1 = int(xx.min()), int(xx.max() + 1)
y0, y1 = int(yy.min()), int(yy.max() + 1)


def get(xy):
    x, y = xy
    return get_tile((x, y, 12))


with ThreadPoolExecutor(5) as pool:
    tiles = list(pool.map(get, [(x, y) for y in range(y0, y1) for x in range(x0, x1)]))
h = np.block([tiles[i : i + x1 - x0] for i in range(0, len(tiles), x1 - x0)])
z, x = np.meshgrid((yy - y0) * 256 - 0.5, (xx - x0) * 256 - 0.5, indexing="ij")
grid = map_coordinates(h, [z, x], order=1)
print(x0, x1, y0, y1, grid.min(), grid.max(), grid.mean(), flush=True)
np.rint(np.clip(grid, -15, 3000) * 2).astype("<i2").tofile("data/city-relief.bin")
