# The first tick after control changes hands

**Apex Riviera · Player evidence 1.4.0 · 20 December 2026 · Studio Executive**  
Documentation and regression cases only. Supplements the transition hypothesis in [Player evidence 1.2.0](PLAYER-EVIDENCE-v1.2.0.md). No previous evidence is replaced.

## What we verified in one game

An airborne vehicle could keep the driver's choice in flight and behave consistently on the ground, yet lose a valid manual selection at contact. Checking each mode in isolation missed the defect. With an assertion spanning the boundary, the original failed two of 28 focused checks on two courses. The corrected implementation passed all 28. Independent gameplay checks covered eight additional landings. A separate reviewer exercised 1,960 adversarial reset inputs. These are software results in one game. They do not measure field incidence, hardware reliability or player satisfaction.

The opposite error matters. Always preserving the previous selection can retain an invalid state. Keep a deliberate counterexample where a safety rule must override the choice. Compare the first valid new input with a control held across the transition. Distinguish the simulated state, displayed state and replay. A hidden overlay alone cannot establish whether the state was right.

## Portable regression card · fictional example

A puzzle game transfers control between two rooms. The player selected tool C. The second room permits A and C, and chooses A if a tool is forbidden. The defined rule for this example preserves a valid selection, applies an explicit override and ignores a held key until release. Each project defines its own rules.

| Case | Last selection | First room-two tick | Next two ticks | Expected verdict |
|---|---|---|---|---|
| Valid carry | C | C | C, C | Accept this assertion |
| Stable but wrong | C | A | A, A | Reject at handoff, even though both later ticks agree |
| Transient defect | C | A | C, C | Reject at handoff, even though the last value recovered |
| Forbidden tool | B | A | A, A | Accept only with the recorded restriction |
| Unsafe carry | B | B | B, B | Reject |
| Held change | C | C | C, C | No new action until a release and a fresh press |
| Missing transfer | C | Missing | C, C | Incomplete. Retain the gap |
| Presentation lag | C | C in state, A displayed | C, C | State assertion passes. Visible continuity fails if immediate display is required |

For the held case, release and press again after the observation window. Require exactly one allowed change on that edge. Bind samples to one attempt, build, actor and clock. Reject mismatched or reordered evidence. A discontinuous clock needs an explicit mapping. Match the last valid source selection, the handoff event itself and a bounded recovery window. Align presentation to frames separately from simulation ticks. A stream completeness check cannot decide whether the choice was legal.

## How to apply it

Use the next real transition that risks losing player intent. Start with the first failure on the unchanged build, keep the same scenario on the candidate and have a second reviewer challenge the override. Adapt the number of ticks, visibility contract and latency allowance to the project. A scripted transition exercises logic. Test the real input path in the packaged build separately, consistent with the independent Horizon findings on input mapping. No Godot adoption or hardware result is implied.

Revert the proposed gameplay change if it weakens an override, consumes a held command or loses the first legitimate action. Keep the failing cases. No new shared dependency, execution permission, acceptance policy or operational integration is proposed.
