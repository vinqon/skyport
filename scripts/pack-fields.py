"""Use a fixed selection of available USGS sources, serving originals offline."""

from pathlib import Path
import json, runpy, shutil

fields = runpy.run_path(str(Path(__file__).with_name("airport-images.py")))["airports"]
catalog = {}
for code, x, z, w in fields():
    if code in [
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
    ]:
        _, L, left, top, cols, rows, *_ = json.loads(
            Path(f"cache/near-{code}.json").read_text()
        )
        catalog[code] = dict(L=L, left=left, top=top, cols=cols, rows=rows, cx=x, cz=z)
        suffix = "bin"
    else:
        catalog[code] = dict(L=0, cx=x, cz=z, width=w)
        suffix = "jpg"
    shutil.copyfile(f"cache/near-{code}.{suffix}", f"data/field-{code}.{suffix}")
Path("data/field-imagery.json").write_text(json.dumps(catalog, indent=2) + "\n")
