# Mudlight Run — private release candidate

Open `play/index.html` locally. The frozen simulation and existing HTML/CSS are byte-for-byte unchanged. Only `play/ui.js` was modified in the game. The inherited and independent review files are unchanged.

## Findings and risk

- First run reproduced `REVIEW.md`: 29/31 passed. Both failures hid visitor A's valid legacy voyage by creating a new v2 record with empty A after a refused startup or fallback read. The old bytes survived but became inaccessible under v2 precedence. All four challenge assertions are valid.
- A later targeted check also failed before correction: after a silent initial save failure, another screen migrated the same known legacy A and edited B. Editing local A held the save despite the unchanged A baseline (actual rev 4, expected merged rev 5).
- The fix retains the resolved legacy baseline until v2 exists. It retries incomplete legacy reads, adopts clean legacy A while keeping local B, holds the entire save if A's local edits/history conflict, and permits independent changes from another screen that completed the same migration. Unknown or divergent bases still hold. A conflict remains latched until a valid v2 record is explicitly adopted.

## Verification

From the project directory, `node --test tests/shift1.test.js tests/shift2.test.js tests/challenge.test.js tests/engineer.test.js` passed 37/37 (27 inherited, four reviewer, six engineer). The added cases cover primary refusal, conflicting redo at cursor zero, a newly readable corrupt/current record, migration write failures and known-base remote merge/conflict. The suite uses the actual game and UI with synchronous DOM/storage doubles.

SHA-256 `play/game.js` before and after: `55b3fff1a8b4c9a75e4b9c2b67f6b363f17fd949161061316cd0ee4fa49db6ad`. Candidate `play/ui.js`: `3f43cf9cb4b19e7c6d8f156c9dea9fa66e95ac3c4797d4385a46968911334ae1`. No browser, Git, network, other project or service was used.

## Recovery and next decision

Keep storage and both legacy keys intact. For a conflict, use **Use latest save** only if discarding this screen's changes is intended; an absent or invalid v2 leaves the conflict and local play intact. Preserve a conflicting session when its unsaved voyage matters. A revision at the safe integer limit remains playable in memory with an unsaved warning.

Source rollback is confined to removing `migrationSlot`, `readLegacy`, `reconcileMigration` and their integration into `restore`/`reconcile` in `play/ui.js`; restore original UI hash `5a5492bbf9a75f0c63221b2833df7ee0d4da8d9ef3ac858bc0d13c30a81ec07f`. The rollback reopens the reported data-loss paths and should remain held. No save format migration is needed for rollback.

Independent supervisor still needs to evaluate storage/rules in Chromium, native controls/focus and one action per press, desktop and 375px layout, and the private candidate verdict. Simultaneous writes within one operation remain outside the brief. Public leaderboard held, extra map deferred, private play only. Next decision is supervisor acceptance or a specific remediation hold.
