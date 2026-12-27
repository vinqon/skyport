"""Extract landmarks and street centrelines from two small OSM map areas."""

import osmium, json, subprocess, math, re
from pathlib import Path

out = {"roads": [], "parts": []}
for place, bounds in [
    ("emerald", "-120.123,38.935,-120.062,38.975"),
    ("reno", "-119.821,39.522,-119.807,39.535"),
]:
    src = Path(f"cache/sierra-{place}.osm")
    if not src.exists():
        subprocess.run(
            [
                "curl",
                "-fsSL",
                f"https://api.openstreetmap.org/api/0.6/map?bbox={bounds}",
                "-o",
                str(src),
            ],
            check=True,
        )
    for w in (
        osmium.FileProcessor(str(src))
        .with_locations()
        .with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
        .with_filter(
            osmium.filter.KeyFilter("building", "building:part", "name", "highway")
        )
    ):
        if len(w.nodes) < 2:
            continue
        pts = [
            (round((n.lon + 122.375) * 88250, 1), round((37.62 - n.lat) * 111000, 1))
            for n in w.nodes
        ]
        t = w.tags
        name = t.get("name", "")
        if name in [
            "Fannette Island",
            "Fannette Island Tea House",
            "Vikingsholm Castle;Vikingsholm",
        ]:
            out[name] = pts
        if place == "reno":
            if t.get("highway") in [
                "residential",
                "tertiary",
                "primary",
                "secondary",
                "motorway",
                "unclassified",
            ]:
                out["roads"].append(
                    [
                        (
                            12
                            if t["highway"] in ["primary", "secondary", "motorway"]
                            else 8
                        ),
                        pts,
                    ]
                )
            if (
                not (t.get("building") or t.get("building:part"))
                or len(pts) < 4
                or not w.is_closed()
            ):
                continue

            def num(v):
                n = re.match(r"[\d.]+", v or "")
                return float(n[0]) if n else 0

            h = num(t.get("height")) or num(t.get("building:levels")) * 3.37
            x, z = zip(*pts)
            if h >= 14 and (max(x) - min(x)) * (max(z) - min(z)) < 25000:
                out["parts"].append([round(h), pts])
Path("data/sierra-landmarks.json").write_text(json.dumps(out, separators=(",", ":")))
print(len(out["parts"]), len(out["roads"]))
