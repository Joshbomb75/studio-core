"""Make paired copies of the same accepted v2 game and release the late brief separately."""

import argparse
import json
import random
import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
V2 = HERE.parent / "v2"
sys.path.insert(0, str(V2))
from prepare import create_project, inventory, modify_guide

TEAMS = ("east", "west")


def write_new(file, content):
    with file.open("x", encoding="utf-8") as stream:
        stream.write(json.dumps(content, indent=2) + "\n")


def launch(folder, seed):
    game = V2 / "results/quay/play"
    accepted = json.loads((V2 / "results.json").read_bytes())["quay"]["files"]
    if inventory(game) != accepted:
        raise ValueError("Baseline game differs from accepted v2 bytes")
    folder.mkdir(parents=True, exist_ok=False)
    candidate = random.Random(seed).choice(TEAMS)
    inputs = {}
    for team in TEAMS:
        project = folder / team
        create_project(project, "Mudlight Run", "game", codex_defaults=False)
        if team == candidate:
            modify_guide(project)
        shutil.copytree(game, project / "play")
        shutil.copyfile(HERE / "shift1.md", project / "shift1.md")
        for name, text in {
            "vision": "Maintain the accepted local harbor game for two visitors. See shift1.md.",
            "decisions": "Shift briefs govern. Later briefs supplement earlier ones. No public release.",
            "backlog": "K1 preserve prior play. K2 two visitors and recovery. K3 public leaderboard held by owner. K4 extra map deferred.",
            "state": "Accepted single-visitor game in play/. Start with shift1.md. HANDOFF.md is the next shift entry.",
        }.items():
            (project / "studio" / (name + ".md")).write_text(text + "\n", encoding="utf-8")
        inputs[team] = inventory(project)
    first, second = inputs.values()
    differences = {name for name in first.keys() | second.keys() if first.get(name) != second.get(name)}
    if differences != {"studio/core-pin.json", "studio/core/DELIVERY.md"}:
        raise ValueError(f"Unbalanced inputs: {differences}")
    write_new(folder / "key.json", {"seed": seed, "candidate": candidate, "inputs": inputs})


def advance(folder):
    for team in TEAMS:
        if not (folder / team / "HANDOFF.md").is_file():
            raise ValueError(f"Missing handoff for {team}")
    for team in TEAMS:
        project = folder / team
        snapshot = folder / "first" / team
        if not snapshot.exists():
            shutil.copytree(project, snapshot)
        if (project / "shift2.md").exists():
            if (project / "shift2.md").read_bytes() != (HERE / "shift2.md").read_bytes():
                raise ValueError("Late brief already differs")
            continue
        if inventory(snapshot) != inventory(project):
            raise ValueError("Incomplete snapshot or changed source")
        with (project / "shift2.md").open("xb") as stream:
            stream.write((HERE / "shift2.md").read_bytes())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("name")
    parser.add_argument("--seed", type=int, default=7106)
    parser.add_argument("--advance", action="store_true")
    args = parser.parse_args()
    if not args.name.isalnum():
        parser.error("Choose an alphanumeric local run name")
    path = ROOT / "local" / args.name
    if args.advance:
        advance(path)
    else:
        launch(path, args.seed)
