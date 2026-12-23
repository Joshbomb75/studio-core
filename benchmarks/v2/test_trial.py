"""Confirm matched inputs, oracles and replayable counterexamples offline."""

import json
import subprocess
import tempfile
import unittest
from pathlib import Path

from prepare import HERE, inventory, prepare


def judge(folder, expected_status):
    result = subprocess.run(
        ["node", str(HERE / "judge/rules.cjs"), str(folder)],
        capture_output=True, timeout=15, text=True,
    )
    if result.returncode != expected_status:
        raise AssertionError(result.stdout + result.stderr)
    return json.loads(result.stdout)


class TechnicalTrial(unittest.TestCase):
    def test_calibration(self):
        passing = judge(HERE / "source/play", 0)
        self.assertTrue(passing["ok"])
        self.assertEqual(sum(m["transitions"] for m in passing["modes"].values()), 1120)
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp) / "test"
            prepare(root, 21857)
            match = json.loads((root / "assignment.json").read_bytes())
            for name, files in match["inputs"].items():
                self.assertEqual(inventory(root / name), files)
                pin = json.loads((root / name / "studio/core-pin.json").read_bytes())
                self.assertTrue(all(files[p] == h for p, h in pin["sha256"].items()))
            with self.assertRaises(FileExistsError):
                prepare(root, 21857)
            play = root / "bay/play"
            self.assertEqual(inventory(play), inventory(root / "quay/play"))
            self.assertIn("lamp", judge(play, 1)["error"])
            file = play / "game.js"
            file.write_bytes(file.read_bytes().replace(b" && action !== '.'", b""))
            deadline = judge(play, 1)
            self.assertIn("status", deadline["error"])
            self.assertEqual(len(deadline["counterexample"]["route"]), 14)


if __name__ == "__main__":
    unittest.main()
