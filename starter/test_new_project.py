"""Offline generation, integrity, links, no-overwrite and adapter tests."""

from pathlib import Path
import hashlib
import json
import re
import shutil
import subprocess
import sys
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

    def test_all_shipped_editions_are_intact(self):
        for manifest in FRAMEWORK.parent.glob("*/manifest.json"):
            with self.subTest(edition=manifest.parent.name):
                info = json.loads(manifest.read_bytes())
                self.assertEqual(info["framework_version"], manifest.parent.name)
                self.assertEqual(set(info["sha256"]), set(CORE_FILES))
                for name, digest in info["sha256"].items():
                    self.assertEqual(hashlib.sha256(source_bytes(manifest.parent, name)).hexdigest(), digest)

    def test_portable_entry_points_and_no_studio_deployment_instructions(self):
        for kind in ("game", "software"):
            with self.subTest(kind=kind):
                project = create_project(self.root / kind, "Example", kind, False)
                readme = (project / "README.md").read_text(encoding="utf-8")
                self.assertIn(f"Studio-Core {EDITION}", readme)
                studio = project / "studio"
                records = {"vision.md", "decisions.md", "backlog.md", "state.md"}
                self.assertEqual({f.name for f in studio.glob("*.md")}, records)
                entry = (project / "AGENTS.md").read_text(encoding="utf-8")
                for name in records:
                    self.assertIn(f"](studio/{name})", entry)
                for md in project.rglob("*.md"):
                    text = md.read_text(encoding="utf-8")
                    for marker in ("Apex Riviera", "Project Horizon", "Studio-Core-Scratch",
                                   "benchmarks/", "{{FRAMEWORK_VERSION}}"):
                        self.assertNotIn(marker, text, str(md))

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

    def test_relocated_factory_and_populated_software_project(self):
        factory = self.root / "Recovered Factory"
        factory.mkdir()
        shutil.copytree(Path(__file__).resolve().parent, factory / "starter",
                        ignore=shutil.ignore_patterns("__pycache__"))
        shutil.copytree(FRAMEWORK.parent, factory / "framework")
        project = self.root / "Session Total"
        subprocess.run(
            [sys.executable, "-B", str(factory / "starter/new_project.py"),
             str(project), "--name", "Session Total", "--kind", "software"],
            cwd=self.root, check=True, capture_output=True, text=True,
        )

        # A deliberately small local deliverable and representative project state.
        # These records are test fixtures, not a claim of executive acceptance.
        (project / "total_minutes.py").write_text(
            'import argparse\n'
            'parser = argparse.ArgumentParser()\n'
            'parser.add_argument("minutes", type=int, nargs="+")\n'
            'args = parser.parse_args()\n'
            'if any(value < 0 for value in args.minutes):\n'
            '    parser.error("minutes must be nonnegative")\n'
            'print(sum(args.minutes))\n', encoding="utf-8",
        )
        (project / "studio/vision.md").write_text(
            "# Vision\n\nA local tool that totals session minutes without a spreadsheet.\n",
            encoding="utf-8",
        )
        (project / "studio/backlog.md").write_text(
            "# Work queue\n\n"
            "- P-001 accepted: sum session minutes.\n"
            "- P-002 open defect: support a decimal duration.\n"
            "- P-003 deferred idea: save a weekly total.\n",
            encoding="utf-8",
        )
        (project / "studio/decisions.md").write_text(
            "# Decision\n\nD-001: integer minutes first; no external services.\n",
            encoding="utf-8",
        )
        artifact_digest = hashlib.sha256((project / "total_minutes.py").read_bytes()).hexdigest()
        (project / "studio/state.md").write_text(
            "# Handoff\n\n"
            f"Accepted [local artifact](../total_minutes.py), SHA-256 {artifact_digest}.\n"
            "Next: P-002 from the [work queue](backlog.md).\n",
            encoding="utf-8",
        )
        original_bytes = {
            path.relative_to(project): path.read_bytes()
            for path in project.rglob("*") if path.is_file()
        }

        # Retire the launch path and move the populated project to a new parent.
        # Both paths are disposable and contained in this test's temporary root.
        self.assertTrue(factory.resolve().is_relative_to(self.root))
        retired_factory = self.root / "Different Factory Location"
        self.assertTrue(retired_factory.resolve().is_relative_to(self.root))
        factory.rename(retired_factory)
        destination_parent = self.root / "Second Workspace"
        destination_parent.mkdir()
        relocated = destination_parent / "Recovered Session Total"
        self.assertTrue(project.resolve().is_relative_to(self.root))
        self.assertTrue(relocated.resolve().is_relative_to(self.root))
        project.rename(relocated)
        self.assertFalse(factory.exists())
        self.assertFalse(project.exists())

        # A fresh process uses only the relocated project and receives the expected
        # result, including a deliberate rejected input.
        command = [sys.executable, "-B", "total_minutes.py"]
        result = subprocess.run(command + ["15", "25", "0"], cwd=relocated,
                                check=True, capture_output=True, text=True)
        self.assertEqual(result.stdout.strip(), "40")
        refused = subprocess.run(command + ["15", "-5"], cwd=relocated,
                                 capture_output=True, text=True)
        self.assertEqual(refused.returncode, 2)
        self.assertIn("minutes must be nonnegative", refused.stderr)

        moved_generator = [sys.executable, "-B", str(retired_factory / "starter/new_project.py")]
        conflict = subprocess.run(
            moved_generator + [str(relocated), "--name", "Conflict", "--kind", "software"],
            cwd=self.root, capture_output=True, text=True,
        )
        self.assertEqual(conflict.returncode, 1)
        self.assertIn("Destination already exists", conflict.stderr)

        self.assertEqual(original_bytes, {
            path.relative_to(relocated): path.read_bytes()
            for path in relocated.rglob("*") if path.is_file()
        })
        pin = json.loads((relocated / "studio/core-pin.json").read_text(encoding="utf-8"))
        self.assertEqual(pin["framework_version"], EDITION)
        self.assertEqual(set(pin["sha256"]), {f"studio/core/{name}" for name in CORE_FILES})
        for relative, expected in pin["sha256"].items():
            self.assertEqual(hashlib.sha256((relocated / relative).read_bytes()).hexdigest(),
                             expected)
        for md in relocated.rglob("*.md"):
            for link in re.findall(r"\]\(([^)]+)\)", md.read_text(encoding="utf-8")):
                if link.startswith(("https://", "http://", "#")):
                    continue
                target = (md.parent / link.split("#", 1)[0]).resolve()
                self.assertTrue(target.is_relative_to(relocated) and target.exists(),
                                f"{md}: {link}")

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
