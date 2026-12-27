"""Extract oriented building footprints and neighbourhood streets for Skyport.

Input files are the SanFrancisco and SanJose OpenStreetMap BBBike extracts.
An archive of the derived tables lives in data/city.json and data/city-sj.png.
"""

import struct
import math
import re

import osmium
from PIL import Image, ImageDraw

origin = (-122.375, 37.62)


def pt(p):
    return ((p.lon - origin[0]) * 88250, (origin[1] - p.lat) * 111000)


def numeric(s):
    value = re.match(r"([0-9.]+)", s or "")
    if not value:
        return 0
    try:
        return float(value[1]) * (0.3048 if "ft" in s or "'" in s else 1)
    except ValueError:
        return 0


def extract(path, south):
    image = Image.new("L", (2048, 2048))
    draw = ImageDraw.Draw(image)
    roads = []
    buildings = {}
    for w in (
        osmium.FileProcessor(path)
        .with_locations()
        .with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
        .with_filter(osmium.filter.KeyFilter("building", "highway"))
    ):
        t = w.tags
        if len(w.nodes) < 2:
            continue
        if t.get("highway"):
            if south and t.get("highway") in [
                "primary",
                "secondary",
                "tertiary",
                "motorway",
                "trunk",
                "residential",
                "unclassified",
            ]:
                roads.append(
                    (
                        [
                            (round((x - 23000) / 18), round((z - 14500) / 18))
                            for x, z in map(pt, w.nodes)
                        ],
                        t["highway"],
                    )
                )
            continue
        if (
            len(w.nodes) < 4
            or not w.is_closed()
            or t.get("building")
            in ["roof", "garage", "shed", "carport", "greenhouse", "garages"]
        ):
            continue
        points = list(map(pt, w.nodes))
        x, z = points[0]
        if -2800 < x < 1850 and -2280 < z < 2000:
            continue
        if 37300 < x < 42100 and 26100 < z < 31000:
            along = (x - 39400) * 0.625 + (z - 28450) * 0.781
            cross = (x - 39400) * 0.781 - (z - 28450) * 0.625
            if abs(along) < 2250 and abs(cross) < 780:
                continue
        dx, dz = max(
            ((X - x, Z - z) for (x, z), (X, Z) in zip(points, points[1:])),
            key=lambda p: p[0] * p[0] + p[1] * p[1],
        )
        angle = math.atan2(dz, dx) % (math.pi / 2)
        c, s = math.cos(angle), math.sin(angle)
        u = [x * c + z * s for x, z in points]
        v = [-x * s + z * c for x, z in points]
        width = max(u) - min(u)
        depth = max(v) - min(v)
        if width * depth < 58 or max(width, depth) > 340:
            continue
        U, V = (max(u) + min(u)) / 2, (max(v) + min(v)) / 2
        x, z = round(U * c - V * s), round(U * s + V * c)
        h = numeric(t.get("height")) or numeric(t.get("building:levels")) * 3.24
        dense = (-5100 < x < -950 and -20700 < z < -16100) or (
            40200 < x < 44500 and 29600 < z < 33400
        )
        if south:
            draw.rectangle(
                (
                    int((x - width * 0.42 - 23000) / 18),
                    int((z - depth * 0.42 - 14500) / 18),
                    int((x + width * 0.42 - 23000) / 18),
                    int((z + depth * 0.42 - 14500) / 18),
                ),
                128,
            )
        area = width * depth
        h = round(min(335, h or (9 + w.id % 12 if area > 600 else 5 + w.id % 6)))
        # Keep all major buildings, but cluster houses outside downtown to
        # avoid forcing hundreds of thousands of tiny draw instances.
        cell = 22 if dense else 61 if south else 47
        id = (x, z, 0) if area > 1120 or h >= 24 else (x // cell, z // cell, 1)
        if id in buildings and buildings[id][0] > area:
            continue
        buildings[id] = (
            area,
            [
                x,
                z,
                round(min(180, width * 0.91)),
                round(min(180, depth * 0.91)),
                h,
                round(math.degrees(angle)),
            ],
        )
    if south:
        for line, typ in roads:
            draw.line(line, 246, width=2 if typ in ["trunk", "motorway"] else 1)
        image.save("data/city-sj.png")
    result = [v[1] for v in buildings.values()]
    print(path, len(result))
    return result


rows = extract("cache/sf.osm.pbf", False) + extract("cache/citydev-sj.osm.pbf", True)
rows.sort(key=lambda r: (r[0] // 3400, r[1] // 3400, -r[4], r[0]))
with open("data/city.bin", "wb") as f:
    for x, z, w, d, h, angle in rows:
        south = x > 16000
        f.write(
            struct.pack(
                "<hhBBBB",
                x - 41000 * south,
                z + 15000 - 45000 * south,
                w,
                d,
                min(h, 255),
                angle + 128 * south,
            )
        )
