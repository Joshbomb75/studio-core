"""Offline generation, integrity, links, no-overwrite and adapter tests."""

from pathlib import Path
import hashlib
import json
import re
import tempfile
import tomllib
import unittest
from unittest.mock import patch

from new_project import create_project, EDITION, FRAMEWORK, CORE_FILES, PROJECT_FILES, source_bytes


class StarterTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="studio-core-starter-")
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name).resolve()

    def test_game_and_genuine_pin(self):
        p = create_project(self.root / "New Game", "New Game")
        manifest = json.loads((p / "studio/core-pin.json").read_text(encoding="utf-8"))
        self.assertEqual(manifest["framework_version"], EDITION)
        self.assertEqual(
            set(manifest["sha256"]), {f"studio/core/{name}" for name in CORE_FILES}
        )
        for relative, expected in manifest["sha256"].items():
            data = (p / relative).read_bytes()
            self.assertEqual(hashlib.sha256(data).hexdigest(), expected)
            self.assertEqual(data, (FRAMEWORK / Path(relative).name).read_bytes())
        actual = {f.relative_to(p).as_posix() for f in p.rglob("*") if f.is_file()}
        self.assertEqual(
            actual, set(PROJECT_FILES) | set(manifest["sha256"]) |
            {"studio/core-pin.json", ".codex/config.toml"}
        )
        self.assertIn("# New Game", (p / "README.md").read_text(encoding="utf-8"))

    def test_codex_adapter_is_only_worker_defaults(self):
        p = create_project(self.root / "game", "Game")
        values = tomllib.loads((p / ".codex/config.toml").read_text(encoding="utf-8"))
        self.assertEqual(values, {"agents": {
            "default_subagent_model": "gpt-6.2-sol",
            "default_subagent_reasoning_effort": "high",
        }})

    def test_general_software_and_opt_out(self):
        p = create_project(self.root / "tool", "A useful tool", "software", False)
        self.assertFalse((p / ".codex").exists())
        self.assertIn("Project kind: software.", (p / "README.md").read_text(encoding="utf-8"))
        self.assertTrue((p / "studio/core/EXECUTIVE.md").is_file())
        self.assertTrue((p / "studio/backlog.md").is_file())

    def test_existing_directory_and_file_unchanged(self):
        target = self.root / "existing"
        target.mkdir()
        original = target / "keep.txt"
        original.write_bytes(b"do not overwrite")
        with self.assertRaises(FileExistsError):
            create_project(target, "Conflicting project")
        self.assertEqual(original.read_bytes(), b"do not overwrite")
        self.assertEqual(list(target.iterdir()), [original])
        with self.assertRaises(FileExistsError):
            create_project(original, "Not a directory")
        self.assertEqual(original.read_bytes(), b"do not overwrite")

    def test_invalid_inputs_create_nothing(self):
        for name, kind in [("", "game"), ("x\ny", "game"), ("a", "unsupported")]:
            with self.subTest(name=name, kind=kind):
                target = self.root / "invalid"
                with self.assertRaises(ValueError):
                    create_project(target, name, kind)
                self.assertFalse(target.exists())
        with self.assertRaises(FileNotFoundError):
            create_project(self.root / "missing" / "new", "Missing parent")
        self.assertFalse((self.root / "missing").exists())

    def test_self_contained_docs(self):
        p = create_project(self.root / "fresh", "Fresh")
        for md in p.rglob("*.md"):
            text = md.read_text(encoding="utf-8")
            self.assertNotIn("C:/workspace/Horizon", text)
            self.assertNotIn("RivieraLab", text)
            self.assertNotIn("{{PROJECT_", text)
            for link in re.findall(r"\]\(([^)]+)\)", text):
                if link.startswith(("https://", "http://", "#")):
                    continue
                target = (md.parent / link.split("#", 1)[0]).resolve()
                self.assertTrue(target.is_relative_to(p), f"{md}: {link}")
                self.assertTrue(target.exists(), f"{md}: {link}")

    def test_current_cold_start_carries_leadership_and_shift_guidance(self):
        p = create_project(self.root / "cold-start", "Cold start", "software")
        executive = (p / "studio/core/EXECUTIVE.md").read_text(encoding="utf-8")
        creative = (p / "studio/core/CREATIVE.md").read_text(encoding="utf-8")
        delivery = (p / "studio/core/DELIVERY.md").read_text(encoding="utf-8")
        entry = (p / "AGENTS.md").read_text(encoding="utf-8")
        self.assertIn("Executive conviction", executive)
        self.assertIn("devoted to making beautiful things", executive)
        self.assertIn("devoted to making beautiful things", entry)
        self.assertIn("adversarial design teams a regular practice", creative)
        self.assertIn("checkpoint, not a stop condition", delivery)
        self.assertIn("checkpoint", entry)
        self.assertIn("studio/core/EXECUTIVE.md", entry)

    def test_changed_edition_is_rejected_before_output(self):
        target = self.root / "tampered"

        def tampered_source(root, relative):
            data = source_bytes(root, relative)
            return data + b"\nchanged" if root == FRAMEWORK and relative == "DELEGATION.md" else data

        with patch("new_project.source_bytes", side_effect=tampered_source):
            with self.assertRaisesRegex(ValueError, "integrity mismatch"):
                create_project(target, "Tampered edition")
        self.assertFalse(target.exists())


if __name__ == "__main__":
    unittest.main()
