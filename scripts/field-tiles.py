"""Bundle original USGS map tiles for airport close-ups without resampling."""

from concurrent.futures import ThreadPoolExecutor
import math, subprocess, json, struct, io, runpy
from pathlib import Path
from PIL import Image

airports = runpy.run_path(str(Path(__file__).with_name("airport-images.py")))[
    "airports"
]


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
            [
                "curl",
                "-fsSL",
                "--max-time",
                "18",
                "--retry",
                "2",
                "--retry-all-errors",
                url,
            ]
        )
        with Image.open(io.BytesIO(data)) as im:
            assert im.size == (256, 256)
            im.verify()
        f.write_bytes(data)
    return f.read_bytes()


if __name__ == "__main__":
    with ThreadPoolExecutor(4) as pool:
        for name, x, z, width in airports():
            if name not in (
                "KSMF",
                "KSTS",
                "KAPC",
                "KMOD",
                "KTVL",
                "KTRK",
                "KMHR",
                "KRNO",
                "KMER",
                "KFAT",
                "KSBP",
                "KSMX",
                "KSBA",
                "KLAX",
                "KLGB",
                "KSNA",
                "KSAN",
            ):
                continue
            L = 15
            r = 2870 if name == "KLAX" else 2320 if name == "KSMF" else 1930
            x0, y0 = tile(x - r, z - r, L)
            x1, y1 = tile(x + r, z + r, L)
            ids = [(L, i, j) for j in range(y0, y1 + 1) for i in range(x0, x1 + 1)]
            print(name, len(ids), flush=True)
            try:
                content = list(pool.map(download, ids))
            except Exception as e:
                print(e, flush=True)
                continue
            stream = b"".join(struct.pack("<I", len(data)) + data for data in content)
            print(name, len(stream), flush=True)
            Path(f"cache/near-{name}.bin").write_bytes(stream)
            Path(f"cache/near-{name}.json").write_text(
                json.dumps(
                    (
                        name,
                        L,
                        x0,
                        y0,
                        x1 - x0 + 1,
                        y1 - y0 + 1,
                        x - r,
                        z - r,
                        x + r,
                        z + r,
                    )
                )
            )
