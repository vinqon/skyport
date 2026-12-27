"""Fetch missing public-domain USGS NAIP natural-colour layers, with no API key.
USGS, USDA, The National Map: Orthoimagery. January 09, 2025.
"""

from pathlib import Path
import subprocess
from PIL import Image

# Origin in game metres, edge in metres, sample count, server JPEG quality.
layers = [
    ("aerial-bay", -28000, -42000, 88000, 4000, 86),
    ("aerial-gate", -11800, -25300, 7200, 3072, 86),
    ("airport", -9000, -6500, 14500, 2304, 78),
    ("dt", -6200, -22300, 6500, 1792, 78),
    ("sfwest", -15000, -24000, 18000, 2304, 78),
    ("valley", 22000, 16000, 35500, 2048, 78),
]


def collect(name, x, z, width, size, quality):
    target = Path(f"data/city-{name}.jpg")
    if not target.exists():
        west = -122.375 + x / 88250
        east = west + width / 88250
        north = 37.62 - z / 111000
        south = north - width / 111000
        url = (
            "https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage"
            f"?bbox={west:.7f},{south:.7f},{east:.7f},{north:.7f}&bboxSR=4326&size={size},{size}"
            f"&imageSR=4326&format=jpg&adjustAspectRatio=false&compressionQuality={quality}&f=image"
        )
        response = subprocess.check_output(
            ["curl", "-fsSL", "--max-time", "140", "--retry", "2", url]
        )
        from io import BytesIO

        with Image.open(BytesIO(response)) as raster:
            if raster.format != "JPEG" or raster.size != (size, size):
                raise ValueError(f"Invalid tile: {name}")
            raster.verify()
        with target.open("xb") as fp:
            fp.write(response)
    with Image.open(target) as raster:
        if raster.format != "JPEG" or raster.size != (size, size):
            raise ValueError(f"Invalid layer: {target}")
        raster.verify()
    print(target, size)


if __name__ == "__main__":
    for layer in layers:
        collect(*layer)
