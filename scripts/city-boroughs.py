"""Sample major roads, open water and positions for regional landmarks."""

import json, osmium, math
from shapely.geometry import LineString, Point, box, Polygon, MultiPoint


def pos(p):
    return [round((p.lon + 122.375) * 88250), round((37.62 - p.lat) * 111000)]


areas = {
    "Berkeley": [(9700, -20500, 4400), (10100, -27800, 2350), (15100, -14500, 1220)],
    "Sacramento": [(78000, -106400, 3550)],
    "Stockton": [(96500, -37000, 2750)],
    "SantaCruz": [(31400, 72000, 3000)],
}
out = {}
for name, centers in areas.items():
    path = "cache/citydev-" + name + ".osm.pbf"
    roads = []
    trees = []
    cranes = []
    parks = []
    lakes = []

    def near(p):
        return any(abs(p[0] - x) < r and abs(p[1] - z) < r for x, z, r in centers)

    for n in (
        osmium.FileProcessor(path)
        .with_filter(osmium.filter.EntityFilter(osmium.osm.NODE))
        .with_filter(osmium.filter.KeyFilter("natural", "man_made", "seamark:type"))
    ):
        x, z = pos(n)
        if n.tags.get("natural") == "tree" and near((x, z)):
            trees.append([x, z])
        if (
            n.tags.get("man_made") == "crane"
            and 3900 < x < 8300
            and -22400 < z < -19000
        ):
            cranes.append([x, z])
    for w in (
        osmium.FileProcessor(path)
        .with_locations()
        .with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
        .with_filter(
            osmium.filter.KeyFilter("highway", "leisure", "waterway", "man_made")
        )
    ):
        t = w.tags
        if len(w.nodes) < 2:
            continue
        p = pos(w.nodes[0])
        if not near(p):
            continue
        if (
            t.get("highway")
            in ("motorway", "trunk", "primary", "secondary", "tertiary", "residential")
            and t.get("tunnel") != "yes"
            and (
                t.get("highway") != "residential"
                or min((x - p[0]) ** 2 + (z - p[1]) ** 2 for x, z, r in centers)
                < 1450**2
            )
        ):
            cat = {
                "motorway": 17,
                "primary": 14,
                "secondary": 11,
                "tertiary": 9,
                "trunk": 15,
                "residential": 7,
            }[t.get("highway")]
            line = LineString(list(map(pos, w.nodes))).simplify(2.2)
            if line.length > 7:
                roads.append(
                    [
                        cat,
                        1 if t.get("bridge") == "yes" else 0,
                        [[round(x), round(z)] for x, z in line.coords],
                    ]
                )
        if (
            t.get("leisure") in ("park", "garden", "nature_reserve")
            and w.is_closed()
            and len(w.nodes) > 4
        ):
            poly = Polygon(list(map(pos, w.nodes)))
            if not poly.is_valid or poly.area < 1200 or poly.area > 520000:
                continue
            parks.append(
                [[round(x), round(z)] for x, z in poly.simplify(5).exterior.coords]
            )
    if name == "Berkeley":
        for a in (
            osmium.FileProcessor(path)
            .with_locations()
            .with_areas()
            .with_filter(osmium.filter.EntityFilter(osmium.osm.AREA))
            .with_filter(osmium.filter.KeyFilter("natural"))
        ):
            if a.tags.get("name") != "Lake Merritt":
                continue
            for ring in a.outer_rings():
                poly = Polygon(list(map(pos, ring))).simplify(5)
                lakes.append([[round(x), round(z)] for x, z in poly.exterior.coords])
    print(name, len(roads), len(trees), len(cranes), len(parks), len(lakes))
    out[name] = dict(roads=roads, trees=trees, cranes=cranes, parks=parks, lakes=lakes)
open("data/city-boroughs.bin", "w").write(json.dumps(out, separators=(",", ":")))
