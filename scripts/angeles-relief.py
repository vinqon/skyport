"""Southern California terrain, shared GPU atlas with the Central Coast."""

import runpy, json
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import numpy as np

sample = runpy.run_path(str(Path(__file__).with_name("sierra-relief.py")))["sample"]
patches = [
    ("Southern California", 125000, 259000, 187.5, 1793, 1249, 0, 0, 10),
    ("Los Angeles Basin", 322000, 370000, 62.5, 1281, 1025, 0, 1249, 11),
    ("Long Beach", 358000, 412000, 31.25, 769, 641, 1281, 1249, 12),
    ("LAX", 342000, 399500, 31.25, 769, 513, 1281, 1890, 12),
    ("Santa Barbara", 211000, 337000, 62.5, 769, 513, 0, 2274, 11),
    ("Ventura", 251000, 350000, 62.5, 513, 513, 769, 2274, 11),
    ("Hollywood Hills", 350000, 379000, 31.25, 769, 513, 1282, 2403, 12),
]
if __name__ == "__main__":
    atlas = np.zeros((2916, 2052), dtype="<i2")
    with ThreadPoolExecutor(5) as pool:
        for name, x, z, d, n, m, i, j, L in patches:
            grid = sample(x, z, d, n, m, L, pool)
            print(name, grid.min(), grid.max(), flush=True)
            atlas[j : j + m, i : i + n] = np.maximum(-15, grid)
    delta = np.diff(atlas, axis=1, prepend=np.zeros((atlas.shape[0], 1), dtype="<i2"))
    delta.astype("<i2").tofile("data/angeles-relief.bin")
    Path("data/angeles-grids.json").write_text(json.dumps(patches, indent=1))
