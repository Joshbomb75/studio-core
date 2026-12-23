# Start a new project

This starter is deliberately small. It creates a fresh folder with the studio's pinned operating foundation, a single local backlog, creative vision, recovery handoff, decision record, and Codex project defaults. It does not generate game code before you have a vision; does not create, push to or change a remote repository; does not authorize work or alter existing projects.

## Generate

From Studio-Core, with Python 3.11 or newer:

```powershell
python starter/new_project.py "C:\path\to\NewGame" --name "New Game" --kind game
```

Choose a **nonexistent** destination whose parent exists and which you are authorized to write. For a non-game project, choose `--kind software`. If a different harness is planned or the existing model policy must be kept, add `--no-codex-defaults`. No package dependencies or external service.

The generator will refuse an existing destination; it leaves the old contents untouched. It validates the source framework against its edition manifest before writing. It creates local files only. If a generation is interrupted, preserve the partial folder for inspection and choose a new empty destination instead of rerunning over it.

Open a new executive chat in the generated folder and provide Josh's project vision and authorized scope. The project's `AGENTS.md` points to the work already there. Let the new executive explore compelling concepts and alternatives before major engineering implementation, then manage an appropriate local repository and delivery process. If Git is desired, initialize the new repository locally there at the appropriate checkpoint; creation of a remote, public access or external publication remains separately authorized. The generator does not run Git.

## What gets created

- `AGENTS.md`: compact cold-start and executive instructions.
- `README.md`: project entry point.
- `studio/vision.md`: product discovery and the resulting creative reference.
- `studio/backlog.md`: durable authoritative queue.
- `studio/state.md`: source, candidate, recovery, commitments, acceptance and next action.
- `studio/decisions.md`: material decisions and authority, not a journal of every action.
- `studio/core/`: pinned framework edition and a machine-readable SHA-256 pin manifest at `studio/core-pin.json`.
- `.codex/config.toml` (unless opted out): project worker fallback, Sol High, with no changes to the executive's own model or permissions.
- `.gitignore`: keep obvious local/private artifacts, caches and credentials out of ordinary source control; review actual files before sharing.

Use a project's existing sources of truth rather than duplicating them if the structure evolves. There is intentionally no extra required status service or shared-runtime dependency.

## Carry a change across sessions

Edition 0.1.5 uses the same four project records. Read them at startup and revisit anything that changes. Use a shallow map to locate relevant source and checks. Follow the affected promise from vision through decisions and related tasks into an integrated check, including older evidence where needed. Keep the active handoff short and preserve the history it points to. Use existing project systems when they already hold this information.

The five guide hashes protect the copied framework. Project records are editable. When evidence is private or ignored by Git, preserve a useful sanitized result in the records and keep the original in authorized recoverable storage. For an existing project, see ADOPTION.md in the factory checkout.

## Validate

```powershell
python -B -m unittest discover -s starter -p "test_*.py" -v
```

This tests package generation, configuration syntax, content pins, destination safety and relocation of a populated software project with a tiny runnable fixture and durable task/evidence records. The separate real-executive portability trial evaluates creative judgment, independent acceptance and actual delivery.

### Codex default model

The generated configuration is project scoped and loads only where the client supports and trusts project config. It changes neither the root executive model nor speed mode. Explicit model and effort choices on an assignment normally override the fallback. Custom roles can have higher configuration precedence. Verify effective settings on real eligible work; if unavailable use explicit assignment routing. Preserve the qualified independent review and QA routes. Remove only the two proposed default keys (or use the opt-out) to withdraw the adapter.
