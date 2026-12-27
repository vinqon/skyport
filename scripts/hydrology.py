"""Compile surface water classification from the Census Bureau TIGER/Line release."""

from pathlib import Path
import subprocess, io, zipfile, shapefile
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw


def get(name):
    cache = Path("cache") / name.split("/")[-1]
    if not cache.exists():
        response = subprocess.check_output(
            [
                "curl",
                "-fsSL",
                "--max-time",
                "55",
                "--retry",
                "2",
                f"https://www2.census.gov/geo/tiger/TIGER2025/{name}",
            ]
        )
        zipfile.ZipFile(io.BytesIO(response)).testzip()
        cache.write_bytes(response)
    return cache


counties = "001 005 007 009 011 013 017 021 033 041 047 053 055 061 067 069 075 077 081 085 087 095 097 099 101 113 115".split()
if __name__ == "__main__":
    with ThreadPoolExecutor(4) as p:
        for result in p.map(
            get,
            ["COUNTY/tl_2025_us_county.zip"]
            + [f"AREAWATER/tl_2025_06{id}_areawater.zip" for id in counties],
        ):
            print(result, result.stat().st_size, flush=True)

# 0 is water, 255 land. Use the unaltered elevation outside this area.
regions = [
    [-56000, -148000, 70, 0, 0, 3072, 4096],
    [-14500, -36100, 30, 3072, 0, 1024, 2048],
    [32500, 100000, 21, 3072, 2048, 1024, 1024],
    [16500, 14900, 28, 3072, 3072, 1024, 1024],
]


def contours(item):
    a = np.array(item.points)
    a[:, 0] = (a[:, 0] + 122.375) * 88250
    a[:, 1] = (37.62 - a[:, 1]) * 111000
    for path in np.split(a, item.parts[1:]):
        if len(path) < 3:
            continue
        box = (path.min(axis=0), path.max(axis=0))
        area = np.dot(path[:-1, 0], path[1:, 1]) - np.dot(path[:-1, 1], path[1:, 0])
        yield (area < 0, box, path)


def raster():
    land = []
    with shapefile.Reader("cache/tl_2025_us_county.zip") as f:
        for rec in f.iterRecords():
            if rec.STATEFP in ("06", "32"):
                land.extend(contours(f.shape(rec.oid)))
    water = []
    for id in counties:
        with shapefile.Reader(f"cache/tl_2025_06{id}_areawater.zip") as f:
            for s in f.iterShapes():
                water.extend(sorted(contours(s), key=lambda t: t[0]))
    result = np.zeros((4096, 4096), dtype=np.uint8)
    for X, Z, step, u, v, w, h in regions:

        def fill(draw, paths, value):
            for hole, ((x, z), (a, b)), p in paths:
                if x > X + w * step or a < X or z > Z + h * step or b < Z:
                    continue
                if a - x < step * 0.5 and b - z < step * 0.5:
                    continue
                loc = np.floor((p - [X, Z]) / step).astype(np.int32)
                draw.polygon(loc.flatten().tolist(), 255 - value if hole else value)

        # Land first, then water polygons with island holes retained.
        mask = Image.new("L", (w, h), 0)
        draw = ImageDraw.Draw(mask)
        fill(draw, land, 255)
        fill(draw, water, 0)
        # Keep the small craft basin open around the separate 3D pier and
        # breakwater geometry. Outer shoreline from OSM Monterey waterfront.
        if X == 32500:
            coast = [
                (42425, 112163),
                (42555, 112143),
                (42955, 112163),
                (42942, 112911),
                (42825, 112996),
                (42724, 112959),
                (42542, 112859),
                (42476, 112734),
                (42421, 112650),
                (42446, 112494),
                (42442, 112365),
                (42466, 112322),
            ]
            draw.polygon([((x - X) / step, (z - Z) / step) for x, z in coast], 0)
        result[v : v + h, u : u + w] = np.array(mask)
        print(
            "Water coverage",
            X,
            Z,
            round(100 * (1 - np.array(mask).mean() / 255), 1),
            "%",
        )
    Path("data/water-mask.bin").write_bytes(np.packbits(result).tobytes())
    import json

    Path("data/water-regions.json").write_text(json.dumps(regions, indent=1) + "\n")


if __name__ == "__main__":
    raster()
