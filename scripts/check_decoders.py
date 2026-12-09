#!/usr/bin/env python3
"""Check trial JSON against the TrailsAB / SpatialSpan scoring rules.

The rules are the ones in kelvinlim/lnpi_qualtrics decoders/TrailsAB.py and
SpatialSpan.py: trails rows scored from time_elapsed, spatial recall rows
scored as mean(accuracy) / set_size, with practice rows left in the list.
When GitHub is reachable, the same fixtures are also run through those files.
"""

from __future__ import annotations

import json
import sys
import types
import urllib.request
from pathlib import Path
from statistics import mean

ROOT = Path(__file__).resolve().parents[1]
FIXTURES = Path(__file__).resolve().parent / "fixtures"
GENERATED = ROOT / "test-results" / "generated"
UPSTREAM = {
    "TrailsAB": "https://raw.githubusercontent.com/kelvinlim/lnpi_qualtrics/cc8d75e23ab22c327482e7fc88565a9b033780d4/decoders/TrailsAB.py",
    "SpatialSpan": "https://raw.githubusercontent.com/kelvinlim/lnpi_qualtrics/cc8d75e23ab22c327482e7fc88565a9b033780d4/decoders/SpatialSpan.py",
}


def decode_trails(rows, label="Grid"):
    if isinstance(rows, list):
        picked = [row for row in rows if row.get("trial_type") == "trails"]
        results = {}
        for item in picked:
            key = f"{label}{item['trailsType']}_secs"
            value = item["time_elapsed"] / 1000.0
            results[key] = value
            results[key + "inv"] = 1.0 / value
        return results
    return {
        f"{label}A_secs": None,
        f"{label}B_secs": None,
        f"{label}A_secsinv": None,
        f"{label}B_secsinv": None,
    }


def decode_spatial(rows, label="SpatialSpan"):
    accuracy = {"3": [], "4": [], "5": []}
    results = {}
    if isinstance(rows, list):
        for item in rows:
            if item.get("trial_type") == "spatial-span-recall" and "set_size" in item:
                accuracy[str(item["set_size"])].append(item["accuracy"])
        for key, values in accuracy.items():
            if values:
                percent = mean(values) / float(key)
            else:
                percent = None
            results[f"{label}{key}_perc_accuracy"] = percent
    else:
        for key in ("3", "4", "5"):
            results[f"{label}{key}_perc_accuracy"] = None
    return results


def close(a, b, eps=1e-9):
    if a is None or b is None:
        return a is None and b is None
    return abs(float(a) - float(b)) < eps


def load_upstream(name, url):
    try:
        with urllib.request.urlopen(url, timeout=20) as response:
            source = response.read().decode("utf-8")
    except Exception as exc:  # noqa: BLE001 — offline CI still runs the local rules
        print(f"upstream {name} unavailable ({exc}); using the local equivalent only")
        return None
    stub = types.ModuleType("pandas")
    sys.modules.setdefault("pandas", stub)
    namespace = {"__name__": name}
    exec(compile(source, url, "exec"), namespace)
    print(f"loaded upstream {name}")
    return namespace["decode"]


def check_pair(label, rows, local, upstream):
    got = local(rows)
    if upstream is not None:
        remote = upstream(rows)
        for key, value in got.items():
            if not close(value, remote.get(key)):
                raise SystemExit(f"{label} local {key}={value} != upstream {remote.get(key)}")
        print(f"{label} matches upstream")
    return got


def main():
    trails_up = load_upstream("TrailsAB", UPSTREAM["TrailsAB"])
    spatial_up = load_upstream("SpatialSpan", UPSTREAM["SpatialSpan"])

    trails = json.loads((FIXTURES / "trails.json").read_text())
    spatial = json.loads((FIXTURES / "spatial.json").read_text())
    trails_out = check_pair("fixtures/trails", trails, decode_trails, trails_up)
    spatial_out = check_pair("fixtures/spatial", spatial, decode_spatial, spatial_up)

    if not close(trails_out["GridA_secs"], 12.5) or not close(trails_out["GridA_secsinv"], 1 / 12.5):
        raise SystemExit(f"unexpected trails A summary {trails_out}")
    if not close(trails_out["GridB_secs"], 24.0) or not close(trails_out["GridB_secsinv"], 1 / 24):
        raise SystemExit(f"unexpected trails B summary {trails_out}")
    if not close(spatial_out["SpatialSpan3_perc_accuracy"], 0.5):
        raise SystemExit(f"practice rows were dropped or mis-scored: {spatial_out}")
    if not close(spatial_out["SpatialSpan4_perc_accuracy"], 0.5):
        raise SystemExit(f"unexpected set-size 4 summary {spatial_out}")
    if spatial_out["SpatialSpan5_perc_accuracy"] is not None:
        raise SystemExit(f"empty set size should be None: {spatial_out}")
    if decode_trails({"not": "a list"})["GridA_secs"] is not None:
        raise SystemExit("non-list trails input should yield empty scores")

    if GENERATED.exists():
        for path in sorted(GENERATED.glob("*.json")):
            rows = json.loads(path.read_text())
            if path.name.startswith("trails"):
                scored = check_pair(path.name, rows, decode_trails, trails_up)
                if "GridA_secs" not in scored or "GridB_secs" not in scored:
                    raise SystemExit(f"{path.name} did not yield both trails parts: {scored}")
                for row in rows:
                    if row.get("trial_type") == "trails" and row["trailsType"] == "A":
                        if not close(scored["GridA_secs"], row["time_elapsed"] / 1000.0):
                            raise SystemExit("GridA_secs is not time_elapsed/1000")
            elif path.name.startswith("spatial"):
                scored = check_pair(path.name, rows, decode_spatial, spatial_up)
                recalls = [row for row in rows if row.get("trial_type") == "spatial-span-recall"]
                if not recalls:
                    raise SystemExit(f"{path.name} has no recall rows")
                if recalls[0].get("set_size") == 3 and recalls[0].get("accuracy") == 3:
                    if not close(scored["SpatialSpan3_perc_accuracy"], 1.0):
                        raise SystemExit(f"short run should score 1.0: {scored}")
            print(f"checked generated {path.name}")
    else:
        print("no test-results/generated JSON; fixture checks only")

    print("decoder checks passed")


if __name__ == "__main__":
    main()
