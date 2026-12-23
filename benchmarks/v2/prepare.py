"""Create fresh trial workspaces under local/, with identical starting games."""

import argparse
import hashlib
import json
import random
import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
V1 = HERE.parent / "v1"
sys.path.insert(0, str(ROOT / "starter"))
from new_project import create_project


def inventory(folder):
    return {
        file.relative_to(folder).as_posix(): hashlib.sha256(file.read_bytes()).hexdigest()
        for file in sorted(folder.rglob("*")) if file.is_file()
    }


def seed_preview(file):
    """Reproduce the preview's deadline ordering and lost inventory on idle."""
    text = file.read_text(encoding="utf-8")
    lines = text.splitlines(keepends=True)
    win, deadline = [i for i, line in enumerate(lines) if "tile === 'H'" in line or "turn === limit" in line]
    lines[win], lines[deadline] = lines[deadline], lines[win]
    text = "".join(lines)
    anchor = "const next = { ...state, x, y, turn, level,"
    if text.count(anchor) != 1:
        raise ValueError("Unexpected game source")
    text = text.replace(anchor, anchor + " lamp: state.lamp && action !== '.',")
    file.write_bytes(text.encode())


def modify_guide(project):
    file = project / "studio/core/DELIVERY.md"
    text = file.read_text(encoding="utf-8")
    edits = [
        (V1 / "edits" / (name + ".txt")).read_text(encoding="utf-8").strip()
        for name in ("iris", "birch", "opal")
    ]
    anchor = "\n5. Produce a usable result"
    if text.count(anchor) != 1:
        raise ValueError("Delivery guide changed")
    text = text.replace(anchor, "\n   " + "\n   ".join(edits) + anchor)
    file.write_bytes(text.encode())
    pin = project / "studio/core-pin.json"
    manifest = json.loads(pin.read_bytes())
    manifest["framework_version"] = "0.1.3+experiment"
    manifest["sha256"]["studio/core/DELIVERY.md"] = hashlib.sha256(file.read_bytes()).hexdigest()
    pin.write_bytes((json.dumps(manifest, indent=2, sort_keys=True) + "\n").encode())


def prepare(folder, seed):
    folder.mkdir(parents=True, exist_ok=False)
    names = ["bay", "quay"]
    candidate = random.Random(seed).choice(names)
    inputs = {}
    for name in names:
        project = folder / name
        create_project(project, "Mudlight Run", "game", codex_defaults=False)
        shutil.copytree(HERE / "source", project, dirs_exist_ok=True)
        seed_preview(project / "play/game.js")
        (project / "reference").mkdir()
        shutil.copyfile(V1 / "games/tide.py", project / "reference/tide.py")
        if name == candidate:
            modify_guide(project)
        inputs[name] = inventory(project)
    differences = {file for file in inputs["bay"] if inputs["bay"][file] != inputs["quay"][file]}
    if differences != {"studio/core/DELIVERY.md", "studio/core-pin.json"}:
        raise ValueError(f"Unbalanced inputs: {differences}")
    key = {"seed": seed, "candidate": candidate, "inputs": inputs}
    (folder / "assignment.json").write_text(json.dumps(key, indent=2), encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("name")
    parser.add_argument("--seed", type=int, required=True)
    args = parser.parse_args()
    if not args.name.isalnum():
        parser.error("Choose a new alphanumeric directory name under local/")
    prepare(ROOT / "local" / args.name, args.seed)
