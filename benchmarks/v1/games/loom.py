"""Seven Picks, a pocket-sized weaving puzzle."""

import sys


PATTERN = (
    ".##.",
    "#.#.",
    "#..#",
    "####",
    "#..#",
    "#.#.",
    ".##.",
)
MOVES = {"n": 0, "m": 1, "f": 2}


def weave(moves):
    raised = [False] * 4
    cloth = []
    for pick, move in enumerate(moves):
        pair = MOVES[move]
        # Near and far follow the shuttle to the opposite edge each pick.
        if pick % 2:
            pair = 2 - pair
        raised[pair] = not raised[pair]
        raised[pair + 1] = not raised[pair + 1]
        cloth.append("".join("#" if strand else "." for strand in raised))
    return cloth


def show(cloth):
    print("           TARGET   YOUR CLOTH")
    print("           +----+   +----+")
    for pick, target in enumerate(PATTERN):
        arrow = ">" if pick % 2 == 0 else "<"
        row = cloth[pick] if pick < len(cloth) else "    "
        print(f"     {pick + 1} {arrow}   |{target}|   |{row}|")
    print("           +----+   +----+")


def main(args):
    print("SEVEN PICKS")
    if not args or args == ["--help"]:
        print("Four warp threads begin low (....). Each pick flips two neighbors.")
        print("Choose n (nearest pair), m (middle), or f (farthest pair).")
        print("The shuttle starts at the left and swaps edges after every pick.")
        print("Match every row of the silk pattern in seven picks.")
        print("Usage: python loom.py <moves>  (up to seven letters, n/m/f)")
        show([])
        return 0

    moves = args[0].lower()
    if len(args) != 1 or not 1 <= len(moves) <= len(PATTERN):
        print("Enter one string of one to seven picks.", file=sys.stderr)
        return 2
    if any(move not in MOVES for move in moves):
        print("Each pick must be n, m, or f.", file=sys.stderr)
        return 2

    cloth = weave(moves)
    show(cloth)
    if tuple(cloth) != PATTERN[:len(cloth)]:
        print("The silk puckers. A pick has broken the pattern.")
        return 1
    if len(cloth) == len(PATTERN):
        print("The silk slips free, a perfect little diamond. You win!")
        return 0

    side = "right" if len(cloth) % 2 else "left"
    print(f"The pattern holds. Shuttle waiting at the {side} edge.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
