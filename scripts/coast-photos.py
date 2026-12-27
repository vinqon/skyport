"""Assemble unmodified TNM aerial tiles for offline, on-demand use."""

from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import runpy, struct, json, time

base = runpy.run_path(str(Path(__file__).with_name("city-tiles.py")))
tile = base["tile"]
areas = [
    ("central", 10, 10000, 98000, 218000, 340000),
    ("sur", 13, 32500, 122000, 57000, 155000),
    ("slo", 13, 129000, 241000, 164000, 275000),
    ("smx", 13, 153000, 284000, 181000, 309000),
    ("bixby", 16, 40200, 137500, 43100, 140200),
    ("morro", 15, 130200, 247400, 136500, 253000),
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
            Path("data/coast-" + name + ".bin").write_bytes(stream)
            Path("data/coast-imagery.json").write_text(json.dumps(groups, indent=1))
