"""Roof-tone estimates for the polygon districts.
Run after city-blocks.py. All samples come from the original offline layers.
"""

import math
import struct
from pathlib import Path
import json

import io
import numpy as np
from PIL import Image


def sheet(name, n, m, layer):
    packed = Path("data/city-" + layer + "-" + name + ".bin").read_bytes()
    pixels = np.empty((m * 256, n * 256, 3), dtype="u1")
    off = 0
    for j in range(m):
        for i in range(n):
            size = struct.unpack_from("<I", packed, off)[0]
            off += 4
            pixels[j * 256 : (j + 1) * 256, i * 256 : (i + 1) * 256] = np.asarray(
                Image.open(io.BytesIO(packed[off : off + size])).convert("RGB")
            )
            off += size
    return pixels


def gather():
    raw = Path("data/city-blocks.bin").read_bytes()
    coords = []
    off = 0
    while off < len(raw):
        x, z, h, n, nt, flags, theta, seed, r, dx, dz = struct.unpack_from(
            "<hhHBBBBBBhh", raw, off
        )
        coords.append((x + dx * 0.25, z + dz * 0.25, min(r * 0.15, 6), flags))
        off += 16 + n * (3 if flags & 32 else 5) + nt * 3
    data = np.asarray(coords)
    x, z, r, flags = data.T
    lon = (x / 88250 + 57.625) / 360
    lat = (1 - np.arcsinh(np.tan(np.radians(37.62 - z / 111000))) / math.pi) / 2
    tone = np.full((len(x), 3), 0.5)

    def put(tex, u, v, metres):
        ok = (u > 3) & (u < tex.shape[1] - 4) & (v > 3) & (v < tex.shape[0] - 4)
        u, v, radius = u[ok], v[ok], np.minimum(2.8, r[ok] / metres)
        rgb = np.mean(
            [
                tex[(v + j * radius).astype(int), (u + i * radius).astype(int)]
                for i, j in [(0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)]
            ],
            axis=0,
        )
        tone[ok] = rgb / 255

    put(
        np.asarray(Image.open("data/city-sfwest.jpg").convert("RGB")),
        (x + 15000) / 7.8125,
        (z + 24000) / 7.8125,
        7.8125,
    )
    put(
        np.asarray(Image.open("data/city-dt.jpg").convert("RGB")),
        (x + 6200) * 1792 / 6500,
        (z + 22300) * 1792 / 6500,
        3.63,
    )
    put(
        sheet("eastbay", 8, 12, "map"),
        (lon * 16384 - 2624) * 256,
        (lat * 16384 - 6326) * 256,
        7.6,
    )
    for name, L, T, n, m in json.load(open("data/city-close.json")):
        if name in ("oakland", "university"):
            put(
                sheet(name, n, m, "close"),
                (lon * 65536 - L) * 256,
                (lat * 65536 - T) * 256,
                1.9,
            )
    # Quantize luminance and warmth. The source pixel may include shadows,
    # vehicles or treetops, so this is a local hint rather than exact paint.
    mean = np.mean(tone, axis=1)
    red = (tone[:, 0] - tone[:, 2] > 0.117) & (tone[:, 0] - tone[:, 1] > 0.063)
    valid = (tone[:, 1] - tone[:, 0] < 0.071) & (tone[:, 2] - tone[:, 0] < 0.092)
    brightness = np.clip(np.rint(mean * 58 + 5), 14, 55).astype("u1")
    brightness[~valid] = 29
    brightness[red] = brightness[red] + 64
    Path("data/city-block-tones.bin").write_bytes(brightness.tobytes())
    print("roof samples", len(brightness), "warm", red.sum())


gather()
