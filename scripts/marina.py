"""Extract the Monterey moorings, two wharves and harbour arm from OpenStreetMap."""

from pathlib import Path
import subprocess, json, osmium
from shapely.geometry import Polygon, LineString
from geo import point

file = Path("cache/marina.osm")
if not file.exists():
    subprocess.run(
        [
            "curl",
            "-fsSL",
            "--retry",
            "2",
            "https://api.openstreetmap.org/api/0.6/map?bbox=-121.91,36.598,-121.884,36.613",
            "-o",
            str(file),
        ],
        check=True,
    )
out = {"pier": [], "floats": [], "sheds": []}
for w in (
    osmium.FileProcessor(str(file))
    .with_locations()
    .with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
    .with_filter(osmium.filter.KeyFilter("building", "man_made"))
):
    p = [point(a.lat, a.lon) for a in w.nodes]
    if len(p) < 2:
        continue
    t = w.tags
    if t.get("man_made") == "pier":
        if w.is_closed() and len(p) > 3 and Polygon(p).area > 3500:
            out["pier"].append(list(Polygon(p).simplify(1.4).exterior.coords)[:-1])
        if (
            not w.is_closed()
            and "Tier" in t.get("name", "")
            and LineString(p).length > 30
        ):
            out["floats"].append(list(LineString(p).simplify(5).coords))
    if t.get("building") and w.is_closed() and len(p) > 3:
        g = Polygon(p)
        x, z = g.centroid.x, g.centroid.y
        if (42500 < x < 42660 and 112543 < z < 112798) or (
            42807 < x < 42884 and 112559 < z < 112973
        ):
            out["sheds"].append(list(g.simplify(1).exterior.coords)[:-1])
print({k: len(v) for k, v in out.items()})
Path("data/marina.json").write_text(json.dumps(out, separators=(",", ":")))
