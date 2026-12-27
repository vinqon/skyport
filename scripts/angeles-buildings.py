"""LA + Santa Barbara OSM and Ventura County MS footprints, sampled to LOD blocks."""

from pathlib import Path
import csv, json, math, runpy, struct, osmium, gzip, re
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor

sources = runpy.run_path(str(Path(__file__).with_name("city-source.py")))
keys = ["023012123", "023012132", "023012133", "023012310"]


def pos(p):
    return ((p[0] + 122.375) * 88250, (37.62 - p[1]) * 111000)


def qty(k):
    m = re.match(r"[\d.]+", k or "")
    try:
        return float(m[0]) * (0.3048 if "ft" in k else 1) if m else 0
    except:
        return 0


def stream(region):
    if region in keys:
        with gzip.open("cache/citydev-ms-" + region + ".gz") as f:
            for i, line in enumerate(f):
                b = json.loads(line)
                if b["geometry"]["type"] != "Polygon":
                    continue
                p = b["geometry"]["coordinates"][0]
                x, z = pos(p[0])
                if (
                    190000 < x < 341500
                    and 288000 < z < 420000
                    and not (214800 < x < 250500 and 349000 < z < 358800)
                ):
                    yield i, round(b["properties"].get("height") or -1), list(
                        map(pos, p)
                    ), None
    else:
        path = Path("cache/angeles-" + region + ".osm.pbf")
        sources["get"](
            "https://download.bbbike.org/osm/bbbike/"
            + region
            + "/"
            + region
            + ".osm.pbf",
            path,
        )
        for w in (
            osmium.FileProcessor(path)
            .with_locations()
            .with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
            .with_filter(osmium.filter.KeyFilter("building", "building:part"))
        ):
            if (
                not w.is_closed()
                or len(w.nodes) < 4
                or w.tags.get("building") in ("shed", "roof", "garage", "carport")
            ):
                continue
            h = qty(w.tags.get("height")) or qty(w.tags.get("building:levels")) * 3.4
            if not w.tags.get("building") and h < 45:
                continue
            yield w.id, round(h), [pos((n.lon, n.lat)) for n in w.nodes], w.tags.get(
                "name"
            )


def blocks(region):
    rows = {}
    cores = []
    for i, h, p, name in stream(region):
        if len(p) < 4:
            continue
        x, z = p[0]
        dx, dz = max(
            ((X - x, Z - z) for (x, z), (X, Z) in zip(p, p[1:])),
            key=lambda d: d[0] * d[0] + d[1] * d[1],
        )
        t = math.atan2(dz, dx) % (math.pi / 2)
        s, c = math.sin(t), math.cos(t)
        u = [x * c + z * s for x, z in p]
        v = [z * c - x * s for x, z in p]
        w, d = max(u) - min(u), max(v) - min(v)
        area = w * d
        if area < 67 or min(w, d) < 4 or max(w, d) > 360:
            continue
        a, b = (max(u) + min(u)) / 2, (max(v) + min(v)) / 2
        x, z = round(a * c - b * s), round(a * s + b * c)
        if not (180000 <= x < 430000 and 283000 <= z < 453000):
            continue
        if h >= 110 or (
            name
            and re.search(
                "Stadium|Observatory|Concert Hall|US Bank Tower|Grand Center|City Hall|Griffith|La Brea|Dodger|Disney|SoFi",
                name,
            )
        ):
            cores.append(
                [
                    h,
                    x,
                    z,
                    round(w),
                    round(d),
                    round(math.degrees(t)),
                    name,
                    [[round(X, 1), round(Z, 1)] for X, Z in p],
                ]
            )
        if h <= 2:
            h = 9 + i % 9 if area > 1000 else 4 + i % 6
        dense = (
            (360000 < x < 366000 and 392000 < z < 399200)
            or (350000 < x < 355000 and 403800 < z < 412000)
            or (366000 < x < 374000 and 415000 < z < 425000)
        )
        spacing = 40 if dense else 140 if region == "LosAngeles" else 168
        key = (
            (x // 9, z // 9, 0)
            if area > 3200 or h >= 29
            else (x // spacing, z // spacing, 1)
        )
        if key not in rows or rows[key][0] < area:
            rows[key] = (
                area,
                [
                    x,
                    z,
                    min(249, round(0.89 * w)),
                    min(249, round(0.89 * d)),
                    min(255, h),
                    round(math.degrees(t)),
                ],
            )
    print(region, len(rows), len(cores), flush=True)
    if cores:
        Path("cache/angeles-" + region + ".json").write_text(
            json.dumps(sorted(cores, reverse=True))
        )
    return [p for a, p in rows.values()]


def towers():
    rows = json.loads(Path("cache/angeles-LosAngeles.json").read_text())
    named = []
    for h, x, z, w, d, a, n, p in rows:
        if not n or h < 140 or x < 361000 or x > 365000 or z < 394000 or z > 398000:
            continue
        if any(math.hypot(X - x, Z - z) < 38 for H, X, Z, *_ in named):
            continue
        named.append((h, x, z, w, d, a))
    Path("data/angeles-towers.json").write_text(json.dumps(named))


def save(name, rows):
    rows.sort(
        key=lambda p: ((p[0] - 180000) // 4000, (p[1] - 280000) // 4000, -p[4], p[0])
    )
    with open("data/angeles-" + name + ".bin", "wb") as f:
        for x, z, w, d, h, a in rows:
            i = (x - 180000) // 4000
            j = (z - 280000) // 4000
            f.write(
                struct.pack(
                    "<BBHHBBBB",
                    i,
                    j,
                    x - 180000 - 4000 * i,
                    z - 280000 - 4000 * j,
                    w,
                    d,
                    h,
                    a,
                )
            )


if __name__ == "__main__":
    index = Path("cache/citydev-links.csv")
    sources["get"](
        "https://minedbuildings.z5.web.core.windows.net/global-buildings/dataset-links.csv",
        index,
    )
    urls = [
        r
        for r in csv.DictReader(index.open())
        if r["Location"] == "UnitedStates" and r["QuadKey"] in keys
    ]
    Path("data/angeles-sources.json").write_text(json.dumps(urls, indent=1))
    with ProcessPoolExecutor(4) as pool:
        data = pool.map(blocks, ["LosAngeles", "SantaBarbara"])
        with ThreadPoolExecutor(2) as ex:
            list(ex.map(sources["microsoft"], urls))
        files = pool.map(blocks, keys)
        save("urban", [p for r in data for p in r])
        save("county", [p for r in files for p in r])

        towers()
