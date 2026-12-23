"""Check the optional component without launching a browser or creating output."""
from pathlib import Path
import hashlib
import importlib.util
import json
import sys
import tempfile
import unittest
from unittest.mock import patch
from types import SimpleNamespace

SOURCE = Path(__file__).resolve().parent / "0.1.0"
PIN = "0ccd45eef76d6beac3bcb86a1ee54964f785c0fa84b03362d766fafc1dd8b8d6"


def validate():
    raw = (SOURCE / "manifest.json").read_bytes()
    if hashlib.sha256(raw).hexdigest() != PIN:
        raise ValueError("Unexpected manifest")
    meta = json.loads(raw)
    if meta["version"] != SOURCE.name or set(meta["sha256"]) != {"Preview.cs", "check.py", "README.md"}:
        raise ValueError("Unexpected files or version")
    for name, want in meta["sha256"].items():
        p = SOURCE / name
        if p.is_symlink() or hashlib.sha256(p.read_bytes()).hexdigest() != want:
            raise ValueError(name)


validate()
spec = importlib.util.spec_from_file_location("preview", SOURCE / "check.py")
tool = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tool)


class PreviewTests(unittest.TestCase):
    def test_actions(self):
        got = tool.parse(["click:#go", "key:Enter", "tap:0,3", "wait:500", "reload", "shot:result"], 800, 480)
        self.assertEqual(got[1], ["key", ["Enter", 13]])
        self.assertEqual(got[2], ["tap", [0, 3]])
        self.assertEqual(got[-1], ["shot", "result"])

    def test_invalid_steps(self):
        for steps in (["shot:NUL"], ["shot:../x"], ["shot:a","shot:A"], ["wait:30001","shot:x"],
                      ["tap:800,0","shot:x"], ["tap:0,480","shot:x"], ["key:F5","shot:x"],
                      ["reload"], ["shot:n"+str(i) for i in range(13)]):
            with self.subTest(steps=steps), self.assertRaises(ValueError):
                tool.parse(steps, 800, 480)

    def test_local_target(self):
        with tempfile.TemporaryDirectory() as folder:
            d = Path(folder).resolve()
            (d / "page.html").write_text("<p>Example</p>", encoding="utf8")
            self.assertEqual(tool.target(d, "page.html"), d / "page.html")
            for value in ("../page.html", str(d / "page.html"), "page.txt", "page.html:other"):
                with self.assertRaises(ValueError):
                    tool.target(d, value)

    @unittest.skipUnless(sys.platform == "win32", "Windows launcher")
    def test_override_refuses_before_allocation(self):
        args = SimpleNamespace(page="index.html", actions=["shot:one"], width=800, height=480)
        with tempfile.TemporaryDirectory() as folder:
            d = Path(folder).resolve()
            (d / "index.html").write_text("<p>Example</p>", encoding="utf8")
            (d / "dotnet.exe").touch()
            with patch.object(tool.Path, "cwd", return_value=d), patch.object(tool, "DOTNET", d), \
                    patch.dict(tool.os.environ, {"WEBVIEW2_TEST": "present"}), \
                    patch.object(tool, "compile_host", side_effect=AssertionError("Unexpected compile")):
                with self.assertRaisesRegex(ValueError, "overrides detected"):
                    tool.run(args)
            self.assertFalse((d / "evidence").exists())


if __name__ == "__main__":
    unittest.main()
