"""Generate east-central California's elevation atlas from Mapzen Terrarium."""

import runpy
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import json
import numpy as np

sample = runpy.run_path(str(Path(__file__).with_name("sierra-relief.py")))["sample"]
# Name, top left, step, dimensions, offset in extension texture, source zoom
patches = [
    ("Southern Sierra", 95000, -64000, 140.625, 1537, 1537, 0, 0, 10),
    ("Yosemite Valley", 231500, -21000, 18.75, 1281, 641, 0, 1537, 13),
    ("Yosemite high country", 215000, -42125, 62.5, 1025, 833, 0, 2178, 11),
    ("Fresno", 210000, 81000, 62.5, 513, 513, 1025, 2178, 11),
    ("Merced", 151000, 17000, 62.5, 513, 513, 0, 3011, 11),
]
if __name__ == "__main__":
    atlas = np.zeros((3524, 1538), dtype="<i2")
    with ThreadPoolExecutor(4) as pool:
        for name, x, z, d, n, m, i, j, L in patches:
            grid = sample(x, z, d, n, m, L, pool)
            print(name, grid.min(), grid.max(), flush=True)
            atlas[j : j + m, i : i + n] = grid
    delta = np.diff(atlas, axis=1, prepend=np.zeros((atlas.shape[0], 1), dtype="<i2"))
    delta.astype("<i2").tofile("data/yosemite-relief.bin")
    Path("data/yosemite-grids.json").write_text(json.dumps(patches, indent=1))
