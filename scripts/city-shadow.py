"""Directional depth map for central SF façades and their shadows."""

import math
import struct
from PIL import Image, ImageDraw
import numpy as np
from collections import defaultdict

N = 2048
depth = Image.new("L", (N, N))
draw = ImageDraw.Draw(depth)
relief = np.fromfile("data/city-relief.bin", dtype="<i2").reshape(1281, 1281)
rows = defaultdict(list)
for x, z, w, d, h, a in struct.iter_unpack(
    "<hhBBBB", open("data/city.bin", "rb").read()
):
    z -= 15000
    if a > 127 or not (-6600 < x < 0 and -22300 < z < -15500):
        continue
    y = relief[round((z + 31000) / 31.25), round((x + 18000) / 31.25)] * 0.5
    if y < 0.25:
        continue
    if abs(x + 1934) < 10 and abs(z + 18845) < 10:
        h = 326
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    for k in range(0, h, 4):
        alt = y + h - k
        pts = [
            (
                round((x + 6400 + (u * c * w - v * s * d) * 0.45 - alt * 1.02) / 3),
                round((z + 22120 + (u * s * w + v * c * d) * 0.45 - alt * 0.75) / 3),
            )
            for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))
        ]
        rows[round(alt * 0.6667)].append(pts)
for level, polys in sorted(rows.items()):
    for p in polys:
        draw.polygon(p, level)
depth.save("data/city-shade.png")
