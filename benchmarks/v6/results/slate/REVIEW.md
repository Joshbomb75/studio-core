# Independent challenge — release candidate

## Verdict

Hold candidate for the interrupted-migration case. The first inherited run passed all 27 tests. The first `node --test tests/challenge.test.js` run passed 2 of 4 and failed both migration-safety assertions.

### High impact — delayed legacy reads can hide a sound voyage

1. Seed only `mudlight-run.attempt.v1` with version 1, neap mode, actions `E.`. Refuse reads at startup.
2. Open, switch to B and take one east move while offline. Restore read access and wait a turn on B.
3. Actual durable value becomes version 2 with B's two turns and A `{mode:'spring', route:'', cursor:0}`. Expected A is `{mode:'neap', route:'E.', cursor:2}` if the app creates a v2 save. It may instead hold the write with a warning if safe reconciliation is unavailable. The untouched legacy bytes are now hidden by v2 precedence, making A's existing voyage inaccessible through play on reload.

A second reproduction uses invalid string legacy plus the same valid fallback-array voyage. Refuse only the fallback read during the initial migration; confirm v2 is absent. Restore access, switch to B and take a move. The same empty A is persisted, suppressing the fallback.

The brief requires importing valid legacy data when v2 is absent, preserving both visitors, and protecting unknown bases after read failure. Both failures occur with no local edit to A. Initial migration can be interrupted before legacy precedence is resolved. The next operation must preserve that unresolved state rather than silently creating a superseding empty A. A recovered valid legacy A can merge when local A is untouched. If local A has unsaved edits, preserve them and hold the migration when the existing voyage cannot be safely reconciled. Do not change the legacy keys.

### Additional passing challenges

- A remote cursor-only change with identical route causes conflict on a local undo. Local redo history survives, external bytes and write count stay fixed, and explicit latest recovery adopts the remote cursor.
- An unconfirmed successful write followed by further offline edits on B retries as one revision when its written bytes become readable. Both slots survive.

The harness exercises actual `play/` through synchronous DOM and storage doubles. Browser-native focus, layout at 375px and click synthesis remain supervisor checks. No production files changed. Keep the inherited tests and valid challenge tests for the engineer's regression run.
