"""Rasterise the SF downtown streets, open spaces and estimated building shadows."""

import sys
import struct
import math
import random
import osmium
from PIL import Image, ImageDraw, ImageFilter
from shapely.geometry import MultiPoint

random.seed(311)
N = 2048
park = "--presidio" in sys.argv
west, north = (-11500, -23800) if park else (-5500, -21500)


def xy(x, z):
    return (round((x - west) * N / 5000), round((z - north) * N / 5000))


def point(p):
    return xy((p.lon + 122.375) * 88250, (37.62 - p.lat) * 111000)


image = Image.new("RGB", (N, N), "#879260" if park else "#a79886")
draw = ImageDraw.Draw(image)
roads = []
trees = []
width = {
    "motorway": 9,
    "motorway_link": 5,
    "trunk": 7,
    "primary": 7,
    "secondary": 6,
    "tertiary": 5,
    "residential": 4,
    "service": 2,
    "unclassified": 3,
}
for way in (
    osmium.FileProcessor("cache/sf.osm.pbf")
    .with_locations()
    .with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
    .with_filter(
        osmium.filter.KeyFilter("highway", "leisure", "landuse", "natural", "building")
    )
):
    if len(way.nodes) < 2:
        continue
    x, z = point(way.nodes[0])
    if x < -100 or x > N + 100 or z < -100 or z > N + 100:
        continue
    pts = [point(p) for p in way.nodes]
    t = way.tags
    if t.get("highway") in width and t.get("tunnel") != "yes":
        roads.append((pts, width[t["highway"]]))
    elif way.is_closed():
        if (
            t.get("landuse") in ["grass", "forest", "meadow"]
            or t.get("leisure") in ["recreation_ground", "park", "garden", "playground"]
            or t.get("natural") in ["wood", "grassland", "scrub"]
        ):
            draw.polygon(
                pts, random.choice(["#718457", "#627746", "#718657", "#83916a"])
            )
        elif t.get("building"):
            draw.polygon(
                pts,
                random.choice(["#ad9e93", "#acaba0", "#c2b2a7", "#aa9a8b", "#b8ab98"]),
            )
if park:
    # Sample park canopies. Road surfaces are painted after the groves.
    for _ in range(54000):
        u, v = random.randrange(N), random.randrange(N)
        if u < 3 or v < 3 or u > N - 4 or v > N - 4:
            continue
        r, g, b = image.getpixel((u, v))
        if g < r or not (500 < v < 1980):
            continue
        density = math.sin(u * 0.024) + math.sin(v * 0.028) + math.sin((v + u) * 0.021)
        if density < 0.4 or random.random() > 0.7:
            continue
        draw.ellipse((u - 4, v - 4, u + 1, v + 1), "#374d38")
        color = random.choice(["#547141", "#667d47", "#475e40"])
        draw.ellipse((u - 2, v - 2, u + 3, v + 3), color)
        if random.random() < 0.48:
            trees.append((u, v))
for pts, w in roads:
    draw.line(pts, "#beb8ad", width=w + 3)
for pts, w in roads:
    draw.line(pts, "#696765" if w > 3 else "#7e7771", width=w)
for pts, w in roads:
    if w >= 6:
        draw.line(pts, "#9d9481", width=1)
    if w >= 4:
        for (a, b), (c, d) in zip(pts, pts[1:]):
            L = math.hypot(a - c, b - d)
            for i in range(5, int(L) - 4, 9):
                if random.random() < 0.62:
                    x = a + ((c - a) * i - (d - b) * (w * 0.5 + 1)) / L
                    z = b + ((d - b) * i + (c - a) * (w * 0.5 + 1)) / L
                    draw.ellipse(
                        (x - 1.5, z - 1.5, x + 1.5, z + 1.5),
                        random.choice(["#536441", "#527044", "#60744c"]),
                    )
shadow = Image.new("L", (N, N))
ink = ImageDraw.Draw(shadow)
for x, z, w, d, h, angle in struct.iter_unpack(
    "<hhBBBB", open("data/city.bin", "rb").read()
):
    z -= 15000
    if angle > 127 or not (
        west - 200 < x < west + 5200 and north - 200 < z < north + 5200
    ):
        continue
    a = math.radians(angle)
    pts = [
        xy(
            x + (math.cos(a) * u * w - math.sin(a) * v * d) * 0.48 - k * h,
            z + (math.sin(a) * u * w + math.cos(a) * v * d) * 0.48 - k * h * 0.74,
        )
        for k in (0, 1)
        for u in (1, -1)
        for v in (1, -1)
    ]
    poly = MultiPoint(pts).convex_hull
    if poly.geom_type == "Polygon":
        ink.polygon(list(poly.exterior.coords), 100)
dark = Image.new("RGB", (N, N), "#222738")
image = Image.composite(dark, image, shadow.filter(ImageFilter.GaussianBlur(1.13)))
if park:
    import json

    image.quantize(64).save("data/city-presidio.png")
    clear = [
        (west + round(u * 5000 / N), north + round(v * 5000 / N))
        for u, v in trees
        if image.getpixel((u, v))[1] > image.getpixel((u, v))[0] + 10
    ]
    json.dump(clear, open("data/groves.json", "w"), separators=(",", ":"))
else:
    image.quantize(64).save("data/city-core.png")
