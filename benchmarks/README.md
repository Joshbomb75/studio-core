# Studio Core evaluation archive

**Historical evidence for review and reproduction.** These comparisons used [Studio Core 0.1.3](../framework/0.1.3/EXECUTIVE.md) as their reference. Their assignments, proposed follow-ups and scoring choices belong to that research. Start a new investigation from the [evaluation principles](../EVALUATION.md) and [current studio handoff](../HANDOFF.md). The [original research design](../research/STUDIO-CORE-BENCHMARKS.md) explains the rationale and longer Project 100 comparison.

## Evidence so far

| Trial | Change and method | Finding and next use |
| --- | --- | --- |
| [1 · calibration](v1/README.md) | Fresh maintainers examined fictional histories. Compare short Luna decisions on three fixtures with and without proposed process edits. Two blind readers also compared a creative brief. | 9/9 original, 8/9 edited. Learning yield 0/3. Both readers preferred Reed on one brief. Keep executive decisions as smoke tests. Josh subsequently prioritized technical delivery. |
| [2 · playable delivery](v2/README.md) | Two three-worker Sol High teams repaired a seeded harbor game, implemented recovery and handed off to fresh successors. | Both found both defects and passed 6,555 simulation checks and eight browser groups. Direct estimated credits 14.04 vs 17.07. Quay became the starting game for trial 3. |
| [3 · late requirements](v3/README.md) | Add two visitors and redo. Freeze both first shifts before revealing shared-screen and storage failures to fresh engineers. | Both passed 25 planned and five longer groups. The later interrupted-upgrade diagnostic exposed one defect through four variants in both builds. A separate correction passed 36/36. Both submissions stayed unaccepted. |
| [4 · interactions](v4/README.md) | One new delivery paragraph. Paired Copper Choir and Velvet Fang projects. Kept the judges blind to implementations and added five faults per game. | Each edition delivered two accepted games and detected 9/10 faults. A precise guard assertion caught the survivor in a separate control. |
| [5 · exact verification](v5/README.md) | Compare independently calculated expectations on Frost Orchard and Kiln Nine. Separately replay the earlier East handoff under three editions. | Both caught 31/32 faults. All three successors failed interrupted upgrades. Retained tests detected 8/12 original, 9/12 interactions and 9/12 precise save faults. This exploratory set becomes a fixed test in trial 6. |
| [6 · adversarial QA](v6/README.md) | Two matched release reviews starting from archived Linnet and Reed. Compare a systematic solo review with an independent challenger followed by an engineer. | See the [scorecard, attribution and decision](v6/README.md). Retain cross-tests and any failures independently found outside the existing suite. |

Short names repeat across trials. Always include the trial number. In particular the trial 1 creative design Reed and the trial 5 game build Reed are unrelated.

## What counts as improvement

- **Correction** means repairing a current failure and independently replaying the original counterexample. A supervisor's repair receives no participant credit.
- **Prevention** means a fresh engineer discovers a consequential interaction before feedback, leaves a check that fails against the faulty behavior and protects the intended result. Record the first observed failure, the repair and the successor's outcome separately.
- **Institutional learning** requires a frozen studio change and better independently accepted results on unseen projects. A correct game can still have weak tests. A new test can expose a blocker without fixing it. Preserve both results.
- **Cost** follows quality. Sum direct team estimates, including reviews and failed attempts, then divide by accepted outputs only when positive. Show shared judge and coordinator overhead separately. Summed role time can overlap. Use [frozen rates](v1/efficiency.py) for comparability or disclose a new schedule. Record model, effort, input including cache, cached subset, output and duration. Avoid double-counting reused sessions or subtotal checkpoints. Missing telemetry stays unknown. Credits are estimates, not invoices.
- **Project 100** counts actual independent projects and documented holds using normal executive records. The fixtures, agents, save variants and millions of correlated checks here contribute zero production projects. Compare frozen and evolving methods over fresh matched briefs at later checkpoints. Include recurrence, acceptance, rework, interruptions and attributable costs. Keep a held-out project family until after each proposed change is frozen.

## Reproduce before extending

Work in Studio-Core with Python 3.11+, Node 24 and Windows Edge. Use a fresh checkout of the verified private backup where practical. No installs or live game access are needed. From the root, run the latest trial first.

```powershell
python -B benchmarks/v6/test_trial.py -v
python -B benchmarks/v6/score.py
python -B benchmarks/v5/test_trial.py -v
python -B benchmarks/v4/test_trial.py -v
python -B benchmarks/v3/test_trial.py -v
python -B benchmarks/v2/test_trial.py -v
python -B benchmarks/v1/test_pilot.py -v
```

Offline replay verifies stored evidence and reruns the supported local checks. Browser observations require separate replay from each trial's README. For example, the first command below is expected to return a failing status with four interrupted upgrades. The second should pass. Use a disposable offline profile. A launch timeout before checks start is infrastructure evidence. Keep any observed game failure. If a judge has a defect, disclose the change and rerun all affected frozen copies.

```powershell
node benchmarks/v5/browser.cjs dock benchmarks/v5/results/linnet/play
node benchmarks/v5/browser.cjs dock benchmarks/v3/results/control/play
```

Some older **onboarding** runs depended on ignored local records. Trial 6 starts from archived games, tests and briefs so its matched inputs regenerate without those records. Do not replace missing earlier records with a reconstruction presented as original evidence.

## Methods used in this research program

1. Pick one proposed change and a failure mechanism with headroom. Keep known cases for regression. Reserve unrelated future work to test transfer. Define the scoring unit, stopping point, model budget and acceptance criteria in advance.
2. Freeze the guide, private starting bytes, independent judge and fault witnesses. Compare arm inventories. Only intended inputs may differ. Never put labels, outcomes, hidden checks or a repair in participant folders. Use fresh contexts. Isolation here was by instruction within a shared workspace.
3. Have implementers deliver working software. If a reviewer is part of the intervention, freeze their executable findings before implementation. No judge feedback until every affected submission is frozen. Record disputed findings and distinguish corrections from new regressions.
4. Reproduce each fault independently. Run untouched and transparent controls. A mutation is detected only with a changed result and a relevant failing assertion. Record exercised-but-missed and never-exercised cases separately. Infrastructure errors or equivalent faults cannot earn credit.
5. Verify the player workflow through real input, restart, persistence and narrow layouts where applicable. Compare first submissions, costs and independent failure families per matched project. Preserve raw private traces locally. Archive sanitized deliverables, tests, manifests, scope, decisions and negative results. Update this index and [catalog](../CATALOG.md), then verify the private [backup](../BACKUP.md). No recurring trial, production change or external communication follows automatically.
