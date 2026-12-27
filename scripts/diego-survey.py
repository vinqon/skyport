"""OpenStreetMap survey of San Diego Bay and the Coronado bridge."""

from pathlib import Path
import osmium, subprocess, json, math, re
from shapely.geometry import LineString, Polygon

areas = [
    ("bridge1", "-117.168,32.683,-117.148,32.700"),
    ("bridge2", "-117.149,32.686,-117.135,32.704"),
    ("bridge3", "-117.181,32.693,-117.164,32.702"),
    ("west", "-117.177,32.702,-117.155,32.722"),
    ("east", "-117.158,32.701,-117.139,32.723"),
]
seen = set()
spans = {}
buildings = {}
roads = []
landmarks = {}
piers = []


def qty(v):
    m = re.match(r"[0-9.]+", v or "")
    try:
        return float(m[0]) * (0.3048 if "ft" in v else 1) if m else 0
    except:
        return 0


for zone, bbox in areas:
    path = Path("cache/diego-" + zone + ".osm")
    if not path.is_file():
        subprocess.run(
            [
                "curl",
                "-fsSL",
                "https://api.openstreetmap.org/api/0.6/map?bbox=" + bbox,
                "-o",
                str(path),
            ],
            check=True,
        )
    for way in (
        osmium.FileProcessor(str(path))
        .with_locations()
        .with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
        .with_filter(
            osmium.filter.KeyFilter(
                "height", "building:levels", "bridge", "highway", "name", "man_made"
            )
        )
    ):
        if way.id in seen or len(way.nodes) < 2:
            continue
        seen.add(way.id)
        p = [
            (round((n.lon + 122.375) * 88250, 1), round((37.62 - n.lat) * 111000, 1))
            for n in way.nodes
        ]
        t = way.tags
        name = t.get("name", "")
        if t.get("bridge") == "yes" and t.get("ref") == "CA 75":
            spans[way.id] = p
            continue
        if name in ("USS Midway Museum", "San Diego Convention Center", "Petco Park"):
            landmarks[name] = p
            continue
        if t.get("man_made") == "pier":
            piers.append(list(LineString(p).simplify(1.5).coords))
        if (
            t.get("highway")
            in ("residential", "primary", "secondary", "tertiary", "trunk", "motorway")
            and t.get("tunnel") != "yes"
        ):
            roads.append(
                [
                    (
                        12
                        if t["highway"] in ("primary", "secondary", "trunk", "motorway")
                        else 8
                    ),
                    list(LineString(p).simplify(1.4).coords),
                ]
            )
        if (
            way.is_closed()
            and len(p) > 3
            and (t.get("building") or t.get("building:part"))
        ):
            h = qty(t.get("height")) or qty(t.get("building:levels")) * 3.34
            if h < 32:
                continue
            polygon = Polygon(p).simplify(1.35)
            if polygon.is_empty or polygon.area < 150:
                continue
            x, z = polygon.centroid.x, polygon.centroid.y
            key = (round(x / 20), round(z / 20))
            if key not in buildings or buildings[key][0] < h:
                buildings[key] = [round(h), list(polygon.exterior.coords)]
bridge = spans[6055495][:-1] + spans[1538967139][:-1] + spans[5941511]
print("bridge", len(bridge), LineString(bridge).length)
print("roads", len(roads), "buildings", len(buildings), "piers", len(piers))
for name, p in landmarks.items():
    print(name, LineString(p).bounds)
path = Path("data/diego-survey.json")
path.write_text(
    json.dumps(
        dict(
            bridge=bridge,
            roads=roads,
            parts=list(buildings.values()),
            piers=piers,
            sites=landmarks,
        ),
        separators=(",", ":"),
    )
)
