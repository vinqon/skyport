"""Build runway geometry and simplify airport plans, © OpenStreetMap contributors."""

import csv, json, pathlib, subprocess
import osmium
from shapely.geometry import Polygon, LineString
from math import hypot

# code, Chinese label, preferred runway end, levelled field elevation in metres,
# extra half width, off-axis apron centre, name of the local extract.
fields = [
    ("KSMF", "萨克拉门托", "35R", 8, 1460, -915, "citydev-Sacramento.osm.pbf"),
    ("KMRY", "蒙特雷", "10R", 51, 430, -80, ""),
    ("KSCK", "斯托克顿", "29R", 9, 635, -215, "citydev-Stockton.osm.pbf"),
    ("KSTS", "圣罗莎", "32", 38, 700, -100, ""),
    ("KAPC", "纳帕", "01L", 7, 790, 200, ""),
    ("KMOD", "莫德斯托", "10L", 27, 500, 135, ""),
    ("KNUQ", "莫菲特", "32R", 5, 760, -170, "citydev-sj.osm.pbf"),
    ("KMHR", "马瑟", "04R", 26, 790, -280, "citydev-Sacramento.osm.pbf"),
    ("KTVL", "南太浩湖", "18", 1907, 326, -22, ""),
    ("KTRK", "特拉基", "11", 1798, 536, -90, ""),
    ("KRNO", "里诺", "35L", 1345, 814, 175, ""),
    ("KMER", "卡斯尔", "13", 56, 824, 350, ""),
    ("KFAT", "弗雷斯诺", "11L", 101, 986, 230, ""),
    ("KSBP", "圣路易斯奥比斯波", "11", 57, 687, -74, ""),
    ("KSMX", "圣玛丽亚", "12", 73, 945, -142, ""),
    ("KSBA", "圣巴巴拉", "07", 3, 887, 115, ""),
    ("KLAX", "洛杉矶", "25L", 38, 1595, 950, ""),
    ("KLGB", "长滩", "30", 13, 1210, -25, ""),
    ("KSNA", "橙县", "20R", 15, 720, -130, ""),
    ("KSAN", "圣迭戈", "27", 4, 735, 55, ""),
]


def pt(lat, lon):
    return [
        round((float(lon) + 122.375) * 88250, 1),
        round((37.62 - float(lat)) * 111000, 1),
    ]


def strip(r, preferred):
    sides = [
        [r[e + "_ident"], *pt(r[e + "_latitude_deg"], r[e + "_longitude_deg"])]
        for e in ["he", "le"]
    ]
    if sides[1][0] == preferred:
        sides.reverse()
    return [r["airport_ident"], round(float(r["width_ft"]) * 0.3048), *sides]


with open("cache/runways.csv") as fp:
    rows = list(csv.DictReader(fp))
airports = []
for code, name, end, y, w, off, src in fields:
    rr = [
        strip(r, end) for r in rows if r["airport_ident"] == code and r["closed"] == "0"
    ]
    rr.sort(key=lambda r: r[2][0] != end)
    assert rr[0][2][0] == end
    airports.append(dict(code=code, name=name, y=y, runways=rr, w=w, offset=off))

fields = fields + [
    ("KOAK", "奥克兰", "30", 3, 1100, 700, "citydev-Berkeley.osm.pbf"),
    ("KSJC", "圣何塞", "30R", 15, 700, 160, "citydev-sj.osm.pbf"),
]


def get_xml(code):
    if code in ("KLAX", "KLGB", "KSBA", "KSNA", "KSAN"):
        import xml.etree.ElementTree as ET
        import urllib.request, urllib.error, time

        path = pathlib.Path(f"cache/fields-{code}.osm")
        if not path.exists():
            dest = ET.Element("osm", version="0.6")
            nodes, ways = {}, {}

            def part(x, z, X, Z, depth=0):
                url = f"https://api.openstreetmap.org/api/0.6/map?bbox={x:.6f},{z:.6f},{X:.6f},{Z:.6f}"
                for retry in range(3):
                    try:
                        with urllib.request.urlopen(
                            urllib.request.Request(
                                url,
                                headers={
                                    "User-Agent": "Skyport/0.1 local flight scenery"
                                },
                            ),
                            timeout=45,
                        ) as res:
                            data = res.read()
                        break
                    except urllib.error.HTTPError as e:
                        if e.code == 400 and depth < 4:
                            if X - x > Z - z:
                                mid = (x + X) / 2
                                part(x, z, mid, Z, depth + 1)
                                part(mid, z, X, Z, depth + 1)
                            else:
                                mid = (z + Z) / 2
                                part(x, z, X, mid, depth + 1)
                                part(x, mid, X, Z, depth + 1)
                            return
                        if e.code in [403, 429] or retry == 2:
                            raise
                        time.sleep(2**retry)
                    except OSError:
                        if retry == 2:
                            raise
                        time.sleep(2**retry)
                for elem in ET.fromstring(data):
                    if elem.tag == "node":
                        nodes[elem.get("id")] = elem
                    if elem.tag == "way":
                        ways[elem.get("id")] = elem

            part(
                *{
                    "KLAX": (-118.4402, 33.928, -118.377, 33.9565),
                    "KSNA": (-117.883, 33.661, -117.857, 33.686),
                    "KSAN": (-117.211, 32.721, -117.17, 32.743),
                    "KLGB": (-118.167, 33.803, -118.134, 33.831),
                    "KSBA": (-119.859, 34.416, -119.83, 34.435),
                }[code]
            )
            dest.extend(nodes.values())
            dest.extend(ways.values())
            ET.ElementTree(dest).write(path, encoding="utf-8")
        return path
    if code == "KRNO":
        # Two adjoining extracts stay below the map API's count limit.
        import xml.etree.ElementTree as ET

        path = pathlib.Path("cache/fields-KRNO.osm")
        if not path.exists():
            dest = ET.Element("osm", version="0.6")
            nodes = {}
            ways = {}
            for lo, hi in [(39.477648, 39.499), (39.499, 39.519841)]:
                url = f"https://api.openstreetmap.org/api/0.6/map?bbox=-119.785499,{lo},-119.750504,{hi}"
                for elem in ET.fromstring(
                    subprocess.check_output(["curl", "-fsSL", "--retry", "2", url])
                ):
                    if elem.tag == "node":
                        nodes[elem.get("id")] = elem
                    if elem.tag == "way":
                        ways[elem.get("id")] = elem
            dest.extend(nodes.values())
            dest.extend(ways.values())
            ET.ElementTree(dest).write(path, encoding="utf-8")
        return path
    f = pathlib.Path(f"cache/fields-{code}.osm")
    if not f.exists():
        points = [
            (float(r[e + "_longitude_deg"]), float(r[e + "_latitude_deg"]))
            for r in rows
            if r["airport_ident"] == code and r["closed"] == "0"
            for e in ["he", "le"]
        ]
        x, y = zip(*points)
        bb = ",".join(
            f"{val:.6f}"
            for val in (
                min(x) - 0.0065,
                min(y) - 0.006,
                max(x) + 0.0065,
                max(y) + 0.006,
            )
        )
        subprocess.run(
            [
                "curl",
                "-fsSL",
                "--retry",
                "2",
                "--max-time",
                "45",
                f"https://api.openstreetmap.org/api/0.6/map?bbox={bb}",
                "-o",
                str(f),
            ],
            check=True,
        )
    return f


def plan(field):
    code, name, end, y, w, off, src = field
    path = pathlib.Path("cache") / src if src else get_xml(code)
    p = next(
        strip(r, end)
        for r in rows
        if r["airport_ident"] == code and end in [r["he_ident"], r["le_ident"]]
    )
    _, _, (_, x, z), (_, X, Z) = p
    length = hypot(X - x, Z - z)
    dx, dz = (X - x) / length, (Z - z) / length
    out = {"ways": [], "aprons": [], "walls": [], "gates": [], "towers": []}

    def rel(q):
        u, v = q[0] - x, q[1] - z
        return (u * dx + v * dz, v * dx - u * dz)

    def local(q):
        a, b = rel(q)
        if code == "KLAX":
            return -310 < a < length + 1460 and -398 < b < 2240
        if code == "KOAK":
            return -400 < a < length + 1140 and -170 < b < 2300
        return -330 < a < length + 330 and abs(b - off) < w + 60

    for way in (
        osmium.FileProcessor(str(path))
        .with_locations()
        .with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
        .with_filter(osmium.filter.KeyFilter("aeroway", "building", "man_made"))
    ):
        if len(way.nodes) < 2 or not way.nodes[0].location.valid():
            continue
        if not local(pt(way.nodes[0].lat, way.nodes[0].lon)):
            continue
        if not all(n.location.valid() for n in way.nodes):
            continue
        pts = [pt(n.lat, n.lon) for n in way.nodes]
        tags = way.tags
        a = tags.get("aeroway", "")
        l = LineString(pts)
        if a in ("taxiway", "taxilane"):
            out["ways"].append([tags.get("ref", ""), list(l.simplify(1.15).coords)])
        if a == "parking_position":
            out["gates"].append(pts[-2:])
        if not way.is_closed() or len(pts) < 4:
            continue
        g = Polygon(pts)
        if not g.is_valid or g.area < 28:
            continue
        if a == "apron":
            out["aprons"].append(list(g.simplify(2).exterior.coords)[:-1])
        elif a == "tower" or tags.get("tower:type") == "air_traffic_control":
            out["towers"].append(list(g.centroid.coords)[0])
        elif a in ("hangar", "terminal") or tags.get("building") and g.area > 110:
            try:
                h = float(tags.get("height", "0").split()[0])
            except ValueError:
                h = 0
            out["walls"].append(
                [
                    a,
                    round(h) or (17 if g.area > 4300 else 9),
                    list(g.simplify(1.8).exterior.coords)[:-1],
                ]
            )
    print(code, {k: len(v) for k, v in out.items()}, flush=True)
    return out


plans = {code: plan(f) for f in fields for code in [f[0]]}
pathlib.Path("data/field-plans.json").write_text(
    json.dumps(plans, separators=(",", ":"))
)

pathlib.Path("data/fields.json").write_text(
    json.dumps(airports, ensure_ascii=False, indent=1) + "\n"
)
