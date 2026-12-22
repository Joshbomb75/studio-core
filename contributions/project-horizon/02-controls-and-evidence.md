# 02 · Check the path the player actually uses

## Verified failure modes

| Observation | Local remedy | Independent challenge |
| --- | --- | --- |
| A trajectory replay supplied steering after device mapping. It could pass while a key binding was broken. | Preserve the numerical reference. Add a package test through actual mapped key events and require both routes. | Change the steering gain in a disposable copy. The regression check must fail. |
| A simulated confirmation could resume an unfocused application. | Block menu ownership in the background. On focus return require neutral input followed by a fresh command. Cancel a pending restart when a new interruption occurs. | Hold a directional input and throttle, remove focus, press confirm, restore focus while held, release and resume deliberately. Verify the original state, motion and input owner at each step. |
| A forced timeout during device preflight returned exit code zero while the application reported incomplete. | Require one positive completion record for the right case, successful exit and no contradictory failure. Reject missing, truncated, duplicate or stale evidence. | Deliberately fail a check, force an early stop and supply incompatible modes. All three must fail the verifier. |
| The operating system reported a working controller while an isolated engine process saw none. | Test enumeration, mapping, response, return to rest and reconnection inside the player-facing process. | Distinguish no device, unknown mapping, two devices and a changed mapping after reconnect. An operator confirms physical identity. |

## Verified steering experiment

Compare the same low-speed parking turn and 100 ms press at road speed. Reduce keyboard lock as speed rises while retaining analog travel, low-speed lock and release behavior. In the local kinematic model at 16 m/s, heading change through recentering fell from about 7.95° to 1.14°. At 4 m/s forward or reverse both were about 1.99°.

For each response begin with four successful patterns of four holds. Change one release by one 60 Hz tick in either direction. Deduplicate command sequences. The original response tolerated 0 of 23 changes. The revised one tolerated 16 of 23 after retiming holds for that response. A deliberately wrong gain failed the tests. The test measures timing sensitivity, not a player's chance of success.

## Open hypotheses

Previous unexpected pauses may involve focus or hot-plug events. A reproduced background-resume defect does not establish their trigger. Use bounded local event categories, never device identifiers, and separate deliberate interruptions from unexplained ones. Programmatic events and camera stills cannot certify physical feel, scanning artifacts or high-refresh presentation.
