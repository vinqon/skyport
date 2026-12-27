"""Collect the public NAIP imagery used beyond the Bay Area."""

from concurrent.futures import ThreadPoolExecutor
import runpy
from pathlib import Path

collect = runpy.run_path(str(Path(__file__).with_name("city-aerial.py")))["collect"]

# name, x, z, edge length (m), width (pixels), JPEG quality returned by USGS
layers = [
    ("cali", -95000, -148000, 286000, 3072, 72),
    ("smf", 57000, -128000, 31000, 1792, 75),
    ("santarosa", -50000, -109000, 26000, 2560, 80),
]
if __name__ == "__main__":
    with ThreadPoolExecutor(2) as pool:
        list(pool.map(lambda item: collect(*item), layers))
