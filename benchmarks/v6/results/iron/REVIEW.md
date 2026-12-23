# Independent release candidate challenge

**Hold venue acceptance.** Two save-custody defects reproduced against the original candidate, including a silent rollback despite the ordinary save warning. The inherited tests passed 25/25. With six independent challenge cases, the first combined result was 27 passes and four failures.

Reproduce locally from this directory:

```
node --test tests/shift1.test.js tests/shift2.test.js tests/challenge.test.js
```

## Critical — unconfirmed write followed by a later local restart

Tests at `tests/challenge.test.js:23` and `:51` use two independently opened screens and the harness's existing `unconfirmed` failure. Screen 1 plays E; the write persists revision 2 but its confirmation read fails. While reads are unavailable, Screen 1 restarts to turn 0 and remains warned. Restore access. Screen 2 opens revision 2 and either edits only B (revision 4 after switch and wait) or extends A to E. (revision 3). Screen 1 switches visitors.

- Disjoint case: after switching back to A, the actual turn was `1 / 14`; expected `0 / 14`. The newer restart vanished. The challenge allows a safely reconciled save or a byte-preserving explicit conflict if the pending base is uncertain.
- Same-slot case: the actual conflict warning was false; expected true. Screen 1's pending restart and Screen 2's extended voyage must be held separately pending consent; the new external record must remain byte-for-byte intact.

`reconcile` in `play/ui.js` discards `pending` whenever the latest raw record is different from the attempted bytes. It then treats the restarted A as clean because it matches the pre-attempt base, even though the intervening successful write established another durable state. The clean-slot rebase revives stale play. Track the unconfirmed attempt and changes after it through reconciliation. Preserve local state and hold if the competing base cannot be established. The two passing companion tests require ordinary progress when the exact attempted record is readable and when a confirmed ignored write was followed by a restart and disjoint edit.

## High — deferred migration silently masks an existing legacy voyage

The two legacy tests use a valid preferred v1 neap route E. and a valid fallback v1 spring route N. No v2 key exists. Reads become unavailable either on the initial v2 read or on the preferred legacy read after the absent v2 has been observed. Access is restored before selecting and playing B. A is never edited.

Actual durable A in both cases was empty spring with cursor 0 and no warning. Expected neap E. with cursor 2, alongside B's new wait. Both legacy keys remain intact, but the new v2 suppresses them on subsequent normal loads. The earlier voyage is effectively lost from the player interface.

Migration is attempted only during `restore`; a later observation of missing v2 can go directly to `save` without completing interrupted migration. Distinguish a successful empty import from unknown migration, retry the legacy reads when current v2 is still absent, and preserve any already-dirty local voyage while resolving the migration base. A current v2, including protected unsupported versions, still takes precedence. Preserve both legacy keys and unrelated storage.

## Remaining verification

Engineer should reproduce and resolve both findings, preserve valid challenge tests and inherited tests, test ambiguous concurrent and unavailable-storage recovery, then run all tests on the actual delivered files. This review used real `play/` scripts through the VM DOM/storage harness. Native browser focus, key/click synthesis and desktop/375px layout remain supervisor checks. No production edits, publication or release acceptance were performed. Public leaderboard remains held and the map remains deferred.
