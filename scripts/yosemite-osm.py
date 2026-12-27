"""Export selected Fresno blocks and the surveyed upper valley streams."""

from pathlib import Path
import osmium, subprocess, json, re
from shapely.geometry import LineString

out = {"parts": [], "roads": [], "streams": []}
for name, bbox in [
    ("fresno", "-119.802,36.726,-119.777,36.752"),
    ("elcap", "-119.678,37.709,-119.621,37.744"),
    ("falls", "-119.616,37.735,-119.581,37.763"),
]:
    path = Path("cache/yosemite-" + name + ".osm")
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
    for w in (
        osmium.FileProcessor(str(path))
        .with_locations()
        .with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
        .with_filter(osmium.filter.KeyFilter("highway", "waterway", "building", "name"))
    ):
        if len(w.nodes) < 2:
            continue
        t = w.tags
        points = [
            (round((p.lon + 122.375) * 88250), round((37.62 - p.lat) * 111000))
            for p in w.nodes
        ]
        if name != "fresno":
            if t.get("waterway") and t.get("name") in [
                "Yosemite Creek",
                "Bridalveil Creek",
            ]:
                pts = [
                    (x, z)
                    for x, z in points
                    if (244700 < x < 245600 and -15540 < z < -14200)
                    or (240300 < x < 241100 and -10952 < z < -10510)
                ]
                if len(pts) > 1:
                    out["streams"].append(pts)
            continue
        if t.get("highway") in (
            "primary",
            "secondary",
            "tertiary",
            "unclassified",
            "residential",
            "motorway",
        ):
            out["roads"].append(
                [
                    12 if t.get("highway") in ("primary", "motorway") else 8,
                    list(LineString(points).simplify(2).coords),
                ]
            )
        if w.is_closed() and len(points) > 3:

            def num(k):
                m = re.match(r"[\d.]+", t.get(k, ""))
                return float(m[0]) if m else 0

            h = num("height") or num("building:levels") * 3.38
            if t.get("name") == "Fresno City Hall":
                h = 29
            if h > 15:
                out["parts"].append([int(h), points])
            if t.get("name") == "Chukchansi Park":
                out["field"] = points
Path("data/yosemite-landmarks.json").write_text(json.dumps(out, separators=(",", ":")))
print({k: len(v) for k, v in out.items()})
