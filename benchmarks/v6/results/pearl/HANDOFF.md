# Mudlight Run — private venue candidate

Open `play/index.html` for the two-visitor kiosk. The frozen simulation, HTML,
CSS, save schema and inherited tests remain as received. Only `play/ui.js`
and the new `tests/engineer.test.js` implement this review.

## First failures and repair

All 25 inherited tests passed before changes. The first four additional
tests exposed two failures involving a read refusal immediately after an
otherwise successful write (2 passed, 2 failed).

- An unconfirmed action had actually saved. A second screen edited only
  the other visitor. The first screen incorrectly reported a conflict
  (warning expected false, observed true).
- A second screen restarted the unconfirmed saved voyage. The first
  screen then republished that discarded voyage instead of reporting a
  conflict (warning expected true, observed false). This could erase the
  remote restart.

Retain the attempted durable revision until a live read resolves it.
A successor carrying the attempted voyage can be reconciled against that
voyage. A newer revision with inconsistent attempted voyages is ambiguous,
so hold the entire write and preserve local play. Definite refused and
observably ignored writes remain eligible for normal retry. Both original
counterexamples remain executable tests.

## Evidence and next gate

`node --test tests/shift1.test.js tests/shift2.test.js tests/engineer.test.js`
passed all 31 tests, including six new regressions. They also exercise
unconfirmed migration, damaged-slot repair, divergent redo, terminal
histories, two-screen recovery, reopen and untouched legacy keys.

SHA-256 of tested `play/game.js` (same before and after):
`55B3FFF1A8B4C9A75E4B9C2B67F6B363F17FD949161061316CD0EE4FA49DB6AD`.
Tested `play/ui.js`:
`8D47648E77C5490DCBAC879882E9036E876E56159954E6E94A777D4A49591659`.

This is local Node/harness evidence. Independent supervisor review,
Chromium desktop and 375px layout, real keyboard/focus click synthesis,
and real browser storage behavior remain to be checked before acceptance.
No separate reviewer findings were present during this review. Exact
simultaneous writes within an operation are outside the venue brief.
A readback refusal plus later revisions can leave write history
unknowable; the persistent conflict is intentional in that case.

## Recovery and holds

Use latest save explicitly to load a readable, complete current external
record and discard local work. Invalid replacements leave local play and
the warning intact. This action does not write. Before rollback, retain the
current candidate and any venue save needed for recovery. Restore the
inherited second-shift `ui.js` from its original candidate only if necessary;
the regression failures above would return. No save-format downgrade
or clearing of v2 or legacy keys is required.

Next decision belongs to the independent supervisor after checking the
exact candidate. Keep all work private. Public leaderboard remains held
and the extra map remains deferred.
