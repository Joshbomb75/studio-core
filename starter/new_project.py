"""Create a self-contained Studio-Core project without mutating existing files."""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
import sys


HERE = Path(__file__).resolve().parent
EDITION = "0.1.5"
FRAMEWORK = HERE.parent / "framework" / EDITION
TEMPLATE = HERE / "project"
CORE_FILES = (
    "EXECUTIVE.md",
    "CREATIVE.md",
    "DELIVERY.md",
    "DELEGATION.md",
    "LEARNING.md",
)
PROJECT_FILES = (
    "AGENTS.md",
    "README.md",
    ".gitignore",
    "studio/vision.md",
    "studio/backlog.md",
    "studio/state.md",
    "studio/decisions.md",
)


def source_bytes(root: Path, relative: str) -> bytes:
    path = root / relative
    if not path.is_file() or path.is_symlink() or not path.resolve().is_relative_to(root.resolve()):
        raise ValueError(f"Unexpected template source: {relative}")
    return path.read_bytes()


def project_payload(name: str, kind: str, codex_defaults: bool) -> dict[str, bytes]:
    if not name.strip() or len(name) > 100 or any(ord(c) < 32 for c in name):
        raise ValueError("Project name must be one nonempty line of at most 100 characters.")
    if kind not in {"game", "software"}:
        raise ValueError("Project kind must be game or software.")
    files = {relative: source_bytes(TEMPLATE, relative) for relative in PROJECT_FILES}
    readme = files["README.md"].decode("utf-8").replace("{{FRAMEWORK_VERSION}}", EDITION)
    files["README.md"] = readme.replace("{{PROJECT_KIND}}", kind).replace(
        "{{PROJECT_NAME}}", name.strip()
    ).encode("utf-8")
    edition_manifest = json.loads(source_bytes(FRAMEWORK, "manifest.json"))
    if not isinstance(edition_manifest, dict) or edition_manifest.get("framework_version") != EDITION:
        raise ValueError("Framework edition manifest does not match the starter.")
    expected_hashes = edition_manifest.get("sha256")
    if not isinstance(expected_hashes, dict) or set(expected_hashes) != set(CORE_FILES):
        raise ValueError("Framework edition manifest has an unexpected file inventory.")
    hashes: dict[str, str] = {}
    for relative in CORE_FILES:
        destination = f"studio/core/{relative}"
        payload = source_bytes(FRAMEWORK, relative)
        digest = hashlib.sha256(payload).hexdigest()
        if digest != expected_hashes[relative]:
            raise ValueError(f"Framework edition integrity mismatch: {relative}")
        files[destination] = payload
        hashes[destination] = digest
    manifest = {"framework_version": EDITION, "sha256": hashes}
    files["studio/core-pin.json"] = (
        json.dumps(manifest, indent=2, sort_keys=True) + "\n"
    ).encode("utf-8")
    if codex_defaults:
        files[".codex/config.toml"] = source_bytes(HERE, "codex-defaults.toml")
    return files


def create_project(
    target: Path, name: str, kind: str = "game", codex_defaults: bool = True
) -> Path:
    # Require a new immediate child of an existing parent, not an existing
    # directory, file, or symlink. Never remove, replace or move anything.
    target = Path(target).expanduser()
    if target.exists() or target.is_symlink():
        raise FileExistsError(f"Destination already exists: {target}")
    parent = target.parent.resolve(strict=True)
    target = parent / target.name
    if target.is_relative_to(TEMPLATE.resolve()) or target.is_relative_to(FRAMEWORK.resolve()):
        raise ValueError("Do not generate a project inside the source template or framework.")
    if not parent.is_dir():
        raise NotADirectoryError(str(parent))
    if target.exists() or target.is_symlink():
        raise FileExistsError(f"Destination already exists: {target}")

    # Read and validate all intended sources before creating any output.
    files = project_payload(name, kind, codex_defaults)
    target.mkdir(exist_ok=False)
    for relative, payload in files.items():
        output = target / relative
        output.parent.mkdir(parents=True, exist_ok=True)
        # Exclusive creation, even if something else writes concurrently.
        with output.open("xb") as stream:
            stream.write(payload)
    return target


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path, help="New folder (must not exist)")
    parser.add_argument("--name", required=True, help="Project display name")
    parser.add_argument("--kind", choices=("game", "software"), default="game")
    parser.add_argument("--no-codex-defaults", action="store_true")
    args = parser.parse_args()
    try:
        result = create_project(
            args.destination, args.name, args.kind, not args.no_codex_defaults
        )
    except (OSError, ValueError) as exc:
        print(f"Not completed: {exc}. No existing files were overwritten.", file=sys.stderr)
        return 1
    print(f"Created {result} with Studio-Core {EDITION}.")
    print("Open a new executive chat here; provide the owner vision and authorized scope.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
