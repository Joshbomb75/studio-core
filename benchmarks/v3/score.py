"""Verify submitted runtime bytes and recompute outcomes from frozen observations."""

import csv
import json
import subprocess
import sys

from trial import HERE, V2, inventory

sys.path.insert(0, str(V2.parent / 'v1'))
from efficiency import credits, display, total


def group_score(groups):
    if not groups or any(type(row["ok"]) is not bool for row in groups):
        raise ValueError("Incomplete behavioral evidence")
    return [sum(row["ok"] for row in groups), len(groups)]


def score():
    with (HERE / "usage.csv").open(encoding="utf-8", newline="") as stream:
        rows = list(csv.DictReader(stream))
    usage = {row["run"]: row for row in rows}
    if len(rows) != len(usage):
        raise ValueError("Duplicate run")
    results = {}
    control = json.loads((HERE / "results/control/report.json").read_bytes())
    if inventory(HERE / "results/control/play") != control["files"]:
        raise ValueError("Changed correction")
    groups = {}
    for suite, size in (("legacy", 11), ("stress", 14), ("chains", 5), ("upgrade", 6)):
        groups[suite] = [row["name"] for row in control[suite]]
        if len(set(groups[suite])) != size or len(groups[suite]) != size:
            raise ValueError(f"Incomplete correction suite {suite}")
    for team in ("east", "west"):
        data = json.loads((HERE / "results" / team / "report.json").read_bytes())
        result = {"edition": data["edition"]}
        for stage in ("first", "final"):
            folder = HERE / "results" / team / stage / "play"
            if inventory(folder) != data[stage]["files"]:
                raise ValueError(f"Changed runtime for {team}/{stage}")
            rules = subprocess.run(["node", str(V2 / "judge/rules.cjs"), str(folder)],
                                   capture_output=True, text=True, timeout=15, check=True)
            if not json.loads(rules.stdout)["ok"]:
                raise ValueError("Rule regression")
            result[stage] = group_score(data[stage]["legacy"])
        result["before_new_brief"] = group_score(data["first"]["stress"])
        result["stress"] = group_score(data["final"]["stress"])
        result["additional_diagnostics"] = group_score(data["final"]["chains"])
        result["upgrade_diagnostic"] = group_score(data["final"]["upgrade"])
        for stage in ("first", "final"):
            for suite, names in groups.items():
                if stage == "first" and suite in ("chains", "upgrade"):
                    continue
                if [row["name"] for row in data[stage][suite]] != names:
                    raise ValueError(f"Mismatched {suite} groups for {team}/{stage}")
        result["primary_pass"] = data["handoff"] and all(
            result[key][0] == result[key][1] for key in ("final", "stress"))
        # Additional observations can block acceptance without changing the frozen score.
        result["accepted"] = result["primary_pass"] and all(
            row["ok"] for suite in ("chains", "upgrade") for row in data["final"][suite])
        people = [usage[team + phase] for phase in ("1", "2")]
        cost = total([credits(row) for row in people])
        result["team_credits"] = display(cost)
        result["team_seconds"] = sum(int(row["duration_ms"]) for row in people) / 1000
        result["credits_per_acceptance"] = display(cost) if result["accepted"] else None
        results[team] = result
    results["correction_only"] = {suite: group_score(control[suite]) for suite in groups}
    results["judge_author_credits"] = display(total(
        [credits(usage[name]) for name in ("legacy_judge", "transfer_judge")]))
    results["partial_coordinator_credits"] = display(credits(usage["coordinator"]))
    return results


if __name__ == "__main__":
    print(json.dumps(score(), indent=2))
