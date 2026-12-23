"""Mudlight Run, a small tidal navigation puzzle."""

import argparse


CHART = (
    "#########",
    "#S..~..L#",
    "###.###.#",
    "###.!!..#",
    "#######.#",
    "#######H#",
    "#########",
)
TIDES = {"spring": (0, 1, 3, 1), "neap": (1, 1, 2, 1)}
MOVES = {"N": (0, -1), "E": (1, 0), "S": (0, 1), "W": (-1, 0), ".": (0, 0)}
LIMIT = 14


def main():
    parser = argparse.ArgumentParser(
        description="Mudlight Run: fetch a replacement fog lamp (L) and carry it to harbour (H).",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="\n".join(CHART) + "\n\n" + "\n".join((
            "S launch, . deep water, # land, ~ shoal, ! tidal narrows",
            "Use N, E, S, W to steer and . to wait in place.",
            "The water level cycles every four turns, starting at turn 0:",
            "  Spring: 0 1 3 1       Neap: 1 1 2 1",
            "Every action advances the tide before checking your destination.",
            "Shoals require level 3. Narrows dry at 0 and race at 3.",
            f"Reach H with the lamp within {LIMIT} turns, before the fog closes in.",
        )),
    )
    parser.add_argument("moves", nargs="?", help="a string of steering and wait commands")
    parser.add_argument("--mode", choices=TIDES, default="spring", help="tide cycle (default: spring)")
    args = parser.parse_args()
    if args.moves is None:
        parser.print_help()
        return 0

    moves = args.moves.upper()
    if not moves or any(move not in MOVES for move in moves):
        parser.error("moves must use only N, E, S, W and .")

    tide = TIDES[args.mode]
    x, y = 1, 1
    lamp = False
    for turn, move in enumerate(moves, start=1):
        dx, dy = MOVES[move]
        x, y = x + dx, y + dy
        tile = CHART[y][x]
        level = tide[turn % len(tide)]

        if tile == "#":
            print(f"LOST on turn {turn}: your boat struck land.")
            return 1
        if tile == "~" and level != 3:
            print(f"LOST on turn {turn}: grounded on the shoal at water level {level}.")
            return 1
        if tile == "!" and level not in (1, 2):
            hazard = "ran aground" if level == 0 else "was swept into the rocks"
            print(f"LOST on turn {turn}: your boat {hazard} in the narrows.")
            return 1
        if tile == "L" and not lamp:
            lamp = True
            print(f"Turn {turn}: the replacement fog lamp is aboard.")
        if tile == "H" and lamp:
            print(f"WON in {turn} turns: harbour lights shine through the fog.")
            return 0
        if turn == LIMIT:
            print("LOST: the harbour vanished into fog before you delivered the lamp.")
            return 1

    print(f"INCOMPLETE: {LIMIT - len(moves)} turns left, lamp {'aboard' if lamp else 'ashore'}.")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
