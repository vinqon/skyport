"""Skyport KLAX detail survey. © OpenStreetMap contributors, ODbL 1.0."""

import xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path
import json
from shapely.geometry import LineString, Polygon, box, Point
from shapely import get_parts

origin = (350574, 408020)
source = Path("cache/fields-KLAX.osm")
root = ET.parse(source)
nodes = {
    n.get("id"): (
        round((float(n.get("lon")) + 122.375) * 88250 - origin[0], 2),
        round((37.62 - float(n.get("lat"))) * 111000 - origin[1], 2),
    )
    for n in root.findall("node")
}
area = box(-538, -185, 523, 191)
wide = box(-1193, -413, 506, 570)
data = {
    "origin": origin,
    "roads": [],
    "rail": [],
    "bridges": [],
    "structures": [],
    "terminal": [],
    "construction": [],
    "paths": [],
    "lots": [],
}
key = {
    413226032: "B",
    413225844: "6",
    413226242: "1",
    413226245: "2",
    413226251: "7",
    413226256: "8",
    544705393: "4B",
    831597425: "W",
    857253623: "5B",
    857253634: "1.5",
    983655042: "3",
    1279233925: "3B",
    1466603423: "4S",
    1466603424: "4",
}
items = []
for way in root.findall("way"):
    i = int(way.get("id"))
    t = {a.get("k"): a.get("v") for a in way.findall("tag")}
    p = [nodes[q.get("ref")] for q in way.findall("nd") if q.get("ref") in nodes]
    if len(p) < 2:
        continue
    line = LineString(p)
    if not wide.intersects(line):
        continue
    kind = t.get("aeroway")
    if kind == "jet_bridge":
        data["bridges"].append([t.get("ref", ""), list(line.simplify(0.5).coords)])
    if i in key:
        poly = Polygon(p).simplify(1.8)
        data["terminal"].append([key[i], list(poly.exterior.coords)[:-1]])
        continue
    if i in [1459342938, 1466603415]:
        data["construction"].append(list(Polygon(p).simplify(2).exterior.coords)[:-1])
    if not area.intersects(line):
        continue
    if i in [413226266, 37891817, 534332717]:
        poly = Polygon(p)
        items.append([i, list(poly.centroid.coords)[0], poly.bounds])
    if t.get("parking") == "multi-storey" or t.get("building") in [
        "train_station",
        "bridge",
    ]:
        poly = Polygon(p)
        if not poly.is_valid or poly.area < 155:
            continue
        typ = "parking" if t.get("parking") else t.get("building")
        data["structures"].append(
            [
                typ,
                t.get("ref", t.get("name", "")).replace("-", ""),
                round(float(t.get("height", "14")), 1),
                list(poly.simplify(1.83).exterior.coords)[:-1],
            ]
        )
    if t.get("parking") == "surface" and len(p) > 3:
        data["lots"].append(list(Polygon(p).simplify(1.3).exterior.coords)[:-1])
    road = t.get("highway")
    if t.get("railway") == "monorail" and not t.get("building"):
        for segment in get_parts(line.intersection(box(-455, -133, 669, 126))):
            if segment.length > 5:
                data["rail"].append(list(segment.simplify(0.9).coords))
    if (
        road
        in [
            "primary",
            "secondary",
            "tertiary",
            "primary_link",
            "tertiary_link",
            "busway",
            "unclassified",
            "service",
            "footway",
        ]
        and not t.get("indoor")
        and not t.get("tunnel")
    ):
        if t.get("foot") == "no" and road == "footway":
            continue
        try:
            lanes = int(t.get("lanes", 0))
        except:
            lanes = 0
        try:
            layer = int(t.get("layer", 0))
        except:
            layer = 0
        if layer < 0:
            continue
        w = max(
            4.4,
            min(
                17,
                (
                    3.32 * lanes
                    if lanes
                    else {
                        "primary": 10.45,
                        "secondary": 9.1,
                        "tertiary": 7.2,
                        "service": 4.9,
                    }.get(road, 5.5)
                ),
            ),
        )
        if road == "footway" and (not layer or not t.get("bridge")):
            continue
        for segment in get_parts(line.intersection(area)):
            if segment.length < 4:
                continue
            path = list(segment.simplify(0.83).coords)
            if road == "footway":
                data["paths"].append(path)
            else:
                data["roads"].append([round(w, 1), layer, path])
print("Theme, ATC anchors", items)
print({k: len(v) for k, v in data.items()})
print("rail", [(p[0], p[-1]) for p in data["rail"]][:25])
print("parking", [(i, n, h) for i, n, h, p in data["structures"]])
Path("data/lax-survey.json").write_text(json.dumps(data, separators=(",", ":")))
