"""Two independent datasets for additional urban blocks. See CITY.md."""

from pathlib import Path
import struct, math, json, gzip, re, osmium
from concurrent.futures import ProcessPoolExecutor

origins = [
    ("Berkeley", 15000, -28000, 102, 23500),
    ("Sacramento", 82000, -108000, 135, 16200),
    ("Stockton", 97500, -36500, 120, 11600),
    ("SantaCruz", 30000, 72500, 119, 11800),
    ("Monterey", 46000, 114000, 89, 12000),
    ("SantaRosa", -34000, -95000, 109, 12300),
    ("Napa", 9500, -72000, 117, 9900),
    ("Modesto", 124000, -2400, 125, 11300),
    ("Salinas", 66000, 104000, 120, 10200),
]


def point(p):
    return ((p[0] + 122.375) * 88250, (37.62 - p[1]) * 111000)


def number(v):
    m = re.match(r"[0-9.]+", v or "")
    try:
        return float(m[0]) * (0.3048 if "ft" in v else 1) if m else 0
    except ValueError:
        return 0


def osm(city):
    for w in (
        osmium.FileProcessor("cache/citydev-" + city + ".osm.pbf")
        .with_locations()
        .with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
        .with_filter(osmium.filter.KeyFilter("building"))
    ):
        if (
            len(w.nodes) < 4
            or not w.is_closed()
            or w.tags.get("building") in ["shed", "garage", "carport", "roof"]
        ):
            continue
        h = number(w.tags.get("height")) or number(w.tags.get("building:levels")) * 3.35
        yield [point((p.lon, p.lat)) for p in w.nodes], h, w.id


def ms(city):
    keys = {
        "Monterey": ["232", "2010"],
        "SantaRosa": ["201"],
        "Napa": ["201", "212", "210"],
        "Modesto": ["231", "320"],
        "Salinas": ["232", "233"],
    }[city]
    for key in keys:
        tile = ("02301" if len(key) == 4 else "023010") + key
        with gzip.open("cache/citydev-ms-" + tile + ".gz") as f:
            for i, line in enumerate(f):
                b = json.loads(line)
                h = b["properties"].get("height") or 0
                if b["geometry"]["type"] != "Polygon":
                    continue
                yield list(map(point, b["geometry"]["coordinates"][0])), max(h, 0), i


def blocks(index):
    city, cx, cz, spacing, radius = origins[index]
    rows = {}
    for pts, h, id in osm(city) if index < 4 else ms(city):
        if len(pts) < 4:
            continue
        x, z = pts[0]
        if abs(x - cx) > radius or abs(z - cz) > radius:
            continue
        if index == 0 and x < 4750:
            continue
        if index == 2 and x < 92000 and z < -43900:
            continue
        if index == 4 and x > 55100:
            continue
        if index == 6 and x < -3000:
            continue
        dx, dz = max(
            ((a - x, b - z) for (x, z), (a, b) in zip(pts, pts[1:])),
            key=lambda a: a[0] * a[0] + a[1] * a[1],
        )
        theta = math.atan2(dz, dx) % (math.pi / 2)
        c, s = math.cos(theta), math.sin(theta)
        u = [x * c + z * s for x, z in pts]
        v = [z * c - x * s for x, z in pts]
        w, d = max(u) - min(u), max(v) - min(v)
        area = w * d
        if area < 64 or min(w, d) < 4 or max(w, d) > 400:
            continue
        m, n = (max(u) + min(u)) / 2, (max(v) + min(v)) / 2
        x = round(m * c - n * s)
        z = round(m * s + n * c)
        h = round(h or (9 + id % 9 if area > 840 else 5 + id % 5))
        if h < 3:
            continue
        core = any(
            (x - X) ** 2 + (z - Z) ** 2 < 1900**2
            for X, Z in [
                (9400, -20700),
                (9800, -27800),
                (77900, -106000),
                (95700, -37200),
                (42400, 113000),
                (-31900, -91000),
                (30600, 72000),
                (121000, -2200),
            ]
        )
        cell = 43 if core else spacing
        key = (x, z, 0) if area > 2100 or h >= 22 else (x // cell, z // cell, 1)
        if key in rows and rows[key][0] > area:
            continue
        rows[key] = (
            area,
            (
                x,
                z,
                round(min(240, w * 0.91)),
                round(min(240, d * 0.91)),
                min(250, h),
                round(math.degrees(theta)),
            ),
        )
    print(city, len(rows), flush=True)
    return b"".join(
        struct.pack("<BhhBBBB", index, x - cx, z - cz, w, d, h, a)
        for _, (x, z, w, d, h, a) in sorted(rows.values(), key=lambda row: -row[1][4])
    )


if __name__ == "__main__":
    with ProcessPoolExecutor(4) as pool:
        result = list(pool.map(blocks, range(len(origins))))
    Path("data/city-east.bin").write_bytes(b"".join(result[:4]))
    Path("data/city-inland.bin").write_bytes(b"".join(result[4:]))
    Path("data/city-origins.json").write_text(
        json.dumps([entry[:3] for entry in origins], indent=1)
    )
