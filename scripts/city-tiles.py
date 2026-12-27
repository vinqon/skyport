"""USGS The National Map orthoimagery tile groups. Preserve each JPEG as served.
The browser assembles each group using Web Mercator. No API keys required.
"""

from concurrent.futures import ThreadPoolExecutor
import math, subprocess, json, struct, io
from pathlib import Path
from PIL import Image


def tile(x, z, L):
    lon = -122.375 + x / 88250
    lat = 37.62 - z / 111000
    return (
        math.floor((lon + 180) / 360 * 2**L),
        math.floor(
            (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) * 2 ** (L - 1)
        ),
    )


def download(id):
    L, x, z = id
    f = Path(f"cache/citydev-tnm-{L}-{x}-{z}.jpg")
    if not f.is_file():
        url = f"https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{L}/{z}/{x}"
        data = subprocess.check_output(
            ["curl", "-fsSL", "--max-time", "40", "--retry", "3", url]
        )
        with Image.open(io.BytesIO(data)) as im:
            assert im.size == (256, 256)
            im.verify()
        f.write_bytes(data)
    return f.read_bytes()


regions = [
    ("eastbay", 14, 3500, -29900, 16900, -9000),
    ("monterey", 13, 34000, 105000, 55000, 124000),
    ("stockton", 13, 87000, -46000, 108000, -24000),
    ("modesto", 13, 112000, -11000, 134000, 9800),
    ("napa", 13, -3000, -80000, 19500, -60300),
    ("cruz", 13, 18600, 61000, 40000, 83000),
]
if __name__ == "__main__":
    groups = []
    with ThreadPoolExecutor(5) as pool:
        for name, L, x, z, X, Z in regions:
            x0, y0 = tile(x, z, L)
            x1, y1 = tile(X, Z, L)
            ids = [(L, i, j) for j in range(y0, y1 + 1) for i in range(x0, x1 + 1)]
            print(name, len(ids), flush=True)
            content = list(pool.map(download, ids))
            stream = b"".join(struct.pack("<I", len(data)) + data for data in content)
            print(name, len(stream), flush=True)
            groups.append((name, L, x0, y0, x1 - x0 + 1, y1 - y0 + 1, x, z, X, Z))
            Path(f"data/city-map-{name}.bin").write_bytes(stream)
    Path("data/city-map-groups.json").write_text(json.dumps(groups, indent=1))
