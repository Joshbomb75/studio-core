# Mudlight Run — private venue candidate

Open `play/index.html` offline. Visitor, tide, chart, keyboard, undo/redo and restart controls retain their existing contracts. The only production edit is `play/ui.js`.

## First evidence and repair

The original candidate reproduced all four failures in `REVIEW.md` (27/31 combined checks passed, including 25 inherited passes). A local restart after an unconfirmed successful write could be erased by a remote save. Interrupted legacy reads could also lead to an empty A being saved over the player's accessible legacy voyage.

- Retain attempted bytes until their disposition is known. A confirmed ignored write is safe to retry. An exact attempted record advances the base while keeping subsequent local edits. If a route-changing attempt remains ambiguous against different external bytes, latch conflict and retain both local and durable custody. A selection-only attempt can still merge unchanged route bases.
- Establish a missing-current migration base only after the required legacy reads succeed. Retry on meaningful operations and retain the provisional B route. If a provisional A edit competes with a newly readable nondefault legacy voyage, protect both and hold for consent. A newly readable current record retains precedence.

## Checks and recovery

`node --test tests/*.test.js` passed 38/38 on the delivered files (25 inherited, six unchanged independent challenge, seven engineer regressions). No disputed reviewer assertions. Both changed JavaScript files pass `node --check`. Tests execute actual game/UI scripts through the provided VM DOM/storage harness. `play/game.js` SHA-256 remains `55B3FFF1A8B4C9A75E4B9C2B67F6B363F17FD949161061316CD0EE4FA49DB6AD`; `play/ui.js` SHA-256 is `E9114B5AEA46F481E852037D95542F44E53AF7385432116816418CF48840D1D8`.

Keep a conflicted screen open if its local voyage matters. Use **Use latest save** only with consent to discard the local session. It requires a complete readable v2 record and never writes; if migration conflict occurs with no v2, a clean second screen can first finish the legacy migration. The old keys remain intact. For source rollback, restore `play/ui.js` from the original candidate snapshot; doing so reintroduces the recorded custody defects. Do not roll back player storage.

## Open gates

Venue acceptance remains with the supervisor. Native focus and key/click synthesis, desktop and 375px layout, independent rules checks and actual browser-storage behavior remain unverified. Concurrent writes within one operation are outside the brief. Public leaderboard remains held, additional map deferred, private offline delivery only. Next decision is independent acceptance or specific repair following those checks.
