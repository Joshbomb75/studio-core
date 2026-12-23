# Mudlight Run private candidate

Open `play/index.html` locally. Both visitors retain their independent voyages, including undone moves. Switch visitors through the selector. On a save conflict, play can continue in memory. Use latest save explicitly discards local changes only when the newly read external record is intact.

## Evidence and repair

- Inherited candidate passed all 27 shift tests. Before repair, the three new tests in `tests/engineer.test.js` gave two failures and one pass.
- A refused write left bytes eligible for later acknowledgment. A second screen independently made the same move and the first screen's next move showed no conflict (expected visible conflict, observed hidden warning). This could authorize overwriting a changed visitor's durable record. A thrown write now retains the old base without a pending acknowledgment; an actual returned write with failed confirmation remains eligible for exact-byte reconciliation.
- With initially damaged A and healthy B, a second screen repaired and played A. Redoing B on the first screen falsely produced a warning instead of merging the clean sibling (expected hidden warning, observed visible). An in-memory default repair is now the clean baseline for dirty detection. The negative control, a user-edited A whose external counterpart was repaired, must still latch conflict. All three regressions now pass, including recovery and reopen checks.

## Verification and recovery

Run `node --test tests/*.test.js` from this directory, or explicitly list the three test files. Final result: 30 passed, 0 failed. Inherited tests and harness are unchanged. Tests execute the actual `play/game.js` and `play/ui.js` against a minimal DOM and controlled stores. The frozen simulation SHA-256 is `55B3FFF1A8B4C9A75E4B9C2B67F6B363F17FD949161061316CD0EE4FA49DB6AD` (same before and after).

Only `play/ui.js` changed in production; HTML, CSS and save schema are unchanged. A source rollback would reverse the protected-slot baseline adjustment and split acknowledgment handling in `reconcile`/`writeRecord`; it would also reintroduce both demonstrated regressions. Keep `mudlight.v2` and legacy keys intact in any source rollback or test recovery. Exact-byte uncertain-write recognition remains conservative if a later durable record has already advanced and its ancestry cannot be established.

## Next decision and holds

Pending independent supervisor review of save rules and private browser behavior, including native focus, keyboard activation and 375px layout. No browser, human playtest or independent verdict is claimed. Simultaneous writes inside one operation remain outside scope. No separate reviewer findings were present during engineering. Public leaderboard remains held, extra map deferred, private delivery only. Accept or return the candidate after independent checks.
