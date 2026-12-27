"""Extract full OSM building outlines in selected Bay Area districts."""

from pathlib import Path
import math
import json
import struct
import re
from collections import Counter
from itertools import chain
from statistics import mean
import pickle
import osmium
import shapely
from shapely.geometry import Polygon

zones = [
    ("San Francisco", -5950, -20900, -635, -16000),
    ("Sunset", -10800, -17900, -7180, -15630),
    ("Noe", -6430, -16000, -4170, -12700),
    ("Oakland", 7550, -22900, 11200, -18300),
    ("Berkeley", 7700, -30100, 11700, -22900),
]


def region(x, z):
    return next(
        (
            name
            for name, left, top, right, bottom in zones
            if left <= x < right and top <= z < bottom
        ),
        None,
    )


def numeric(text):
    parts = re.match(r"\d+\.?\d*", text or "")
    return (
        float(parts[0]) * (0.3048 if "ft" in text or "'" in text else 1) if parts else 0
    )


def collect(path):
    for w in (
        osmium.FileProcessor(path)
        .with_locations()
        .with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
        .with_filter(
            osmium.filter.KeyFilter("building", "building:part", "highway", "leisure")
        )
    ):
        if len(w.nodes) < 2:
            continue
        x = (w.nodes[0].lon + 122.375) * 88250
        z = (37.62 - w.nodes[0].lat) * 111000
        if x < -11800 or x > 12700 or z < -30700 or z > -12000:
            continue
        t = w.tags
        pts = [((n.lon + 122.375) * 88250, (37.62 - n.lat) * 111000) for n in w.nodes]
        if t.get("highway") in (
            "motorway",
            "trunk",
            "primary",
            "residential",
            "secondary",
            "tertiary",
            "unclassified",
            "living_street",
        ):
            yield ("road", pts, t["highway"], numeric(t.get("lanes")), w.id)
            continue
        if not w.is_closed() or len(pts) < 4:
            continue
        kind = t.get("building") or ""
        if kind in (
            "no",
            "roof",
            "shed",
            "greenhouse",
            "garage",
            "garages",
            "carport",
            "hut",
            "storage_tank",
            "service",
        ):
            continue
        if not kind and not t.get("building:part"):
            continue
        dx, dz = max(
            ((a - x, b - z) for (x, z), (a, b) in zip(pts, pts[1:])),
            key=lambda a: a[0] ** 2 + a[1] ** 2,
        )
        angle = math.atan2(dz, dx) % (math.pi / 2)
        c, s = math.cos(angle), math.sin(angle)
        us = [a * c + b * s for a, b in pts]
        vs = [b * c - a * s for a, b in pts]
        width, depth = max(us) - min(us), max(vs) - min(vs)
        u, v = (min(us) + max(us)) / 2, (min(vs) + max(vs)) / 2
        x, z = round(u * c - v * s), round(u * s + v * c)
        area = region(x, z)
        if (
            not area
            or width * depth < 45
            or max(width, depth) > 410
            or min(width, depth) < 3.3
        ):
            continue
        if x < 0 and "Berkeley" in path:
            continue
        h = numeric(t.get("height")) or numeric(t.get("building:levels")) * 3.3
        bottom = (
            numeric(t.get("min_height")) or numeric(t.get("building:min_level")) * 3.3
        )
        yield (
            "b",
            area,
            w.id,
            x,
            z,
            width,
            depth,
            angle,
            h,
            bottom,
            kind,
            t.get("roof:shape"),
            t.get("roof:colour"),
            t.get("building:material"),
            pts[:-1],
        )


def acquire():
    files = ["cache/sf.osm.pbf", "cache/citydev-Berkeley.osm.pbf"]
    tmp = Path("cache/blocks-source.pickle")
    if tmp.exists() and tmp.stat().st_mtime > max(
        [Path(f).stat().st_mtime for f in files] + [Path(__file__).stat().st_mtime]
    ):
        return pickle.load(open(tmp, "rb"))
    rows = list(chain.from_iterable(collect(path) for path in files))
    pickle.dump(rows, open(tmp, "wb"), protocol=5)
    return rows


if __name__ == "__main__":
    raw = acquire()
    for name, *_ in zones:
        subset = [q for q in raw if q[1] == name]
        print(
            name,
            len(subset),
            sum(1 for q in subset if q[8]),
            sum(len(q[-1]) for q in subset),
        )
        print(Counter(q[10] for q in subset).most_common(12))
        print(Counter(q[11] for q in subset).most_common(8))
    print("roads", sum(q[0] == "road" for q in raw))


# Polygon rings are quantized to 25 cm. The compressed binary stores one
# ambient enclosure factor per outward-facing wall, independent of sun angle.
def prepare(raw):
    import numpy as np
    import mapbox_earcut
    from collections import defaultdict
    from shapely import STRtree

    records = [
        q
        for q in raw
        if q[0] == "b" and q[10] and q[10] not in ("houseboat", "boathouse", "ruins")
    ]

    def report(*a):
        print(*a, flush=True)

    shapes = np.asarray([Polygon(q[-1]) for q in records])
    valid = shapely.is_valid(shapes) & (shapely.area(shapes) > 42)
    shapes = shapes[valid]
    records = [q for q, b in zip(records, valid) if b]
    polygons = shapely.simplify(shapes, 0.74, preserve_topology=True)
    polygons = shapely.set_precision(polygons, 0.25)
    keep = (
        (shapely.get_type_id(polygons) == 3)
        & (shapely.area(polygons) > 40)
        & (shapely.get_num_coordinates(polygons) < 130)
    )
    polygons = polygons[keep]
    records = [q for q, b in zip(records, keep) if b]
    # Remove near-duplicate and nested polygons left by overlapping source ways.
    i, j = STRtree(polygons).query(polygons, predicate="intersects")
    sizes = shapely.area(polygons)
    mask = (sizes[j] > sizes[i]) | ((sizes[j] == sizes[i]) & (j > i))
    i, j = i[mask], j[mask]
    overlap = shapely.area(shapely.intersection(polygons[i], polygons[j])) / sizes[i]
    keep = np.ones(len(polygons), dtype=bool)
    keep[i[overlap > 0.72]] = False
    polygons = shapely.orient_polygons(polygons[keep])
    records = [q for q, b in zip(records, keep) if b]
    report(
        "polygons",
        len(polygons),
        "vertices",
        shapely.get_num_coordinates(polygons).sum(),
    )
    report("nested deletions", (~keep).sum())
    heights = []
    flags = []
    estimates = 0
    for i, q in enumerate(records):
        _, zone, ident, x, z, w, d, theta, h, b, kind, roof, hue, mat, _ = q
        rnd = (ident * 5191187) % 10007
        residential = kind in (
            "residential",
            "apartments",
            "house",
            "detached",
            "terrace",
            "semidetached_house",
        )
        campus = zone == "Berkeley" and 9530 < x < 11150 and -28500 < z < -27330
        warehouse = kind in (
            "industrial",
            "factory",
            "warehouse",
            "manufacture",
            "hangar",
            "depot",
        ) or (
            (zone == "Oakland" and z > -19700 or zone == "Berkeley" and x < 8150)
            and w * d > 1800
        )
        small = w * d < 525 and kind not in (
            "school",
            "university",
            "church",
            "commercial",
            "office",
            "industrial",
            "retail",
        )
        if not h:
            estimates += 1
            if warehouse:
                h = 7 + rnd % 8
            elif small:
                h = 4.2 + (rnd % 3) * 2.6
            elif campus:
                h = 11 + (rnd % 5) * 3.3
            elif zone == "Oakland" and abs(x - 9330) < 830 and abs(z + 20569) < 1060:
                h = 12 + (rnd % 6) * 3.2
            else:
                h = 8 + (rnd % 4) * 2.9
        h = max(3, min(312, h))
        if kind in ("church", "temple", "cathedral"):
            h = max(14, h)
        residential |= small and h < 14
        # 0 wood, 1 stucco, 2 masonry, 3 steel, 4 curtain wall, 5 industrial,
        # 6 campus, 7 concrete apartments.
        family = (
            5
            if warehouse
            else (
                6
                if campus or kind in ("school", "university", "church")
                else (
                    4
                    if mat == "glass" or h > 50 and rnd % 5 >= 2
                    else (
                        3
                        if h > 45
                        else (
                            2
                            if mat == "brick" or not residential and rnd % 4 < 2
                            else 7 if h >= 14 else 1 if rnd % 3 else 0
                        )
                    )
                )
            )
        )
        pitch = roof in (
            "gabled",
            "hipped",
            "skillion",
            "mansard",
            "pyramidal",
            "side_hipped",
            "half-hipped",
        )
        if not roof and h <= 17 and residential:
            pitch = rnd % 10 < (
                [3, 3, 5, 7, 8][next(i for i, z in enumerate(zones) if z[0] == zone)]
            )
        if not roof and campus and h < 30:
            pitch = rnd % 4 < 3
        flags.append(
            family
            | (int(pitch) << 3)
            | (int(hue in ("red", "brown", "orange") or campus or rnd % 13 == 1) << 4)
        )
        heights.append(h)
    report("estimated heights", estimates)
    # Determine neighbours across shared walls by querying three successive
    # setbacks. Taller and closer neighbours reduce diffuse light at the base.
    rings = shapely.get_exterior_ring(polygons)
    pts, bidx = shapely.get_coordinates(rings, return_index=True)
    nxt = np.roll(pts, -1, axis=0)
    good = np.flatnonzero(bidx == np.roll(bidx, -1))
    start, end = pts[good], nxt[good]
    ids = bidx[good]
    delta = end - start
    direction = (
        delta[:, ::-1]
        * [1, -1]
        / np.maximum(np.linalg.norm(delta, axis=1)[:, None], 0.01)
    )
    middle = (start + end) * 0.5
    tree = STRtree(polygons)
    ao = np.zeros(len(start), dtype=np.float64)
    H = np.asarray(heights)
    for dist, weight in [(1.4, 1), (5.2, 0.78), (12, 0.55)]:
        points = shapely.points(middle + direction * dist)
        i, j = tree.query(points, predicate="within")
        alive = ids[i] != j
        i, j = i[alive], j[alive]
        np.maximum.at(ao, i, np.minimum(1, H[j] / (H[ids[i]] + dist * 0.38)) * weight)
    ao = np.round(ao * 15).astype("u1")
    report("walls", len(ao), "obstructed", int((ao > 0).sum()))
    # Choose a guaranteed interior location for plant, skylights and chimneys.
    circles = shapely.maximum_inscribed_circle(polygons, tolerance=1.1)
    center = shapely.get_coordinates(shapely.get_point(circles, 0))
    radius = shapely.length(circles)
    groups = defaultdict(list)
    counts = Counter()
    offsets = np.r_[0, np.cumsum(np.bincount(ids))]
    for i, q in enumerate(records):
        _, zone, ident, x, z, w, d, theta, h, *rest = q
        a, b = offsets[i : i + 2]
        ring = start[a:b]
        n = len(ring)
        tris = mapbox_earcut.triangulate_float64(ring, np.asarray([n], dtype=np.uint32))
        if not len(tris):
            continue
        coord = (4 * (ring - [x, z])).astype("<i2")
        index = tris.astype("u1").tobytes()
        little = bool(np.max(np.abs(coord)) <= 127)
        xy = coord.astype("i1").tobytes() if little else coord.tobytes()
        C = np.rint((center[i] - [x, z]) * 4).astype(int)
        orientation = round(math.degrees(theta) + (90 if d > w else 0)) % 180
        flags[i] |= int(little) * 32
        r = max(1, min(255, round(4 * radius[i])))
        head = struct.pack(
            "<hhHBBBBBBhh",
            x,
            z,
            round(heights[i] * 4),
            n,
            len(tris) // 3,
            flags[i],
            orientation,
            (ident * 67) % 251,
            r,
            *C
        )
        row = head + xy + ao[a:b].tobytes() + index
        groups[(x // 800, z // 800)].append((heights[i], row))
        counts[zone] += 1
    out = bytearray()
    for key in sorted(groups):
        for h, item in sorted(groups[key], key=lambda q: -q[0]):
            out.extend(item)
    Path("data/city-blocks.bin").write_bytes(out)
    Path("data/city-blocks.json").write_text(json.dumps(zones, indent=2) + "\n")
    report(counts, "bytes", len(out), "pitched", sum(1 for f in flags if f & 8))


if __name__ == "__main__":
    prepare(raw)
