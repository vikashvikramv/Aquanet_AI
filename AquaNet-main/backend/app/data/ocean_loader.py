"""
Ocean Data Loader — Reads structured CSV into memory at startup.
No random values, no mock data. All data comes from the CSV file.
"""

import csv
import os
import logging
from typing import List, Dict

logger = logging.getLogger("aquanet.data")

_OCEAN_DATA: List[Dict] = []
_CSV_PATH = os.path.join(os.path.dirname(__file__), "ocean_data.csv")


def load_ocean_data() -> List[Dict]:
    """Load ocean data from CSV file. Called once at startup."""
    global _OCEAN_DATA

    if _OCEAN_DATA:
        return _OCEAN_DATA

    if not os.path.isfile(_CSV_PATH):
        raise FileNotFoundError(
            f"Ocean data file not found: {_CSV_PATH}. "
            "This file is required for zone generation."
        )

    rows = []
    with open(_CSV_PATH, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for i, row in enumerate(reader):
            rows.append({
                "index": i,
                "zone_id": f"Z{i + 1:03d}",
                "name": row["name"].strip(),
                "lat": float(row["lat"]),
                "lon": float(row["lon"]),
                "sst": float(row["sst"]),
                "chlorophyll": float(row["chlorophyll"]),
                "salinity": float(row["salinity"]),
                "dist_shelf": float(row["dist_shelf"]),
            })

    _OCEAN_DATA = rows
    logger.info(f"✅ Loaded {len(rows)} ocean zones from {_CSV_PATH}")
    return _OCEAN_DATA


def get_ocean_data() -> List[Dict]:
    """Get cached ocean data. Loads from CSV if not yet loaded."""
    if not _OCEAN_DATA:
        load_ocean_data()
    return _OCEAN_DATA


def get_zone_by_id(zone_id: str) -> Dict | None:
    """Look up a single zone by ID (e.g. 'Z001')."""
    data = get_ocean_data()
    return next((z for z in data if z["zone_id"] == zone_id), None)
