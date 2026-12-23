"""Check delivered bytes and summarize team resource use at v1 Standard rates."""

import csv
import json
import subprocess
import sys
from collections import defaultdict
from pathlib import Path

from prepare import HERE, V1, inventory

sys.path.insert(0, str(V1))
from efficiency import credits, display, total


def effort():
    groups = defaultdict(list)
    seen = set()
    with (HERE / "usage.csv").open(encoding="utf-8", newline="") as stream:
        for row in csv.DictReader(stream):
            name = row["run"]
            if name in seen:
                raise ValueError(f"Duplicate agent {name}")
            seen.add(name)
            team = name.split("_")[0]
            if team not in ("bay", "quay", "coordinator"):
                team = "shared"
            groups[team].append(row)
    expected = {"port", "browser_check", "play_oracle", "technical_review", "coordinator"}
    for team in ("bay", "quay"):
        expected.update(f"{team}_{role}" for role in ("lead", "engineer", "successor"))
    if not expected.issubset(seen):
        raise ValueError(f"Incomplete staffing record: {expected - seen}")
    return {
        group: {
            "estimated_standard_credits": display(total([credits(row) for row in rows])),
            "agent_seconds": None if group == "coordinator" else sum(
                int(row["duration_ms"]) for row in rows
            ) / 1000,
        }
        for group, rows in groups.items()
    }


def report():
    result = effort()
    verdicts = json.loads((HERE / "results.json").read_bytes())
    for team in ("bay", "quay"):
        verdict = verdicts[team]
        play = HERE / "results" / team / "play"
        if inventory(play) != verdict["files"]:
            raise ValueError(f"Changed runtime files for {team}. Requalify before scoring.")
        check = subprocess.run(
            ["node", str(HERE / "judge/rules.cjs"), str(play)],
            capture_output=True, timeout=15, text=True,
        )
        engine = json.loads(check.stdout)
        accepted = (
            check.returncode == 0 and engine["ok"] and verdict["browser"]
            and verdict["review"] and verdict["custody"]
        )
        result[team].update(
            edition=verdict["edition"],
            first_submission=verdict["first_submission"],
            accepted=accepted,
            credits_per_acceptance=result[team]["estimated_standard_credits"] if accepted else None,
        )
    return result


if __name__ == "__main__":
    print(json.dumps(report(), indent=2))
