"""Recalculate first-cohort results from adjudicated judgments and the dispatch key."""

import csv
import json
import statistics
from pathlib import Path
from tempfile import TemporaryDirectory

from prepare import HERE, prepare
from efficiency import efficiency


def summarize(key, observations, usage=None):
    rows = {}
    for record in observations:
        name = record["run"]
        if name in rows or record["grade"] not in {"pass", "fail"}:
            raise ValueError(f"Check grading for {name}")
        rows[name] = (record["grade"] == "pass", int(record["duration_ms"]))
    if set(rows) != {name for name in key if name[:2].isdigit()}:
        raise ValueError("Incomplete or unrecognized cohort")
    times = {"original": [], "candidate": []}
    paired = []
    for index in range(1, 10):
        result = {}
        for suffix in ("a", "b"):
            name = f"{index:02}{suffix}"
            condition = "candidate" if key[name]["candidate"] else "original"
            passed, duration = rows[name]
            result[condition] = passed
            times[condition].append(duration)
        paired.append((result["original"], result["candidate"]))
    report = {
        "pairs": len(paired),
        "original passes": sum(original for original, _ in paired),
        "candidate passes": sum(candidate for _, candidate in paired),
        "wins": paired.count((False, True)),
        "losses": paired.count((True, False)),
        "both pass": paired.count((True, True)),
        "both fail": paired.count((False, False)),
        "single control passes": sum(rows[f"{i}a"][0] for i in range(10, 13)),
        "median turn ms": {name: statistics.median(values) for name, values in times.items()},
    }
    if usage is not None:
        report["estimated standard credits"] = efficiency(key, rows, usage)
    return report


if __name__ == "__main__":
    with TemporaryDirectory() as temp:
        packets = Path(temp) / "replay"
        prepare(packets, 47219)
        key = json.loads((packets / "key.json").read_bytes())
    with (HERE / "observations.csv").open(encoding="utf-8", newline="") as stream:
        observations = list(csv.DictReader(stream))
    with (HERE / "usage.csv").open(encoding="utf-8", newline="") as stream:
        report = summarize(key, observations, csv.DictReader(stream))
    print(json.dumps(report, indent=2))
