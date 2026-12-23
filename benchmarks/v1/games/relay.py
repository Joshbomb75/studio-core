"""Whisper Relay, a path puzzle for a fading acoustic signal."""

import argparse
import json
from pathlib import Path


DIRECTIONS = {"n": (-1, 0), "e": (0, 1), "s": (1, 0), "w": (0, -1)}


def locate(layout, tile):
    return next(
        (row, line.index(tile)) for row, line in enumerate(layout) if tile in line
    )


def show_level(level, costs):
    print("\n".join(level["layout"]))
    print(f"Resonance: {level['resonance']} | Call: {' '.join(level['call'])}")
    print(f"Entry cost: {costs['default']} ordinary, {costs['~']} felt")
    print("S emitter, T receiver, # sealed passage, ~ sound-absorbing felt")
    print("Carry the call through every cue in order, then stop at T.")


def relay(moves, level, costs):
    layout = level["layout"]
    row, col = locate(layout, "S")
    remaining = level["resonance"]
    call = level["call"]
    heard = 0

    for step, move in enumerate(moves, 1):
        if move not in DIRECTIONS:
            return f"Step {step}: unknown direction '{move}'."
        dr, dc = DIRECTIONS[move]
        row, col = row + dr, col + dc
        if not (0 <= row < len(layout) and 0 <= col < len(layout[row])):
            return f"Step {step}: the signal escaped into silence."
        tile = layout[row][col]
        if tile == "#":
            return f"Step {step}: a sealed passage reflected the signal."

        remaining -= costs.get(tile, costs["default"])
        if remaining < 0:
            return f"Step {step}: resonance exhausted."
        if tile in call:
            if heard == len(call) or tile != call[heard]:
                return f"Step {step}: cue {tile} introduced a false echo."
            heard += 1
        if tile == "T":
            if heard != len(call):
                return "The receiver heard an incomplete call."
            if step != len(moves):
                return "The call passed the receiver and was lost."
            print(f"Signal restored! Resonance left: {remaining}.")
            return None

    return "The signal never reached the receiver."


def main():
    content = json.loads(Path(__file__).with_suffix(".json").read_text())
    levels = content["levels"]
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("moves", nargs="?", help="a string of n, e, s, w moves")
    parser.add_argument("--level", choices=levels, default="vault")
    args = parser.parse_args()
    level = levels[args.level]
    costs = content["entry_costs"]
    if args.moves is None:
        parser.print_help()
        print()
        show_level(level, costs)
        return 0

    failure = relay(args.moves.lower(), level, costs)
    if failure is not None:
        print(f"Signal lost. {failure}")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
