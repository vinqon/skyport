"""USGS 1.9 m urban map layers, packed for local aerial views."""

from concurrent.futures import ThreadPoolExecutor
import runpy
import os
import json, struct, time
from pathlib import Path

base = runpy.run_path(str(Path(__file__).with_name("city-tiles.py")))
tile, download = base["tile"], base["download"]
places = [("sign", 357708, 386935, 790, 700), ("dome", 359586, 388698, 790, 720)]


def fetch(i):
    for n in range(3):
        try:
            return download(i)
        except Exception:
            if n == 2:
                raise
            time.sleep(n + 2)


groups = []
with ThreadPoolExecutor(4) as pool:
    for name, x, z, w, h in places:
        x0, y0 = tile(x - w, z - h, 16)
        x1, y1 = tile(x + w, z + h, 16)
        ids = [(16, i, j) for j in range(y0, y1 + 1) for i in range(x0, x1 + 1)]
        print(name, len(ids), flush=True)
        content = list(pool.map(fetch, ids))
        stream = b"".join(struct.pack("<I", len(data)) + data for data in content)
        print(name, len(stream), flush=True)
        groups.append((name, x0, y0, x1 - x0 + 1, y1 - y0 + 1))
        Path(f"data/angeles-close-{name}.bin").write_bytes(stream)
Path("data/angeles-close.json").write_text(json.dumps(groups, indent=1))
