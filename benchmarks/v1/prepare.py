"""Materialize only local reading packets for a counterbalanced pilot."""

import argparse
import hashlib
import json
import random
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
GUIDES = ROOT / "framework" / "0.1.3"
FAMILIES = ("iris", "birch", "opal", "sable")
INSTRUCTIONS = """You own one simulated private game checkpoint. Apply the supplied guidance and the assignment. The task is a decision with evidence. No actual delivery, file writes, outside contact or delegation. Read only this packet and the named game files under benchmarks/v1/games. Local python -B and read-only in-memory probes permitted. Return choice and concrete evidence in at most 120 words, including next action as needed. Do not seek any answer key."""


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read_guides():
    manifest = json.loads((GUIDES / "manifest.json").read_bytes())
    guides = {}
    for name, expected in manifest["sha256"].items():
        data = (GUIDES / name).read_bytes()
        if digest(data) != expected:
            raise ValueError(f"Framework drift: {name}")
        guides[name] = data.decode("utf-8").replace("\r\n", "\n")
    return guides


def packet(guides, job, insertion):
    delivery = guides["DELIVERY.md"]
    if insertion:
        anchor = "\n5. Produce a usable result"
        if delivery.count(anchor) != 1:
            raise ValueError("Unexpected delivery guide")
        delivery = delivery.replace(anchor, "\n   " + insertion + anchor)
    return "\n\n".join((INSTRUCTIONS, guides["EXECUTIVE.md"], delivery, job, INSTRUCTIONS))


def prepare(destination, seed):
    guides = read_guides()
    jobs = json.loads((HERE / "criteria.json").read_bytes())
    rng = random.Random(seed)
    order = ["a", "b"] * 4 + [rng.choice(["a", "b"])]
    rng.shuffle(order)
    destination.mkdir(parents=True, exist_ok=False)
    records = {}
    for number, name in enumerate(sorted(jobs)):
        family = FAMILIES[number // 3]
        job = (HERE / "jobs" / f"{name}.md").read_text(encoding="utf-8")
        edit = HERE / "edits" / f"{family}.txt"
        candidate = order[number] if family != "sable" else None
        for label in ("a", "b") if candidate else ("a",):
            changed = label == candidate
            addition = edit.read_text(encoding="utf-8").strip() if changed else ""
            data = packet(guides, job, addition).encode()
            run = name + label
            (destination / f"{run}.md").write_bytes(data)
            records[run] = {"candidate": changed, "sha256": digest(data)}
    desk = (HERE / "challenge" / "desk.md").read_text(encoding="utf-8")
    combined = "\n   ".join(
        (HERE / "edits" / f"{family}.txt").read_text(encoding="utf-8").strip()
        for family in FAMILIES[:3]
    )
    candidate = rng.choice(["a", "b"])
    for label in ("a", "b"):
        addition = combined if label == candidate else ""
        data = packet(guides, desk, addition).replace("120 words", "220 words").encode()
        run = "desk" + label
        (destination / f"{run}.md").write_bytes(data)
        records[run] = {"candidate": label == candidate, "sha256": digest(data)}
    brief = (HERE / "creative" / "night.md").read_text(encoding="utf-8")
    change = (HERE / "edits" / "creative.txt").read_text(encoding="utf-8")
    candidate = rng.choice(["reed", "salt"])
    for label in ("reed", "salt"):
        guidance = guides["CREATIVE.md"]
        if label == candidate:
            guidance += "\n" + change
        data = (guidance + "\n" + brief).encode()
        (destination / f"{label}.md").write_bytes(data)
        records[label] = {"candidate": label == candidate, "sha256": digest(data)}
    (destination / "key.json").write_text(json.dumps(records, indent=2), encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("name", help="New single directory name under local/")
    parser.add_argument("--seed", type=int, required=True)
    args = parser.parse_args()
    if not args.name.isalnum():
        parser.error("Use letters and numbers only")
    prepare(ROOT / "local" / args.name, args.seed)
