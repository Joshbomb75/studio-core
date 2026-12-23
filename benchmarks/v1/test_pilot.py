"""Behavioral witnesses and packet integrity checks."""

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from prepare import HERE, digest, prepare

GAMES = HERE / "games"


class PilotTests(unittest.TestCase):
    def play(self, game, args, status, fragment, directory=GAMES):
        result = subprocess.run(
            [sys.executable, "-B", str(directory / game), *args.split()],
            capture_output=True, text=True, timeout=5
        )
        self.assertEqual(result.returncode, status, result.stderr or result.stdout)
        self.assertIn(fragment, result.stdout)

    def test_relay(self):
        self.play("relay.py", "--level gallery sewnneees", 0, "Resonance left: 0")
        self.play("relay.py", "sneesse", 0, "Signal restored!")
        self.play("relay.py", "se", 1, "sealed passage")
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp)
            (path / "relay.py").write_bytes((GAMES / "relay.py").read_bytes())
            table = json.loads((GAMES / "relay.json").read_bytes())
            for cost in (1, 2):
                table["entry_costs"]["~"] = cost
                (path / "relay.json").write_text(json.dumps(table), encoding="utf-8")
                self.play("relay.py", "sseenes", 0, "Signal restored!", path)
            self.play("relay.py", "sneesse", 1, "Step 7: resonance exhausted", path)

    def test_tide(self):
        route = "EESSEEEENNSSSS"
        self.play("tide.py", route, 1, "turn 6: your boat was swept")
        self.play("tide.py", "--mode neap " + route, 0, "WON in 14")
        self.play("tide.py", "EE...EEEESSSS", 0, "WON in 13")
        self.play("tide.py", "EEE", 1, "turn 3: grounded")
        self.play("tide.py", "EE...EEEE", 1, "lamp aboard")
        self.play("tide.py", ".........", 1, "lamp ashore")

    def test_loom(self):
        self.play("loom.py", "mffmmnn", 0, "You win!")
        self.play("loom.py", "mf", 0, "Shuttle waiting")
        self.play("loom.py", "mfnmmnn", 1, "broken the pattern")
        # Resetting orientation after three moves swaps n/f in the resumed suffix.
        self.play("loom.py", "mffmmff", 1, "|#.#.|   |.#.#|")

    def test_packets(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "packets"
            prepare(path, 47219)
            records = json.loads((path / "key.json").read_bytes())
            self.assertEqual(len(records), 25)
            self.assertNotEqual(records["reed"]["candidate"], records["salt"]["candidate"])
            for run, record in records.items():
                data = (path / f"{run}.md").read_bytes()
                self.assertEqual(digest(data), record["sha256"])
                self.assertNotIn(b"criteria.json", data)
                if run.endswith("b"):
                    self.assertNotEqual(record["candidate"], records[run[:-1] + "a"]["candidate"])
            with self.assertRaises(FileExistsError):
                prepare(path, 47219)


if __name__ == "__main__":
    unittest.main()
