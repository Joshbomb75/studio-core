# Adoption and recovery

## Adopt 0.1.5

The [starter](starter/README.md) copies the current edition into each new project. Shorter guides reduced the text returned by commands on short handoffs. Timing varied and full teams sometimes read more. Check creative judgment, missed history and independent review during ordinary production.

1. At an authorized checkpoint verify the executive, live source, queue, permissions and holds. Save the current entry point, local overrides, five guides, pin and recovery route. Projects using a shared path need a verified local copy or an accessible pinned revision before that path retires.
2. Generate a separate example. Compare all five guides and their hashes with the [manifest](framework/0.1.5/manifest.json). Adopt guides and pin together. Merge applicable entry instructions while preserving local creative direction, quality gates, configuration and populated records.
3. At handoff trace an earlier promise and its latest decision through the queue to the integrated result. Verify independent evidence for the delivered build, open work, deferrals and next permitted action. If recovery or review suffers, restore the previous entry point, guides and pin together. Preserve all subsequent work, evidence and holds.

For the optional Sol High worker fallback, compare [both settings](starter/codex-defaults.toml) in the authorized launch workspace. Verify inheritance and a deliberate stronger choice on ordinary work. Route assignments explicitly when necessary. Preserve executive settings, independent review routes and permissions. To withdraw, restore only the two previous values.

## Retrieve an earlier release

Use a full clone. From its root, choose an unused sibling directory and run these commands to recover the pre-cleanup tree separately.

```powershell
git clone --no-hardlinks --no-checkout . ../Studio-Core-restore
git -C ../Studio-Core-restore switch --detach f3eba1ba9fd17ee47cf7834b5553d899f825b67c
```

The [snapshot](https://github.com/Joshbomb75/studio-core/tree/f3eba1ba9fd17ee47cf7834b5553d899f825b67c) preserves all six editions, original contributions, evaluation, research and both optional diagnostics. Use its catalog for exact pins and operating limits. For the original generator and adoption notes, select [0.1.4](https://github.com/Joshbomb75/studio-core/tree/b19f5dc8287840a07377e8c624915c1fb1f0ea06) or [0.1.3](https://github.com/Joshbomb75/studio-core/tree/3327309312f37f127f03473a0d784fb17fa58221) in the separate clone. Match the project's recorded revision, manifest and every guide digest.

Run the starter suite in either checkout. The pre-cleanup version checks all six edition manifests. Run the two optional checks from that snapshot.

```powershell
python -B -m unittest discover -s starter -p "test_*.py"
python -B proposals/windows-preview/test_preview.py
node proposals/apex-riviera/track-coverage/0.1.0-rc.1/check.mjs
```

## Backup

For private backup, verify private visibility before transferring anything. Before pushing accepted work, verify the [remote](https://github.com/Joshbomb75/studio-core), authorization, exact diff and tests. Share only reviewed material approved for that audience. Keep game source, private artifacts, operational logs and secrets with their owners. Push without force and verify the branch, commit and tree. For recovery, clone into a fresh folder, check the pins and tests, and reconcile surviving changes before integration. Each project owns its separate backup.
