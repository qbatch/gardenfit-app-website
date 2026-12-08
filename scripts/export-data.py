#!/usr/bin/env python3
"""Export the website's ZIP and calendar data from the app's bundled catalog (ADR-066).

Run from anywhere: python3 scripts/export-data.py [path/to/catalog.sqlite]
The default is the app repo (gardenfit-app-ios) checked out next to this one.
Re-run whenever the app's catalog.sqlite changes, then commit the output.
"""
import json
import shutil
import sqlite3
import sys
from pathlib import Path

WEB = Path(__file__).resolve().parent.parent
CATALOG = (Path(sys.argv[1]).resolve() if len(sys.argv) > 1
           else WEB.parent / "gardenfit-app-ios/GardenFit/Resources/catalog.sqlite")
ZIP_DIR = WEB / "public/data/zip"
SITE_DATA = WEB / "src/data/regional.json"
BANDS = ["US-HZ3-5", "US-HZ6-7", "US-HZ8-9", "US-HZ10-11"]


def months(value):
    """'3-5' -> [3,4,5]; '11-2' wraps; '3,9-10' is a list of parts."""
    found = set()
    for part in value.split(","):
        first, _, last = part.strip().partition("-")
        start, end = int(first), int(last or first)
        if not (1 <= start <= 12 and 1 <= end <= 12):
            raise ValueError(f"bad months: {value!r}")
        found.update((start - 1 + i) % 12 + 1 for i in range((end - start) % 12 + 1))
    return sorted(found)


def dump(path, data):
    path.write_text(json.dumps(data, separators=(",", ":"), sort_keys=True) + "\n")


def main():
    db = sqlite3.connect(f"file:{CATALOG}?mode=ro", uri=True)
    meta = dict(db.execute("SELECT key, value FROM meta"))

    # ZIP files: {"10001": ["7b", "03/30", "11/20"]}; frost dates only where NOAA has them.
    frost = {z: (s, a) for z, s, a in db.execute(
        "SELECT zip, last_spring_freeze, first_autumn_freeze FROM zip_frost WHERE region_code = 'US'")}
    groups = {}
    for zip_code, zone in db.execute("SELECT zip, zone FROM zip_zone WHERE region_code = 'US'"):
        groups.setdefault(zip_code[:3], {})[zip_code] = [zone, *frost.get(zip_code, ())]
    shutil.rmtree(ZIP_DIR, ignore_errors=True)
    ZIP_DIR.mkdir(parents=True)
    for prefix, rows in groups.items():
        dump(ZIP_DIR / f"{prefix}.json", rows)

    # Same name choice as the app: first common name by language, then name.
    names = {}
    for taxon, name in db.execute("SELECT taxon_id, name FROM common_name ORDER BY language, name"):
        names.setdefault(taxon, name)

    bands = {band: [] for band in BANDS}
    for band in BANDS:
        plants = {}
        for taxon, scientific, field, value in db.execute(
                "SELECT t.taxon_id, t.scientific_name, f.field, f.value FROM fact f JOIN taxon t USING (taxon_id) "
                "WHERE t.retired = 0 AND f.region_code = ? AND f.field IN ('planting_months', 'bloom_months')",
                (band,)):
            plant = plants.setdefault(taxon, {
                "name": names.get(taxon, scientific), "scientific": scientific, "plant": [], "bloom": []})
            plant["plant" if field == "planting_months" else "bloom"] = months(value)
        bands[band] = sorted(plants.values(), key=lambda p: (p["name"].casefold(), p["scientific"]))

    accessed = db.execute("SELECT max(accessed) FROM zip_zone WHERE source_id = 'prism-phzm-2023'").fetchone()[0]
    dump(SITE_DATA, {
        "catalogVersion": meta["catalog_version"],
        "built": meta["built"],
        "zoneAccessed": accessed,
        "bands": bands,
    })
    print(f"catalog {meta['catalog_version']}: {sum(map(len, groups.values()))} ZIPs in {len(groups)} files, "
          + ", ".join(f"{band} {len(rows)} plants" for band, rows in bands.items()))


if __name__ == "__main__":
    main()
