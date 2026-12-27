"""Assemble unmodified TNM aerial tiles for offline, on-demand use."""

from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import runpy, struct, json, time

base = runpy.run_path(str(Path(__file__).with_name("city-tiles.py")))
tile = base["tile"]
areas = [
    ("southland", 10, 135000, 264000, 445000, 482000),
    ("basin", 12, 324000, 370000, 401000, 430000),
    ("downtown", 15, 360000, 392800, 367000, 399000),
    ("sba", 13, 212000, 345000, 243000, 362000),
    ("harbour", 14, 360000, 419500, 377000, 428000),
    ("ventura", 12, 250000, 354000, 282000, 384000),
    ("hollywood", 14, 349000, 380500, 366000, 392500),
]


def load(p):
    for n in range(4):
        try:
            return base["download"](p)
        except Exception:
            if n == 3:
                raise
            time.sleep(n + 1)


if __name__ == "__main__":
    groups = []
    with ThreadPoolExecutor(5) as pool:
        for name, L, x, z, X, Z in areas:
            x0, y0 = tile(x, z, L)
            x1, y1 = tile(X, Z, L)
            ids = [(L, i, j) for j in range(y0, y1 + 1) for i in range(x0, x1 + 1)]
            print(name, len(ids), flush=True)
            content = list(pool.map(load, ids))
            stream = b"".join(struct.pack("<I", len(buf)) + buf for buf in content)
            print(name, len(stream), flush=True)
            groups.append([name, L, x0, y0, x1 - x0 + 1, y1 - y0 + 1, x, z, X, Z])
            Path("data/angeles-" + name + ".bin").write_bytes(stream)
            Path("data/angeles-imagery.json").write_text(json.dumps(groups, indent=1))
