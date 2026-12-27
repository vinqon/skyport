"""Compact Microsoft open building footprints around San Diego Bay and Orange County."""

import csv, math, gzip, struct, json, runpy
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor

sources = runpy.run_path(str(Path(__file__).with_name("city-source.py")))
keys = {"023013" + suffix for suffix in ("200", "202", "203", "221")}


def nearby(x, z):
    return any(
        (x - X) ** 2 + (z - Z) ** 2 < radius**2
        for X, Z, radius in [
            (460400, 544000, 4600),
            (464200, 551000, 4900),
            (396100, 438000, 5800),
            (431200, 491800, 4200),
            (452800, 528200, 3300),
            (460000, 548900, 2700),
            (392600, 443500, 3800),
            (406500, 453500, 4200),
            (408800, 459000, 4000),
        ]
    )


def compact(row):
    tile = row["QuadKey"]
    cells = {}
    with gzip.open(f"cache/citydev-ms-{tile}.gz") as f:
        for index, line in enumerate(f):
            obj = json.loads(line)
            shape = obj["geometry"]
            if shape["type"] != "Polygon":
                continue
            verts = shape["coordinates"][0]
            px, pz = verts[0]
            x = (px + 122.375) * 88250
            z = (37.62 - pz) * 111000
            if not (367000 < x < 504000 and 394000 < z < 559700):
                continue
            if x < 386100 and z < 435120:
                continue
            pts = [((a + 122.375) * 88250, (37.62 - b) * 111000) for a, b in verts]
            if len(pts) < 4:
                continue
            dx, dz = max(
                ((X - x, Z - z) for (x, z), (X, Z) in zip(pts, pts[1:])),
                key=lambda p: p[0] ** 2 + p[1] ** 2,
            )
            t = math.atan2(dz, dx) % (math.pi / 2)
            c, s = math.cos(t), math.sin(t)
            ux = [x * c + z * s for x, z in pts]
            uz = [z * c - x * s for x, z in pts]
            w = max(ux) - min(ux)
            d = max(uz) - min(uz)
            area = w * d
            if area < 72 or max(w, d) > 320 or min(w, d) < 4:
                continue
            u, v = (max(ux) + min(ux)) / 2, (max(uz) + min(uz)) / 2
            x, z = round(u * c - v * s), round(u * s + v * c)
            h = obj["properties"].get("height") or -1
            if h < 2.8:
                h = 4 + index % 5 if area < 500 else 7 + index % 6
            h = min(150, round(h))
            spacing = 67 if nearby(x, z) else 192
            key = (
                (x, z, 0) if area > 3000 or h > 23 else (x // spacing, z // spacing, 1)
            )
            if key in cells and cells[key][0] > area:
                continue
            cells[key] = (
                area,
                [
                    x,
                    z,
                    min(220, round(w * 0.89)),
                    min(220, round(d * 0.89)),
                    h,
                    round(math.degrees(t)),
                ],
            )
    print(tile, len(cells), flush=True)
    return [p for _, p in cells.values()]


if __name__ == "__main__":
    directory = Path("cache/citydev-links.csv")
    sources["get"](
        "https://minedbuildings.z5.web.core.windows.net/global-buildings/dataset-links.csv",
        directory,
    )
    rows = [
        r
        for r in csv.DictReader(directory.open())
        if r["Location"] == "UnitedStates" and r["QuadKey"] in keys
    ]
    if len(rows) != len(keys):
        raise ValueError("Incomplete catalog")
    with ThreadPoolExecutor(3) as ex:
        list(ex.map(sources["microsoft"], rows))
    with ProcessPoolExecutor(3) as ex:
        data = [p for result in ex.map(compact, rows) for p in result]
    data.sort(
        key=lambda p: ((p[0] - 360000) // 4000, (p[1] - 390000) // 4000, -p[4], p[0])
    )
    print("Total", len(data), flush=True)
    with open("data/diego-towns.bin", "wb") as f:
        for x, z, w, d, h, a in data:
            i = (x - 360000) // 4000
            j = (z - 390000) // 4000
            f.write(
                struct.pack(
                    "<BBHHBBBB",
                    i,
                    j,
                    x - 360000 - 4000 * i,
                    z - 390000 - 4000 * j,
                    w,
                    d,
                    h,
                    a,
                )
            )
    Path("data/diego-sources.json").write_text(json.dumps(rows, indent=1))
