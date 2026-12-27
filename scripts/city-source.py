"""Prepare the openly licensed, regional building footprint source archives.
Run from the repository root before city-west.py and city-boroughs.py.
It is unnecessary to download these archives to build or play the game.
"""

import csv
import json
import subprocess
from pathlib import Path
from urllib.parse import urlparse
from concurrent.futures import ThreadPoolExecutor

cache = Path("cache")
cache.mkdir(exist_ok=True)


def get(url, output):
    if output.exists():
        return
    tmp = output.with_name(output.name + ".download")
    subprocess.run(
        ["curl", "-fsSL", "--retry", "3", "--max-time", "360", url, "-o", str(tmp)],
        check=True,
    )
    tmp.replace(output)


def osm_file(city):
    get(
        f"https://download.bbbike.org/osm/bbbike/{city}/{city}.osm.pbf",
        cache / f"citydev-{city}.osm.pbf",
    )


def microsoft(record):
    url = record["Url"]
    if (
        urlparse(url).scheme != "https"
        or urlparse(url).hostname != "minedbuildings.z5.web.core.windows.net"
    ):
        raise RuntimeError("Unexpected footprint source")
    get(url, cache / f"citydev-ms-{record['QuadKey']}.gz")


if __name__ == "__main__":
    directory = cache / "citydev-links.csv"
    get(
        "https://minedbuildings.z5.web.core.windows.net/global-buildings/dataset-links.csv",
        directory,
    )
    keys = {
        "023012010",
        "023010210",
        "023010320",
        "023010201",
        "023010212",
        "023010231",
        "023010232",
        "023010233",
    }
    with directory.open() as f:
        rows = [
            r
            for r in csv.DictReader(f)
            if r["Location"] == "UnitedStates" and r["QuadKey"] in keys
        ]
    if len(rows) != len(keys):
        raise RuntimeError("Footprint index is incomplete")
    with ThreadPoolExecutor(2) as pool:
        list(pool.map(osm_file, ["Berkeley", "Sacramento", "Stockton", "SantaCruz"]))
        list(pool.map(microsoft, rows))
    Path("data/city-footprint-sources.json").write_text(json.dumps(rows, indent=1))
