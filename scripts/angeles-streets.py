"""Mapped road, tree and landmark samples in Southern California."""

from pathlib import Path
import json, osmium
from shapely.geometry import LineString

regions = {
    "LosAngeles": [
        (363500, 396500, 3100),
        (359000, 385900, 1800),
        (369000, 423000, 2600),
        (343500, 399500, 2500),
    ],
    "SantaBarbara": [(235200, 355100, 2500)],
}
result = {}


def pos(p):
    return (round((p.lon + 122.375) * 88250), round((37.62 - p.lat) * 111000))


for region, centers in regions.items():
    path = Path("cache/angeles-" + region + ".osm.pbf")
    roads = []
    trees = []
    cranes = []
    markers = {}

    def near(x, z):
        return any(abs(x - a) < r and abs(z - b) < r for a, b, r in centers)

    for n in (
        osmium.FileProcessor(str(path))
        .with_filter(osmium.filter.EntityFilter(osmium.osm.NODE))
        .with_filter(osmium.filter.KeyFilter("man_made", "natural", "name"))
    ):
        t = n.tags
        x, z = pos(n)
        if t.get("natural") == "tree" and near(x, z):
            trees.append([x, z])
        if t.get("man_made") == "crane" and z > 416000:
            cranes.append([x, z])
        if t.get("name") in [
            "Hollywood Sign",
            "Dodger Stadium",
            "Griffith Observatory",
            "Los Angeles City Hall",
            "Walt Disney Concert Hall",
            "U.S. Bank Tower",
            "Wilshire Grand Center",
        ]:
            markers[t["name"]] = [x, z]
    for w in (
        osmium.FileProcessor(str(path))
        .with_locations()
        .with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
        .with_filter(osmium.filter.KeyFilter("highway", "man_made"))
    ):
        if len(w.nodes) < 2:
            continue
        p = pos(w.nodes[0])
        t = w.tags
        if t.get("man_made") == "crane" and p[1] > 416000:
            cranes.append(p)
        t0 = t.get("highway")
        if (
            t0
            not in (
                "primary",
                "trunk",
                "secondary",
                "motorway",
                "tertiary",
                "residential",
                "motorway_link",
            )
            or t.get("tunnel") == "yes"
        ):
            continue
        if not near(*p) and not (t0 in ("motorway", "trunk") and p[1] < 430000):
            continue
        pts = list(LineString([pos(u) for u in w.nodes]).simplify(2.3).coords)
        if len(pts) > 1:
            roads.append(
                [
                    {
                        "primary": 14,
                        "motorway": 16,
                        "secondary": 12,
                        "trunk": 15,
                        "tertiary": 10,
                    }.get(t0, 7),
                    pts,
                ]
            )
    print(region, len(roads), len(trees), len(cranes), markers, flush=True)
    result[region] = dict(
        roads=roads,
        trees=trees[:: max(1, len(trees) // 6500)],
        cranes=cranes,
        markers=markers,
    )
Path("data/angeles-streets.bin").write_text(json.dumps(result, separators=(",", ":")))
