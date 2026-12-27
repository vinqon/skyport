"""Convert the georeferenced NASA Earth Observatory 2016 A1 night-light intensity data to a local scalar grid."""

import subprocess
from pathlib import Path
from PIL import Image
import numpy as np

source = Path("cache/blackmarble-a1.tif")
if not source.exists():
    subprocess.run(
        [
            "curl",
            "-fSL",
            "--retry",
            "2",
            "https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144897/BlackMarble_2016_A1_geo_gray.tif",
            "-o",
            str(source),
        ],
        check=True,
    )
Image.MAX_IMAGE_PIXELS = 500000000
with Image.open(source) as src:
    assert src.size == (21600, 21600)
    assert src.tag_v2[33922][3:5] == (-180.0, 90.0)
    assert abs(src.tag_v2[33550][0] - 1 / 240) < 1e-9
    values = np.asarray(src.crop((13200, 11760, 15360, 13920)))[:, :, 0].copy()
    print(
        "Night lights",
        values.shape,
        np.percentile(values, [0, 20, 50, 90, 95, 99, 100]),
    )
    for x, z in [
        (0, 0),
        (363520, 396155),
        (200000, 0),
        (-60000, 0),
        (-3000, -17700),
        (461000, 541000),
    ]:
        print(
            x, z, values[int((3.38 + z / 111000) * 240), int((2.625 + x / 88250) * 240)]
        )
    values.tofile("data/night-intensity.bin")
