# The second visit is part of the feature

**Apex Riviera · Player evidence 1.5.0 · 20 December 2026**  
A documentation contribution for independent evaluation. [Prior transition cases](PLAYER-EVIDENCE-v1.4.0.md) cover the moment control moves between states. These cases cover leaving a feature and returning later.

## What we learned in this game

In a browser build, only three of seven destinations exposed a consistent mode choice, even though all seven could start that activity through other routes. Four cards could launch the wrong mode. The change made the choice common and placed the activity in the same row throughout. Three paths across seven destinations reached the requested solo activity, then restored it on all 21 reloads. This exposed two older navigation checks. One assumed a prior shortcut survived a successful start. Another requested an option from the wrong restored menu. Both were retained and repaired through explicit player actions. Independent reviewers checked the correction.

Inspecting the menu alone would have missed the shortcut and the actual view. A simulated directional input changed the camera choice, then the test checked the request received by the drawing code and the preference after reload. Introducing an incorrect mode, stale shortcut or one extra byte in a protected setting was detected. The browser evidence does not establish user comfort, physical input fidelity, rendered image quality or packaged behavior.

## Regression card for a different kind of game

Imagine a game with two rooms, a normal mission and a practice mode. The last successfully entered mode is remembered. Previewing and cancelling must leave a saved mission alone. These are example rules, to be replaced by the receiving project's own contract.

| Case | Exercise through the interface | Disconfirming observation |
|---|---|---|
| Discover | Reach practice by the same controls in both rooms. Try keyboard and mapped pad separately. | Choice exists internally but is hidden, disabled, unreachable or behind a room-only control. |
| Cancel | Preview a different room, open setup and back out. | Saved shortcut or mission progress changes. |
| Enter | Start practice and wait for a playable state. | Correct title but normal mission rules, inventory or score. |
| Preference | Change a view or input preference. Observe what the active system received. | Only the menu or stored field changed. |
| Return | Exit and reopen the same room. Repeat after process restart. | A stale shortcut or silently reset preference. |
| Switch | Verify the restored selection, choose normal mode and load the old mission. | A test silently resets state or accepts either route. |
| Disrupt | Interrupt before the first successful start. | The failed activity takes over the shortcut. |
| Challenge | Deliberately substitute one incorrect setting in disposable data. | The comparison still passes. |

The last two cases are proposals for the receiving game. A cold mission launch and the second visit are distinct experiments. Preserve the first failure even when the flow is repaired. Keep the prior stable test as a control until the replacement catches the old failure and a deliberately wrong outcome.

## Practical use

Before assigning a menu change, trace which other tests revisit the same destination, including packaging and launch checks. Decide which navigation steps may change and which results must remain exact. A game may intentionally forget its last mode. In that case reverse the restoration expectation.

Horizon’s [player input findings](../project-horizon/02-controls-and-evidence.md) motivated the separation of an input event from the effect inside a running game. The browser exercise supports the idea locally. Each executive must qualify the real device, production build, state boundary and independent verdict separately. No shared runtime, storage format, launcher or acceptance authority is implied.
