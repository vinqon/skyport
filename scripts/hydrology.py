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
                "--retry-all-errors",
                f"https://www2.census.gov/geo/tiger/TIGER2025/{name}",
            ]
        )
        zipfile.ZipFile(io.BytesIO(response)).testzip()
        cache.write_bytes(response)
    return cache


counties = "001 005 007 009 011 013 017 021 033 041 047 053 055 061 067 069 075 077 081 085 087 095 097 099 101 113 115".split()
westCounties = (
    ["06" + id for id in counties]
    + [
        "06" + id
        for id in "003 035 057 063 091 109 051 043 019 027 031 039 107 029 079 083 111 037 059 065 071 073".split()
    ]
    + ["32" + id for id in "001 005 019 029 031 510 027".split()]
)
if __name__ == "__main__":
    with ThreadPoolExecutor(4) as p:
        for result in p.map(
            get,
            ["COUNTY/tl_2025_us_county.zip"]
            + [f"AREAWATER/tl_2025_{id}_areawater.zip" for id in westCounties],
        ):
            print(result, result.stat().st_size, flush=True)

# 0 is water, 255 land. Use the unaltered elevation outside this area.
regions = [
    [-56000, -148000, 70, 0, 0, 3072, 4096],
    [-14500, -36100, 30, 3072, 0, 1024, 2048],
    [32500, 100000, 21, 3072, 2048, 1024, 1024],
    [16500, 14900, 28, 3072, 3072, 1024, 1024],
]


mountain_regions = [
    [50000, -257000, 80, 0, 0, 3072, 4096],
    [196800, -185100, 26, 3072, 0, 1024, 2048],
    [216000, -221500, 25, 3072, 2048, 1024, 1024],
    [180600, -201000, 22, 3072, 3072, 1024, 1024],
]


# The lake height flag only uses the upper right corner of the fourth
# channel. Store southern Central Valley land coverage in the spare area.
southern_regions = [
    [99500, -60300, 65, 0, 0, 3072, 3200],
    [233000, -18450, 7, 0, 3200, 3072, 896],
    [219000, 84000, 21, 3072, 2048, 1024, 1024],
    [148000, 18000, 24, 3072, 3072, 1024, 1024],
]


# A 4096-square atlas contains the regional coastline and inset signed
# distance fields. The unused lower right patch holds procedural noise.
pacific_regions = [
    [5000, 116000, 92, 0, 0, 2440, 2500],
    [34600, 120000, 9, 2440, 0, 1656, 1600],
    [38500, 134200, 7, 2440, 1600, 1656, 1600],
    [46500, 145000, 27, 2440, 3200, 1100, 896],
    [61000, 166500, 26, 0, 2500, 1220, 798],
    [76000, 186000, 32, 1220, 2500, 1220, 798],
    [90000, 209000, 34, 0, 3298, 1220, 798],
    [125500, 244000, 14, 1220, 3298, 1220, 798],
    [128500, 255000, 30, 3540, 3200, 550, 600],
]


socal_regions = [
    [147000, 295000, 96, 0, 0, 3072, 2420],
    [220000, 352200, 7, 3072, 0, 1024, 740],
    [262000, 365000, 25, 3072, 740, 1024, 920],
    [312000, 385000, 22, 3072, 1660, 1024, 750],
    [331000, 393100, 11, 0, 2420, 2100, 1676],
    [351000, 410000, 15, 2100, 2420, 1996, 1676],
]


southcoast_regions = [
    [382000, 418000, 52, 0, 0, 2832, 2790],
    [391000, 432000, 13, 2832, 0, 1264, 1300],
    [441000, 521000, 13, 2832, 1300, 1264, 1490],
    [451000, 538500, 7, 0, 2790, 1996, 1306],
    [412000, 474000, 20, 1996, 2790, 2100, 1306],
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
    lake = []
    for id in westCounties:
        with shapefile.Reader(f"cache/tl_2025_{id}_areawater.zip") as f:
            for rec in f.iterShapeRecords():
                parts = sorted(contours(rec.shape), key=lambda t: t[0])
                water.extend(parts)
                if (
                    "tahoe" in (rec.record.FULLNAME or "").lower()
                    and rec.record.AWATER > 1000000
                ):
                    print(
                        "Matched",
                        id,
                        rec.record.FULLNAME,
                        rec.record.AWATER,
                        flush=True,
                    )
                    lake.extend(parts)
    render(land, water, regions, "water", [])
    render(land, water, mountain_regions, "mountain", lake)
    render(land, water, southern_regions, "southern", [])
    render(land, water, pacific_regions, "pacific", [])
    render(land, water, socal_regions, "socal", [])
    render(land, water, southcoast_regions, "southcoast", [])


def render(land, water, zones, stem, lake):
    tags = np.zeros((4096, 4096), dtype="uint8")
    result = np.zeros((4096, 4096), dtype=np.uint8)
    for X, Z, step, u, v, w, h in zones:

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
        # Airfield pavement takes precedence over the county-scale water
        # boundary, in particular the lagoon beside the Santa Barbara runway.
        if stem in ("socal", "southcoast"):
            import json

            for airport in json.loads(Path("data/fields.json").read_text()):
                for _, width, (_, x, z), (_, a, b) in airport["runways"]:
                    if (
                        max(x, a) < X
                        or min(x, a) > X + w * step
                        or max(z, b) < Z
                        or min(z, b) > Z + h * step
                    ):
                        continue
                    draw.line(
                        [
                            ((x - X) / step, (z - Z) / step),
                            ((a - X) / step, (b - Z) / step),
                        ],
                        255,
                        int(np.ceil((width + 16) / step)) + 1,
                    )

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
        if lake:
            tag = Image.new("L", (w, h), 0)
            fill(ImageDraw.Draw(tag), lake, 255)
            tags[v : v + h, u : u + w] = np.asarray(tag)
        result[v : v + h, u : u + w] = np.asarray(mask)
        print(
            "Water coverage",
            X,
            Z,
            round(100 * (1 - np.array(mask).mean() / 255), 1),
            "%",
        )
    if stem in ("pacific", "socal", "southcoast"):
        from scipy.ndimage import distance_transform_edt

        signed = np.zeros_like(result)
        for _, _, step, u, v, w, h in zones:
            part = result[v : v + h, u : u + w] > 0
            cells = distance_transform_edt(part) - distance_transform_edt(~part)
            metres = (cells - 0.5 * np.sign(cells)) * step
            signed[v : v + h, u : u + w] = np.rint(
                128 + np.clip(np.sign(metres) * np.sqrt(abs(metres)) * 4, -127, 127)
            ).astype("uint8")
        Path(f"data/{stem}-distance.bin").write_bytes(signed.tobytes())
    else:
        Path(f"data/{stem}-mask.bin").write_bytes(np.packbits(result).tobytes())
    import json

    Path(f"data/{stem}-regions.json").write_text(json.dumps(zones, indent=1) + "\n")
    if lake:
        Path("data/tahoe-mask.bin").write_bytes(np.packbits(tags).tobytes())


if __name__ == "__main__":
    raster()
