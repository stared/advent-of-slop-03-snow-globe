"""Bake the region data into the repo: a stitched terrarium heightmap PNG and the
Jezioro Żywieckie polygon as GeoJSON. Run with: uv run --with pillow scripts/bake.py"""

import io
import json
import math
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
Z = 12
XS = range(2263, 2269)  # lon 18.92 .. 19.34
YS = range(1391, 1397)  # lat 49.88 .. 49.61


def deg2tile_lat(lat: float, z: int) -> float:
    s = math.sin(math.radians(lat))
    return (0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * (2**z)


def tile_lat(y: int, z: int) -> float:
    n = math.pi * (1 - 2 * y / 2**z)
    return math.degrees(math.atan(math.sinh(n)))


def fetch(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": "advent-snow-globe-bake/0.1"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read()


def bake_heightmap() -> None:
    out = Image.new("RGB", (len(list(XS)) * 256, len(list(YS)) * 256))
    for xi, x in enumerate(XS):
        for yi, y in enumerate(YS):
            tile = Image.open(io.BytesIO(fetch(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png")))
            out.paste(tile.convert("RGB"), (xi * 256, yi * 256))
    dest = ROOT / "public" / "heightmap.png"
    dest.parent.mkdir(parents=True, exist_ok=True)
    out.save(dest)
    print(
        "heightmap:",
        dest,
        out.size,
        f"lon {2263 * 360 / 4096 - 180:.4f}..{2269 * 360 / 4096 - 180:.4f}",
        f"lat {tile_lat(1397, Z):.4f}..{tile_lat(1391, Z):.4f}",
    )


def bake_lake() -> None:
    query = '[out:json][timeout:25];way["name"="Jezioro Żywieckie"];out geom;'
    payload = urllib.parse.urlencode({"data": query}).encode()
    data = urllib.request.Request(
        "https://overpass-api.de/api/interpreter",
        data=payload,
        headers={"User-Agent": "advent-snow-globe-bake/0.1"},
        method="POST",
    )
    body = json.loads(urllib.request.urlopen(data, timeout=60).read())
    polys = []
    for el in body.get("elements", []):
        geom = el.get("geometry")
        if geom and len(geom) >= 4:
            ring = [[round(p["lon"], 6), round(p["lat"], 6)] for p in geom]
            ring.append(ring[0])
            polys.append(ring)
    geometry = {"type": "MultiPolygon", "coordinates": [[poly] for poly in polys]}
    feature = {"type": "Feature", "properties": {"name": "Jezioro Żywieckie", "level_m": 337}, "geometry": geometry}
    gj = {"type": "FeatureCollection", "features": [feature]}
    dest = ROOT / "src" / "data" / "lake-zywiec.json"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps(gj, ensure_ascii=False))
    print("lake:", dest, f"{len(polys)} polygons")


if __name__ == "__main__":
    bake_heightmap()
    bake_lake()
