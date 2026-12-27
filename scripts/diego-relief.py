"""Southern California terrain, shared GPU atlas with the Central Coast."""

import runpy, json
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import numpy as np

sample = runpy.run_path(str(Path(__file__).with_name("sierra-relief.py")))["sample"]
patches = [
    ("South Coast", 346000, 397000, 187.5, 1009, 929, 0, 0, 10),
    ("San Diego", 449000, 534500, 31.25, 769, 737, 1010, 0, 12),
    ("Orange County", 382000, 426000, 62.5, 529, 441, 1010, 738, 11),
    ("Oceanside", 411000, 476000, 75.0, 513, 441, 1539, 738, 11),
    ("Laguna Beach", 394000, 449500, 62.5, 457, 249, 0, 930, 11),
    ("La Jolla", 439000, 520000, 62.5, 529, 249, 457, 930, 11),
    ("Point Loma", 451000, 538500, 25.0, 273, 577, 1779, 0, 12),
]
if __name__ == "__main__":
    atlas = np.zeros((1180, 2052), dtype="<i2")
    with ThreadPoolExecutor(5) as pool:
        for name, x, z, d, n, m, i, j, L in patches:
            grid = sample(x, z, d, n, m, L, pool)
            if name in ("San Diego", "Point Loma"):
                # Remove isolated >60 m spikes in the flat North Island aprons.
                from scipy.ndimage import median_filter

                patch = (np.abs((np.arange(n) * d + x) - 457600)[None, :] < 650) & (
                    np.abs((np.arange(m) * d + z) - 545050)[:, None] < 680
                )
                local = median_filter(grid, 9)
                bad = patch & (grid > local + 32)
                grid[bad] = local[bad]
            print(name, grid.min(), grid.max(), flush=True)
            atlas[j : j + m, i : i + n] = np.maximum(-15, grid)
    delta = np.diff(atlas, axis=1, prepend=np.zeros((atlas.shape[0], 1), dtype="<i2"))
    delta.astype("<i2").tofile("data/diego-relief.bin")
    Path("data/diego-grids.json").write_text(json.dumps(patches, indent=1))
