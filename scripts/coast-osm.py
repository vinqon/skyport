"""Surveyed road centrelines and landmark locations from OpenStreetMap."""

import json, osmium, subprocess
from pathlib import Path
from shapely.geometry import LineString

bounds = {
    "bixby": "-121.914,36.359,-121.887,36.38",
    "morro": "-120.877,35.357,-120.842,35.380",
    "slo": "-120.668,35.274,-120.654,35.286",
    "smx": "-120.446,34.942,-120.420,34.963",
}
data = {}
for name, bbox in bounds.items():
    path = Path("cache/coast-" + name + ".osm")
    if not path.exists():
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
    layer = {"roads": [], "buildings": [], "chimneys": [], "piers": []}
    for w in (
        osmium.FileProcessor(str(path))
        .with_locations()
        .with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
        .with_filter(osmium.filter.KeyFilter("name", "highway", "man_made", "building"))
    ):
        if len(w.nodes) < 2:
            continue
        t = w.tags
        points = [
            (round((p.lon + 122.375) * 88250, 1), round((37.62 - p.lat) * 111000, 1))
            for p in w.nodes
        ]
        if t.get("name") in (
            "Bixby Creek Bridge",
            "Rocky Creek Bridge",
            "Mission San Luis Obispo de Tolosa",
            "Morro Bay Power Plant",
        ):
            layer[t["name"]] = points
            continue
        if t.get("man_made") == "chimney":
            X, Z = zip(*points)
            layer["chimneys"].append([(min(X) + max(X)) / 2, (min(Z) + max(Z)) / 2])
        if t.get("man_made") == "pier" and name == "morro":
            layer["piers"].append(list(LineString(points).simplify(1.5).coords))
        if (
            t.get("building")
            and w.is_closed()
            and len(points) > 3
            and name in ["slo", "smx"]
        ):
            try:
                h = (
                    float(t.get("height", "0"))
                    or float(t.get("building:levels", "0")) * 3.4
                )
            except ValueError:
                h = 0
            if h > 8:
                layer["buildings"].append([h, points])
        if t.get("highway") in (
            "primary",
            "motorway",
            "secondary",
            "tertiary",
            "trunk",
            "residential",
        ):
            width = {
                "motorway": 16,
                "primary": 11,
                "trunk": 14,
                "secondary": 10,
                "tertiary": 9,
            }.get(t["highway"], 7)
            layer["roads"].append(
                [width, list(LineString(points).simplify(0.8).coords)]
            )
    data[name] = layer
    print(
        name,
        len(layer["roads"]),
        len(layer["buildings"]),
        len(layer["chimneys"]),
        len(layer["piers"]),
    )
Path("data/coast-landmarks.json").write_text(json.dumps(data, separators=(",", ":")))
