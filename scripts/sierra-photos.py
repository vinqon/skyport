"""Assemble unmodified TNM aerial tiles for offline, on-demand use."""

from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import runpy, struct, json, time

base = runpy.run_path(str(Path(__file__).with_name("city-tiles.py")))
tile = base["tile"]
areas = [
    ("range", 10, 60000, -248000, 280000, -28000),
    ("tahoe", 12, 181000, -196000, 239000, -133000),
    ("reno", 13, 216000, -221000, 240000, -199000),
    ("truckee", 13, 190000, -202000, 209000, -184000),
    ("north", 14, 196000, -185000, 217000, -171000),
    ("south", 14, 196000, -154000, 213000, -141000),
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
            Path("data/sierra-" + name + ".bin").write_bytes(stream)
            Path("data/sierra-imagery.json").write_text(json.dumps(groups, indent=1))
