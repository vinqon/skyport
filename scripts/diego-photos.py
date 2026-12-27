"""Assemble unmodified TNM aerial tiles for offline, on-demand use."""

from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import runpy, struct, json, time

base = runpy.run_path(str(Path(__file__).with_name("city-tiles.py")))
tile = base["tile"]
areas = [
    ("corridor", 10, 350000, 408000, 526000, 560000),
    ("coast", 12, 425000, 494000, 480000, 557000),
    ("orange", 13, 380000, 428000, 414000, 455000),
    ("bay", 14, 451000, 537000, 470000, 550500),
    ("oceanside", 13, 414000, 477000, 442000, 504000),
    ("laguna", 13, 396000, 449000, 419000, 470000),
    ("jolla", 14, 444000, 523000, 460000, 536000),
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
            Path("data/diego-" + name + ".bin").write_bytes(stream)
            Path("data/diego-imagery.json").write_text(json.dumps(groups, indent=1))
