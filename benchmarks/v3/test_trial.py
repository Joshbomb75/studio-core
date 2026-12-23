"""Offline checks for isolation, late release and frozen evidence."""

import json
import tempfile
import unittest
from pathlib import Path

from trial import HERE, TEAMS, advance, inventory, launch


class TrialTests(unittest.TestCase):
    def test_handoff_separates_early_and_late_assignments(self):
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp) / "run"
            launch(folder, 7106)
            with self.assertRaises(FileExistsError):
                launch(folder, 7106)
            (folder / "east/HANDOFF.md").write_text("Ready")
            with self.assertRaises(ValueError):
                advance(folder)
            for name in TEAMS:
                self.assertFalse((folder / name / "shift2.md").exists())
            (folder / "west/HANDOFF.md").write_text("Ready")
            before = {team: inventory(folder / team) for team in TEAMS}
            advance(folder)
            (folder / "east/play/ui.js").write_text("new work")
            advance(folder)
            for team in TEAMS:
                self.assertEqual(before[team], inventory(folder / "first" / team))
                self.assertEqual((folder / team / "shift2.md").read_bytes(), (HERE / "shift2.md").read_bytes())

    def test_submission_integrity(self):
        for team in TEAMS:
            folder = HERE / "results" / team
            record = json.loads((folder / "report.json").read_bytes())
            for stage in ("first", "final"):
                self.assertEqual(inventory(folder / stage / "play"), record[stage]["files"])
                for suite in ("legacy", "stress"):
                    cases = record[stage][suite]
                    self.assertEqual(len(cases), len({case["name"] for case in cases}))
                    for case in cases:
                        if not case["ok"]:
                            self.assertTrue(case["error"])

    def test_interrupted_upgrade_evidence(self):
        for name in (*TEAMS, "control"):
            folder = HERE / "results" / name
            record = json.loads((folder / "report.json").read_bytes())
            if name == "control":
                self.assertEqual(inventory(folder / "play"), record["files"])
            else:
                record = record["final"]
            self.assertEqual(len(record["upgrade"]), 6)
            for case in record["upgrade"]:
                expected = name == "control" or case["name"].endswith("/ no fault")
                evidence = case["evidence"]
                self.assertEqual(case["ok"], expected)
                self.assertEqual(evidence["turnAfterReload"], 9 if expected else 0)
                self.assertEqual(evidence["lampAfterReload"], expected)
                slots = json.loads(evidence["after"])["slots"]
                self.assertEqual(slots["a"]["route"], "EE...EEEE" if expected else "")
                self.assertEqual(slots["b"]["route"], "E")
                if not expected:
                    self.assertEqual(evidence["warning"], "")


if __name__ == "__main__":
    unittest.main()
