import numpy as np, osmium, json, csv, subprocess, pathlib, concurrent.futures
from PIL import Image, ImageDraw
from scipy.ndimage import map_coordinates
from shapely.geometry import Polygon, LineString


def point(lat, lon):
    return (round((lon + 122.375) * 88250, 1), round((37.62 - lat) * 111000, 1))


def get_tile(p):
    x, y, zoom = p
    f = pathlib.Path(f"cache/{zoom}-{x}-{y}.png")
    if not f.exists():
        subprocess.run(
            [
                "curl",
                "-fsSL",
                "--retry",
                "3",
                f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{zoom}/{x}/{y}.png",
                "-o",
                str(f),
            ],
            check=True,
        )
    r, g, b = np.asarray(Image.open(f), dtype=float).T
    return (r * 256 + g + b / 256 - 32768).T


def elevation(zoom=10):
    # 200 km, sampling at 125m
    n = 1601
    d = (np.arange(n) - 800) * 125 * (2 ** (10 - zoom))
    xx = ((d / 88250 - 122.375) + 180) / 360 * 2**zoom
    yy = (1 - np.arcsinh(np.tan(np.radians(37.62 - d / 111000))) / np.pi) * 2 ** (
        zoom - 1
    )
    x0, x1 = int(xx.min()), int(xx.max() + 1)
    y0, y1 = int(yy.min()), int(yy.max() + 1)
    print(x0, x1, y0, y1)
    with concurrent.futures.ThreadPoolExecutor(6) as pool:
        a = list(
            pool.map(
                get_tile, [(x, y, zoom) for y in range(y0, y1) for x in range(x0, x1)]
            )
        )
    h = np.block([a[i : i + x1 - x0] for i in range(0, len(a), x1 - x0)])
    z, x = np.meshgrid((yy - y0) * 256 - 0.5, (xx - x0) * 256 - 0.5, indexing="ij")
    grid = map_coordinates(h, [z, x], order=1)
    print(grid.min(), grid.max(), grid[800, 800], grid[800, 500], grid[800, 900])
    np.round(np.clip(grid, -6, 4000) * 2).astype("<i2").tofile(
        f"data/terrain{zoom}.bin"
    )


if __name__ == "__main__":
    elevation()
    elevation(7)


def airport():
    ways = {
        "taxiway": [],
        "apron": [],
        "buildings": [],
        "city": [],
        "gates": [],
        "jet": [],
    }
    raster = Image.new("L", (2048, 4096))
    draw = ImageDraw.Draw(raster)
    roads = []
    import re

    for w in (
        osmium.FileProcessor("cache/sf.osm.pbf")
        .with_locations()
        .with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
        .with_filter(osmium.filter.KeyFilter("aeroway", "building", "highway"))
    ):
        t = w.tags
        a = t.get("aeroway")
        if len(w.nodes) < 2:
            continue
        x, z = point(w.nodes[0].lat, w.nodes[0].lon)
        near = -2480 < x < 1800 and -2150 < z < 1750
        if t.get("highway"):
            if t["highway"] in [
                "motorway",
                "primary",
                "secondary",
                "trunk",
                "tertiary",
                "residential",
                "unclassified",
            ]:
                roads.append(
                    (
                        [
                            (
                                round((n.lon + 122.375) * 8825 + 1500),
                                round((37.62 - n.lat) * 11100 + 3500),
                            )
                            for n in w.nodes
                        ],
                        t["highway"],
                    )
                )
            continue
        if not near and not t.get("building"):
            continue
        coords = [point(n.lat, n.lon) for n in w.nodes]
        l = LineString(coords)
        if near:
            if a == "aerodrome" and l.length > 6000:
                ways["boundary"] = list(l.simplify(6).coords)
            if a in ["taxiway", "apron"]:
                ways[a].append(list(l.simplify(1.3).coords))
            if a == "jet_bridge":
                ways["jet"].append(list(l.simplify(1).coords))
            if a == "parking_position" and t.get("ref"):
                ways["gates"].append([t["ref"], coords[-2:]])
            if a == "tower":
                print("tower", x, z)
        if not (t.get("building") or a in ["terminal", "hangar"]) or len(coords) < 4:
            continue
        p = Polygon(coords)
        if p.area < 40:
            continue

        def number(s):
            m = re.match(r"[\d.]+", s or "")
            return float(m[0]) if m else 0

        height = number(t.get("height")) or number(t.get("building:levels")) * 3.25
        if near and (p.area > 180 or a == "terminal"):
            ways["buildings"].append(
                [
                    a or "",
                    round(height or (19 if p.area > 5000 else 9)),
                    list(p.simplify(1.6).exterior.coords)[:-1],
                ]
            )
        elif not near:
            x1, y1, x2, y2 = p.bounds
            draw.rectangle(
                (
                    int(x1 / 10 + 1500),
                    int(y1 / 10 + 3500),
                    int(x2 / 10 + 1500),
                    int(y2 / 10 + 3500),
                ),
                128,
            )
            if (
                height >= 25
                or (p.area > 530 and -20500 < z < -15800 and -5000 < x < 0)
                or (p.area > 1200 and z < 0)
                or (w.id % 13 == 0 and -21000 < z < -9000)
            ):
                ways["city"].append(
                    [
                        round((x1 + x2) / 2),
                        round((y1 + y2) / 2),
                        round(min(115, (x2 - x1) * 0.76)),
                        round(min(115, (y2 - y1) * 0.76)),
                        round(min(330, height or (11 + w.id % 11))),
                    ]
                )
    for r, t in roads:
        draw.line(r, 245, 1 if t == "residential" else 2 if t != "motorway" else 4)
    raster.save("data/streets.png")
    rr = []
    for r in csv.DictReader(open("cache/runways.csv")):
        if r["airport_ident"] not in ("KSFO", "KOAK", "KSJC") or r["closed"] == "1":
            continue
        rr.append(
            [
                r["airport_ident"],
                round(float(r["width_ft"]) * 0.3048),
                *[
                    [
                        r[e + "_ident"],
                        *point(
                            float(r[e + "_latitude_deg"]),
                            float(r[e + "_longitude_deg"]),
                        ),
                    ]
                    for e in ["he", "le"]
                ],
            ]
        )
    ways["runways"] = rr
    print({k: len(v) for k, v in ways.items()})
    json.dump(ways, open("data/bay.json", "w"), separators=(",", ":"))


if __name__ == "__main__":
    airport()
