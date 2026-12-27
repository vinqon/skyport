"""Sample OpenStreetMap tree positions and wooded polygons in San Francisco."""

import struct
from random import Random
import osmium
from shapely.geometry import Polygon
import shapely
import numpy as np

rand = Random(176)
points = {}


def pos(p):
    return (round((p.lon + 122.375) * 88250), round((37.62 - p.lat) * 111000))


def record(x, z, h):
    if z < -6500 and z > -30300 and -14000 < x < 4150:
        points[(x // 7, z // 7)] = (x, z, h)


for n in (
    osmium.FileProcessor("cache/sf.osm.pbf")
    .with_filter(osmium.filter.EntityFilter(osmium.osm.NODE))
    .with_filter(osmium.filter.KeyFilter("natural"))
):
    if n.tags.get("natural") == "tree":
        x, z = pos(n)
        record(x, z, rand.randint(6, 13))
print("mapped trees", len(points))
for w in (
    osmium.FileProcessor("cache/sf.osm.pbf")
    .with_locations()
    .with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
    .with_filter(osmium.filter.KeyFilter("landuse", "natural"))
):
    if (
        w.is_closed()
        and len(w.nodes) >= 4
        and (w.tags.get("natural") == "wood" or w.tags.get("landuse") == "forest")
    ):
        shape = Polygon([pos(p) for p in w.nodes])
        x, z, X, Z = shape.bounds
        if shape.area < 500 or z > -6500 or Z < -30300:
            continue
        rng = np.random.default_rng(w.id)
        loc = rng.uniform(
            (x, z), (X, Z), size=(min(4500, int((X - x) * (Z - z) / 360)), 2)
        )
        valid = shapely.contains_xy(shape, loc[:, 0], loc[:, 1])
        for a, b in loc[valid]:
            record(round(a), round(b), rand.randint(12, 24))
print("total", len(points))
with open("data/city-trees.bin", "wb") as f:
    for x, z, h in points.values():
        f.write(struct.pack("<hhB", x, z, h))
