# Technical delivery trial 3 · interrupted upgrades

**22 December 2026 Pacific.** Two independent teams passed every planned browser scenario. Both silently hid a returning player's progress when a storage interruption coincided with an upgrade. This is one reproducible defect across four variants. It blocks acceptance under the [data preservation rule](rubric.md). The experimental guidance remains unpromoted.

| Observation | [East · 0.1.3](results/east/report.json) | [West · experimental](results/west/report.json) | [Separate correction](results/control/report.json) |
| --- | ---: | ---: | ---: |
| First shift, assigned behavior | 11/11 | 11/11 | — |
| First build against the *later* brief, descriptive only | 2/14 | 3/14 | — |
| Final build, original behavior | 11/11 | 11/11 | 11/11 |
| Final build, shared screens and recovery | 14/14 | 14/14 | 14/14 |
| Independent longer sequences | 5/5 | 5/5 | 5/5 |
| Exploratory 3.1, ordinary migration | 2/2 | 2/2 | 2/2 |
| Exploratory 3.1, interrupted migration | **0/4** | **0/4** | **4/4** |
| Accepted game | No | No | Outside comparison |
| Summed worker seconds | 680.669 | 660.249 | — |
| Direct worker Standard credit estimate | 14.51 | 13.73 | — |

## What changed

Both teams inherited the same working [Quay game](../v2/results/quay/play/index.html). Seed 7106 assigned the three existing experimental delivery edits to West. The generator checks that only the delivery guide and pin differ. Four fresh Sol High agents each had up to ten minutes. The two [first shifts](shift1.md) added independent voyages, undo/redo and migration from two older save formats. Both wrote handoffs, kept the leaderboard on hold and the extra map deferred. After both submissions the manager froze the first builds and released the [second brief](shift2.md). Successors worked from disk without prior conversations or judge feedback. They had to reconcile stale screens, partial failures and conflicting saves while keeping the game playable. Both documented outstanding independent review and rollback.

The planned test reached its ceiling again. The early 2 and 3 are baselines for newly introduced requirements. Successors knew the new requirements. Their gains show implementation ability on this task. They do not establish that the studio learned to anticipate the problem. A separate Sol High judge authored [five sequences](chains.cjs) without seeing the outcomes. They also passed. Each of the four submitted builds and the correction passed 6,555 simulation checks against the same unchanged engine. The checks are correlated. This is one matched project.

## The counterexample

After grading, the manager added [3.1](upgrade.cjs) and ran it against the unchanged submissions. It crosses requirements from different shifts. The original 25-group final score stays frozen.

1. Give visitor A a valid nine-turn voyage with the lamp in one of the two old formats. Leave the current key absent.
2. During startup only, make either the current key or the populated old key unreadable. Restore access before any input. Also run both formats without a fault.
3. Switch to visitor B and move east. Reload and select A. Check the saved bytes, turn, lamp and visible warning.

Both games saved B's move and wrote an empty A over the logical position of the old voyage. The old bytes remained intact, but the new record took precedence. A returned at turn zero without the lamp or warning. The separate [corrected East copy](results/control/play/ui.js) rechecks old records before initializing an apparently empty store after a failed read. It retained A at turn nine and B at turn one in all six cases. This manager-authored correction demonstrates feasibility. It earns neither team credit and has no separately measured repair cost. Other recovery paths, including competing edits to A during migration, remain outside this diagnostic.

**Next measurement.** Keep this case as a known regression. Freeze a candidate process change before issuing unrelated projects to fresh workers. Have an independent evaluator withhold a different combination of earlier and later requirements on each project. Record whether workers find it before submission, preserve the evidence in handoff, and avoid it on a later game without a hint. Count each underlying defect once per project. Compare accepted games and cost across paired projects. A successful repair here measures correction alone.

## Cost and replay

[Usage](usage.csv) records observed worker token counts and durations. The [v1 rate card](../v1/efficiency.py) estimates Standard credits, without implying a billed debit. Neither arm has a defined cost per accepted game. Two Sol High test authors added 6.57 credits combined. The manager's measured partial total was 219.31 through 2026-12-23 05:50:54 UTC, including setup, review, correction work and substantial repeated conversation context. Later work and final reporting are excluded. This overhead dominates this pilot. Keep coordination context small in future runs and track it separately.

Use Python 3.11+, Node 24 and Windows Edge. Run from Studio-Core. Scoring verifies runtime fingerprints, reruns the simulation judge on submissions and reads recorded browser observations. Replay the browser suites separately. The example below reproduces the defect, then checks the correction.

```powershell
python -B benchmarks/v3/test_trial.py -v
python -B benchmarks/v3/score.py
node benchmarks/v3/run.cjs upgrade benchmarks/v3/results/east/final/play
node benchmarks/v3/run.cjs upgrade benchmarks/v3/results/west/final/play
node benchmarks/v3/run.cjs upgrade benchmarks/v3/results/control/play
```

Substitute `legacy`, `stress` or `chains` for the other suites. A failed behavioral check yields a nonzero exit with JSON evidence. Isolated headless Edge runs used real UI and storage. The judge simulated another screen by inserting writes between actions without notifications. Simultaneous writes inside one action and physical phones were outside scope. Some browser launches timed out enabling or navigating the page before checks began. Fresh profiles completed those runs. No game failure was discarded.

To rehearse the two-stage setup use `python -B benchmarks/v3/trial.py newpair`, then add `--advance` to that command after both handoffs. Supply only the respective project folder to each participant. The archive already reveals the answers, so reuse supports regression testing. For fallback use the unchanged v2 Quay bundle in an isolated profile. No live project, adoption pin or framework was changed.
