"""Rasterize downtown lanes, curbs, informal traffic, and crosswalks from the
same OpenStreetMap extract as city.py. Distances in projected metres."""

import math, osmium, random
from PIL import Image, ImageDraw

n = 4096
random.seed(117)
widths = {
    "motorway": 11,
    "motorway_link": 6,
    "trunk": 11,
    "primary": 16,
    "secondary": 12,
    "tertiary": 10,
    "residential": 7,
    "unclassified": 7,
    "service": 4,
}


def pixel(p):
    return (round((p[0] + 5500) * n / 5000), round((p[1] + 21500) * n / 5000))


roads = []
for way in (
    osmium.FileProcessor("cache/sf.osm.pbf")
    .with_locations()
    .with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
    .with_filter(osmium.filter.KeyFilter("highway"))
):
    tags = way.tags
    kind = tags.get("highway")
    if kind not in widths or tags.get("tunnel") == "yes":
        continue
    path = [((a.lon + 122.375) * 88250, (37.62 - a.lat) * 111000) for a in way.nodes]
    if not any(-5600 < x < -400 and -21600 < z < -16400 for x, z in path):
        continue
    w = widths[kind]
    try:
        w = max(4, min(20, 3.3 * int(tags.get("lanes", "")) + 2))
    except ValueError:
        pass
    roads.append((path, w))
layer = Image.new("L", (n, n))
draw = ImageDraw.Draw(layer)
for curb in (True, False):
    for p, w in roads:
        draw.line(
            [pixel(a) for a in p],
            196 if curb else 95,
            width=max(2, round((w + (4 if curb else 0)) * n / 5000)),
            joint="curve",
        )
for path, w in roads:
    for (x, z), (X, Z) in zip(path, path[1:]):
        length = math.hypot(X - x, Z - z)
        if length < 9:
            continue
        dx, dz = (X - x) / length, (Z - z) / length

        def point(m, u):
            return pixel((x + dx * m - u * dz, z + dz * m + u * dx))

        if w >= 9:
            for j in range(1, int(length) - 4, 10):
                draw.line([point(j, 0), point(j + 4, 0)], 154, width=1)
        if w > 11 and length > 40:
            for j in range(-int(w / 2), int(w / 2), 2):
                draw.line([point(10, j), point(13, j)], 207, width=1)
        if w >= 6:
            for j in range(13, int(length) - 10, 8):
                if random.random() > 0.45:
                    continue
                offset = random.choice([-1, 1]) * (w * 0.5 - 1.35)
                draw.line(
                    [point(j - 1, offset + 0.7), point(j + 3, offset + 0.7)],
                    50,
                    width=2,
                )
                draw.line(
                    [point(j, offset), point(j + 4, offset)],
                    random.choice([42, 56, 116, 186, 233]),
                    width=2,
                )
layer.save("data/city-roads.png")
print(len(roads))
