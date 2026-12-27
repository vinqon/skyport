"""Estimate vegetation potential on a 96 m grid from public USGS colour bands.
No source image pixels are exported. The output is a scalar suitability index.
"""

import numpy as np
import json, struct, io
from PIL import Image
from pathlib import Path
from scipy.ndimage import gaussian_filter

layers = json.loads(Path("data/yosemite-imagery.json").read_text())
X, Z = np.meshgrid(np.arange(1536) * 96 + 159000, np.arange(1280) * 96 - 59000)
out = np.zeros(X.shape, np.float32)
for name, l, left, top, cols, rows, *_ in (layers[0], layers[1], layers[4]):
    x = ((X / 88250 + 57.625) / 360 * 2**l - left) * 256
    y = (
        (1 - np.arcsinh(np.tan(np.radians(37.62 - Z / 111000))) / np.pi) * 2 ** (l - 1)
        - top
    ) * 256
    source = io.BytesIO(Path("data/yosemite-" + name + ".bin").read_bytes())
    index = np.zeros((rows * 256, cols * 256), dtype=np.float32)
    for j in range(rows):
        for i in range(cols):
            n = struct.unpack("<I", source.read(4))[0]
            p = Image.open(io.BytesIO(source.read(n))).convert("RGB")
            r, g, b = np.array(p, dtype=np.float32).transpose((2, 0, 1))
            green = np.clip((g - r + 5) / 17, 0, 1) * np.clip((g - b + 8) / 12, 0, 1)
            canopy = np.clip((155 - r) / 80, 0, 1) * green
            index[j * 256 : j * 256 + 256, i * 256 : i * 256 + 256] = canopy
    index = gaussian_filter(index, 1.65 if l == 12 else 0.63)
    valid = (x > 0) & (x < cols * 256) & (y > 0) & (y < rows * 256)
    out[valid] = index[y[valid].astype(int), x[valid].astype(int)]
out = np.rint(out * 15).astype(np.uint8)
(out[:, ::2] + (out[:, 1::2] << 4)).tofile("data/yosemite-canopy.bin")
print(np.mean(out), np.percentile(out, [30, 60, 90]))
