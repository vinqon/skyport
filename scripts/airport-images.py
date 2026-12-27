"""Source imagery for the alternate airports. Keep original JPEG responses."""

from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import io, json, subprocess
from PIL import Image


def airports():

    yield "KOAK", 13000, -11000, 6400
    yield "KSJC", 39500, 28600, 6300
    for field in json.loads(Path("data/fields.json").read_text()):
        pts = [p for r in field["runways"] for p in r[2:]]
        x, z = zip(*(p[1:] for p in pts))
        yield field["code"], round((max(x) + min(x)) / 2), round(
            (max(z) + min(z)) / 2
        ), 5850


def fetch(args):
    code, x, z, w = args
    target = Path("cache/near-%s.jpg" % code)
    west, east = (x - w / 2) / 88250 - 122.375, (x + w / 2) / 88250 - 122.375
    north, south = 37.62 - (z - w / 2) / 111000, 37.62 - (z + w / 2) / 111000
    size = 2304
    url = (
        "https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage"
        f"?bbox={west:.7f},{south:.7f},{east:.7f},{north:.7f}&bboxSR=4326&size={size},{size}"
        "&imageSR=4326&format=jpg&adjustAspectRatio=false&compressionQuality=84&f=image"
    )
    try:
        if not target.exists():
            data = subprocess.check_output(["curl", "-fsSL", "--max-time", "32", url])
            with Image.open(io.BytesIO(data)) as im:
                assert im.size == (size, size)
                im.verify()
            target.write_bytes(data)
        print(code, target.stat().st_size, flush=True)
    except Exception as e:
        print(code, "alternate source required", flush=True)


if __name__ == "__main__":
    with ThreadPoolExecutor(3) as pool:
        list(
            pool.map(
                fetch,
                (
                    a
                    for a in airports()
                    if a[0]
                    not in [
                        "KSMF",
                        "KSTS",
                        "KAPC",
                        "KMOD",
                        "KTVL",
                        "KTRK",
                        "KMHR",
                        "KRNO",
                        "KMER",
                        "KFAT",
                        "KSBP",
                        "KSMX",
                        "KSBA",
                        "KLAX",
                        "KLGB",
                        "KSNA",
                        "KSAN",
                    ]
                ),
            )
        )
