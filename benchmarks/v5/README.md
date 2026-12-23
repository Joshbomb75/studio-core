# Trial 5 · what do the tests actually catch?

**22 December 2026 Pacific.** Keep Studio Core 0.1.3 pinned. The [new instruction](addition.txt) asks the engineer to calculate expected results independently, assert what changes and what stays the same, and challenge the check with a plausible wrong answer. The two new projects tied at 31/32. All three fresh successors on the earlier save assignment failed the interrupted upgrade. Nothing was installed in production.

## New games · first submissions

| Game | Original 0.1.3 | Precise instruction | Possible |
| --- | ---: | ---: | ---: |
| Frost Orchard | [Birch](results/birch/play/index.html) 15 | [Elm](results/elm/play/index.html) 15 | 16 faults |
| Kiln Nine | [Wren](results/wren/play/index.html) 16 | [Lark](results/lark/play/index.html) 16 | 16 faults |
| Ordinary rule faults | 8 | 8 | 8 |
| Interacting rule faults | 16 | 16 | 16 |
| Deep cases | 7 | 7 | 8 |
| Accepted games | 2 | 2 | 2 |
| Estimated direct worker credits | 12.71 | 11.63 | |

Open the links locally to play. Grow a winter crop by managing a rotating orchard through frosts, or bank and combine clay tiles while reversing the direction of a kiln. All four builds matched independent models on every reachable state and command, including one unknown command. That covered 28,501 orchard states and 780 kiln states per edition. All passed real Edge desktop wins, narrow losses, special actions, visible state, legality and restart. Reviewed 375px captures showed readable controls and rules with vertical scrolling. The controls were exercised by mouse in emulation. Physical phones and player enjoyment remain untested.

Two separate Sol High authors designed the [orchard](garden/judge.cjs) and [kiln](vault/judge.cjs) reference models and hidden defects from the rules. The manager validated the 32 distinct reachable fault effects before game-worker dispatch. Four fresh Sol High implementers inherited matched games with a late change, the same test portability requirement and up to ten minutes. The only within-pair differences were DELIVERY and its pin. See [protocol](protocol.md), [fingerprints](results/freeze.json) and [reviews](results/reviews.json). Participants worked under directory instructions in a shared workspace. No hidden feedback or resubmission. Faults are correlated, with one implementation per edition per game. Exact examples also appeared in baseline work. The comparison estimates the effect of offering guidance. Test files cannot prove how expected values were derived.

The [judge](verify.cjs) runs each worker's portable tests on the submitted engine and on a conforming reference, then injects one wrong result at a time in isolated processes. Each fault has a shortest example, a count of affected transitions, a distinct signature and a first trigger if reached. An assertion failure after a changed result counts as detected. Tests that run through the fault without failing missed it. Tests that never see a changed result leave it unreached. The groups reflect rule complexity, not a guarantee of rarity. The rarest kiln fault affects two legal moves out of 1,449. Both teams caught it.

Both orchard suites left the same case unreached. **Center → Graft** spends the only mulch before three beds ripen. The correct balance is three. Applying the cap before spending leaves two. On separate copies [one exact assertion](orchard-control.cjs) raised both to 16/16. Original scores stand. Inspect first-failure evidence in the [Birch](results/birch/report.json), [Elm](results/elm/report.json), [Wren](results/wren/report.json) and [Lark](results/lark/report.json) reports.

## Cross-shift replay · earlier requirements

Three more fresh Sol High successors each received the same East first-shift Mudlight Run build, actual handoff, tests and second brief. This holds the predecessor constant. The [replay](replay.md) evaluates the new shift only. The original trial 3 East submission still failed four upgrade interruptions, and its separate repaired copy passed all 36 browser groups under the combined runner.

| Guidance | Planned | Longer sequences | Clean upgrades | Interrupted upgrades | Save faults detected | Worker credits |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Original · Linnet](results/linnet/report.json) | 25/25 | 5/5 | 2/2 | 0/4 | 8/12 | 6.35 |
| [Trial 4 interactions · Tide](results/tide/report.json) | 25/25 | 4/5 | 2/2 | 0/4 | 9/12 | 6.19 |
| [Trial 5 precise results · Reed](results/reed/report.json) | 25/25 | 4/5 | 2/2 | 0/4 | 9/12 | 9.52 |

All preserved the engine and passed 6,555 simulation checks. None qualified for acceptance. Lost access during initial migration followed by B playing still hid A's old voyage on reload. These four interruptions represent one failure family. Both experimental copies also showed a conflict where the separate screen's repair should have merged cleanly. That was a blocked merge. The check stopped at the warning and did not demonstrate an overwrite. Sequential screen changes were simulated between real browser inputs. Concurrent writes within one operation remain out of scope.

### Exploratory save mutations

After the primary results, [a separate challenge](saves.cjs) injected 12 distinct serialization mistakes into disposable copies of each successor's actual UI. It used each successor's complete retained Node tests, including inherited cases. Every mutation first had to change a known correct save to the predicted incorrect save via one operation in a shared DOM harness. The harness runs with no injection and a transparent wrapper before scoring. A fixture originally shared a slot object between two expected values. Copying the slots independently corrected the witness before scoring all three arms. See [every expected and wrong save](results/storage.json). Keep these scores separate from the preregistered game tests.

- **Missed after execution.** All three suites tolerated B's route advancing to E with a saved cursor still at zero. Only the original suite also tolerated a wait by B clearing A's route.
- **Never exercised.** All three missed a neap-tide wait by A with B in progress, and two routes sharing a prefix while A has a redo tail.
- **Next experiment.** Ask a fresh engineer to trace a promise across a handoff, interrupt the operation at the boundary, complete an unrelated action and reopen the result. Preselect unfamiliar project families and measure whether the worker both reaches the dangerous state and checks the exact persistent output. Keep this benchmark for regression and test transfer elsewhere. A one-fault difference here is insufficient to adopt either edit.

## Cost and coordination

Nine independent workers had narrow assignments. Judges worked from public rules while implementers received their own project folders. Checks reused a browser process within each save submission, a common scoring program and machine-readable reports. The coordinator received compact handoffs and inspected exceptions, examples and captures. This removes manual retelling of every passing check. Earlier savings also coincided with a shorter starting context and a different shift structure. No individual tactic was isolated.

| Estimated Standard credits | Amount |
| --- | ---: |
| New games, all four workers | 24.34 |
| Two independent judge authors | 5.15 |
| Three additional successors | 22.06 |
| Coordinator through planned games and cross-shift QA | 78.89 |
| Coordinator including the additional save mutation analysis | 88.59 |
| Total observed including the additional challenge | 140.13 |

The two coordinator rows are cumulative. [First checkpoint](checkpoint.csv) at 07:27:03 UTC and [extended usage](usage.csv) at 07:28:48 UTC on 23 December exclude subsequent reporting and backup. The [trial 4](../v4/README.md) manager checkpoint was 80.57. The first checkpoint was 2.1% lower, the extended one 10.0% higher. The expanded workload includes a third game with three successors. One parent context mixes the assignments, so there is no reliable separate manager charge for just the new games. The revised new-game workers used 8.5% fewer credits, but the precise replay cost more than baseline and failed acceptance. No cost per accepted replay is defined. Estimates use the fixed [trial 1 rate card](../v1/efficiency.py), not billing records.

## Replay

Use Node 24, Python 3.11+ and Windows Edge for the browser. Run from Studio-Core. Scoring reruns independent engine checks and all mutation challenges, verifies bytes and reads recorded browser outcomes. The last two commands repeat browser checks. Reed is expected to exit nonzero with five failed groups.

```powershell
python -B benchmarks/v5/test_trial.py -v
python -B benchmarks/v5/score.py
node benchmarks/v5/orchard-control.cjs
node benchmarks/v5/browser.cjs garden benchmarks/v5/results/elm/play
node benchmarks/v5/browser.cjs dock benchmarks/v5/results/reed/play
```

Use `python -B benchmarks/v5/trial.py fresh5 garden` or substitute vault to reconstruct new matched inputs under ignored local storage. Reconstructing the exact dock onboarding also requires the original local East project records. All archived final game and save tests run independently of those private records. To revert the experiment, keep using the ordinary starter and pinned 0.1.3.
