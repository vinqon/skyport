"""Real terrain for the Monterey - Big Sur - SLO - Santa Maria corridor."""

import runpy, json
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import numpy as np

sample = runpy.run_path(str(Path(__file__).with_name("sierra-relief.py")))["sample"]
patches = [
    ("Central Coast", 5000, 99500, 156.25, 1409, 1601, 0, 0, 10),
    ("Big Sur", 30750, 126000, 31.25, 769, 993, 0, 1601, 12),
    ("Morro Bay", 124125, 240000, 31.25, 641, 705, 770, 1601, 12),
    ("Morro Rock", 131650, 249150, 4.6875, 601, 285, 770, 2306, 15),
    ("San Luis Obispo", 137000, 248000, 62.5, 513, 513, 0, 2594, 11),
    ("Santa Maria", 153000, 283000, 62.5, 513, 513, 513, 2594, 11),
    ("Bixby", 39600, 136400, 9.375, 481, 481, 1026, 2594, 14),
    ("Santa Lucia", 47500, 146000, 87.5, 801, 785, 0, 3107, 11),
    ("San Simeon", 90750, 207000, 62.5, 545, 785, 802, 3107, 11),
]
if __name__ == "__main__":
    atlas = np.zeros((3892, 1538), dtype="<i2")
    with ThreadPoolExecutor(5) as pool:
        for name, x, z, d, n, m, i, j, L in patches:
            grid = sample(x, z, d, n, m, L, pool)
            print(name, grid.min(), grid.max(), flush=True)
            atlas[j : j + m, i : i + n] = grid
    atlas.tofile("cache/coast-raw.bin")
    np.diff(atlas, axis=1, prepend=np.zeros((3892, 1), dtype="<i2")).astype(
        "<i2"
    ).tofile("data/coast-relief.bin")
    Path("data/coast-grids.json").write_text(json.dumps(patches, indent=1))
