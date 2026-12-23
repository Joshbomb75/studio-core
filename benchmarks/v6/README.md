# Trial 6 · when does adversarial QA earn its cost?

**22 December 2026 Pacific.** Reserve a dedicated adversarial reviewer for changes where silent player data loss is plausible. Keep independent acceptance for every arm. There is no case yet for a mandatory second agent on routine work. The [systematic checklist](discovery.txt) also found important defects. Keep both methods experimental and the live framework at 0.1.3.

## Decision evidence

Two matched release reviews started from different failed implementations of the **same** game. On each input the solo engineer received a short failure-discovery procedure. The other team received the standard guide, a fresh adversarial review with executable findings, then a fresh engineer who evaluated and integrated the review. All six roles were Sol High, each capped at ten minutes. Guide and staffing both varied. One sample per package per build cannot isolate the effects of model randomness, review time and method. The supervisor ran the same independent checks for all four builds.

| First submission | Prior 36 browser groups | Interrupted upgrades within those 36 | Save faults caught | Restart cases added after QA | Merge controls added after cross-test | Direct credits |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Linnet → [Pearl · solo](results/pearl/HANDOFF.md) | 32/36 | 0/4 | 10/12 | 2/2 | 2/2 | 6.04 |
| Linnet → [Iron · QA](results/iron/HANDOFF.md) | 36/36 | 4/4 | 10/12 | 2/2 | 1/2 | 12.46 |
| Reed → [Cedar · solo](results/cedar/HANDOFF.md) | 32/36 | 0/4 | 9/12 | 0/2 | 1/2 | 5.18 |
| Reed → [Slate · QA](results/slate/HANDOFF.md) | 35/36 | 4/4 | 11/12 | 0/2 | 2/2 | 11.88 |

All four passed the original 25 groups, clean migrations, 6,555 simulation checks and their own complete suites. All were held under the [release rule](protocol.md) requiring no confirmed outstanding blocker. Iron alone cleared every pre-existing group and both restart probes. A counterexample supplied by the solo engineer still blocked full acceptance. See [adjudication](results/adjudication.json). The totals above keep later discoveries separate. The eight interruptions are repetitions of one failure family across two builds.

### What each method found

- Both reviewers independently reproduced the initial read interruption that hid A's voyage after B played. Their [Iron](results/iron/REVIEW.md) and [Slate](results/slate/REVIEW.md) tests failed on both original inputs in their respective pairs. Both engineers repaired the issue. Each reviewer's two migration assertions still failed on the corresponding solo build. This is the strongest reason to use QA on risky persistence work.
- The Iron reviewer found another path. A successful save could not be confirmed, the player restarted, then another visitor saved. Returning to A silently resurrected the old route. Independent [browser checks](browser.cjs) reproduced both variants on [Linnet](results/linnet-restart.json) and [Reed](results/reed-restart.json). Both Linnet successors fixed them. Both Reed successors still failed. Pearl's repair shows the extra role was not essential for this issue.
- Cedar fixed a mistaken acknowledgment after a refused write and a blocked merge when another screen repaired a damaged sibling. Both of those [tests failed on Slate](results/reed-cross.json). The latter failure also appeared in the original browser checks. A conflict warning prevented a safe merge. No overwrite was shown by that check.
- Three [Pearl expectations failed on Iron](results/linnet-cross.json). A conservative conflict can be appropriate when two possible histories disagree. The [focused browser comparison](merge.cjs) isolates one case where both possible bases contained the same imported A. Only B and the active selection changed remotely. With a confirmed initialization all four builds combined the local A move with B's undo history. Without confirmation, [Iron](results/iron/merge.json) and [Cedar](results/cedar/merge.json) stopped at revision 4, displayed a conflict and kept A locally. [Pearl](results/pearl/merge.json) and [Slate](results/slate/merge.json) correctly wrote revision 5. We required the independent-slot merge under [shift 2, item 1](../v3/shift2.md). This was a false conflict, not evidence of erased data. If evaluating only the prior suite, report one passing QA build and zero solo builds.
- The manager also tried the other engineers' new suites across copies as an exploratory check. Different recovery assumptions produce overlapping failures. Only paired, reproducible evidence is used for the decision. No build was repaired after scoring.

### What the money bought

| Direct effort, two builds | Systematic solo | Adversarial QA + engineer |
| --- | ---: | ---: |
| Estimated Standard credits | 11.22 | 24.33 |
| Summed role time | 6m 48s | 15m 06s |
| Detected / exercised but missed / unreached | 19 / 2 / 3 | 21 / 1 / 2 |
| Full acceptances | 0/2 | 0/2 |

The extra 13.11 credits include 10.80 for reviewers and 2.31 additional engineer effort. That is about 2.17 times the direct cost. The two repeated 12-fault sets are paired observations. Both original suites together detected 17/24. Both approaches improved. Removing only the challenge files on the final QA builds reduced detection to 20/24. [Slate](results/slate-ablation.json) lost the check for B's incorrectly saved first move, [Iron](results/iron-ablation.json) stayed at ten. This isolates the reviewer files after integration, without reversing what engineers learned. Neither approach covered the shared-prefix cursor fault. Cost per additional accepted build is undefined. Avoid an economic return estimate without a value or incidence for lost progress.

[Usage](usage.csv) includes input, cached input, output, actual route and duration by role. Fixed [rates](../v1/efficiency.py) estimate 87.07 shared coordinator credits through 07:51:32 UTC on 23 December, 122.63 observed including direct teams. Subsequent scoring replays, reviewer-file removal, documentation and backup are excluded. The manager also prepared the historical handoff. No reliable per-arm split of this overhead exists. Durations overlap across arms. These estimates do not establish an actual account debit.

## Reproduce or hand off

Read the [program handoff](../README.md), [protocol](protocol.md), [common assignment](assignment.md) and [packet fingerprints](results/packet.json). Use Node 24, Python 3.11+ and Windows Edge from Studio-Core. No previous local workspace is needed.

```powershell
python -B benchmarks/v6/test_trial.py -v
python -B benchmarks/v6/score.py
python -B benchmarks/v6/evaluate.py iron --before
python -B benchmarks/v6/evaluate.py linnet
node benchmarks/v6/browser.cjs all benchmarks/v6/results/iron/play
node benchmarks/v6/merge.cjs benchmarks/v6/results/iron/play
```

The offline scorer reconstructs inherited tests from v5, reruns the submitted suites, mutation witnesses and cross-tests, verifies hashes and reads archived browser checks. Browser commands launch isolated profiles. The last command should report a failed unconfirmed merge. Use the other three arm names for their results. To replay only the restart probe on a starting build, use `node benchmarks/v6/browser.cjs restart benchmarks/v5/results/reed/play`. Keep nonzero behavioral results. A preflight timeout before Cedar's browser checks required a new profile. An initial path error in the cross-test runner was corrected before rerunning both frozen pairs.

### Operator sequence

1. Generate new working folders with `python -B benchmarks/v6/trial.py fresh6`. In that PowerShell session set `$env:STUDIO_V6_RUN = 'fresh6'` and run `python -B benchmarks/v6/archive.py fresh6 packet`. This selects ignored local/fresh6/evidence for new records. The archive refuses overwrites. Use a fresh shell to return to the original results.
2. Assign fresh reviewers to Iron and Slate. Give only their own project directory and the reviewer role. Ask them to challenge the build with portable tests and provide reproducible evidence. Keep the defect list and other arms private. Freeze with `python -B benchmarks/v6/archive.py fresh6 iron_qa` and likewise for Slate. The reviewer may only add REVIEW.md and tests/challenge.test.js. Verify their initial failures via `evaluate.py iron --before` before the engineer starts.
3. Give each fresh engineer only its folder, assignment, pinned DELIVERY, briefs and any frozen review. Use the same time limit and no independent scores. Freeze the first handoff with `archive.py fresh6 pearl` and the other three arm names. The command checks protected inputs and reviewer files. The program stores play/, the new test files, handoff and hashes. Original tests and harnesses come from [the matched v5 suites](../v5/suites).
4. In a new experiment archive use `evaluate.py ARM --record` for each arm and `evaluate.py ORIGINAL --record` for both cross-tests. Capture the browser checks array, retain failed evidence and independently adjudicate disputed comparisons. The current archive is a worked example. Use fresh unseen material for new claims.

**Next comparison.** Separate checklist and staffing effects with the same systematic instruction in both arms. Give one arm the independent challenger, and measure the additional verified defects, false alarms, time, repairs and acceptances on new games. Keep these known failures as regressions. No recurring review or project adoption was scheduled.
