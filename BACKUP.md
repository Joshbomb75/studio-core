# Studio-Core — durable backup and recovery

The owner requested an off-device backup of the factory. The private repository is [Joshbomb75/studio-core](https://github.com/Joshbomb75/studio-core). Repository creation and private visibility were verified with GitHub. Do not use the game repositories to back up studio-wide guidance.

## Routine custody

- Back up the shared foundation, starter, version pins, verification records, reviewed/sanitized contributions, and qualified components. Do not copy the user profile, raw session logs, secrets, local game source, private artifacts, operational journals, or other projects' state into the repo simply because it is private.
- At each meaningful accepted factory change, run relevant tests; inspect the exact file set and changes; record the source edition and fallback; commit and push non-destructively to the private repo. Verify the resulting remote ref and tree/files; only then call it backed up. Preserve historical framework pins and contribution versions. Never force-push or overwrite an ambiguous remote change.
- A normal local Git checkout of this repository is preferred. If a managed session lacks permission to write its root Git metadata, use the authorized GitHub connection to create a reviewed exact-byte tree/commit against the current remote head and verify the named ref. Do not attempt to evade filesystem restrictions. An isolated verified restore or user-authorized local checkout may subsequently attach the remote. Do not replace the live local folder without reconciling any drift.
- The repo contains a project-scoped Codex config for its checkout with only the two approved worker-default settings. Until the current launch workspace actually has this config and its effect is verified, distinguish repository preparation, workspace installation, and effective worker routing. Do not change global account settings.
- Recovery: On a new machine or authorized fresh workspace, clone the private repository into a new folder, verify the desired edition manifest, run starter tests and the applicable component checks. Compare any surviving local changes before integrating. Open the recovered folder as Studio-Core; read AGENTS.md and HANDOFF.md, then consult adoption guidance when relevant. Restore each game's independent repository and private project state separately.

No daily auto-sync process or additional service is required. Backup accepted changes at normal factory checkpoints. A pushed remote commit is not automatic backup of uncommitted local work, private game artifacts or project queues.
