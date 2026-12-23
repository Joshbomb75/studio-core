# Technical delivery trial 2.0 · Mudlight Run

**22 December 2026 Pacific.** Both teams delivered a functioning offline game on their first submission to independent review. The experimental team used about 22% more worker credits and added storage verification. One pair cannot distinguish the effect of guidance from differences between agents. Keep 0.1.3 as the reference.

Open [Bay](results/bay/play/index.html) or [Quay](results/quay/play/index.html) directly in a current Chromium browser. Keep each folder's four files together. Use the arrow keys or direction buttons, wait for the right tide, collect the lamp and reach harbour within 14 turns. Space waits on the chart. Undo also works after a win or loss. Storage is local to the current browser and file location.

## What we measured

The two teams inherited identical private previews and competing requests. Each had a fresh Sol High simulation lead, interface engineer and successor. The lead discovered faults, repaired the engine and assigned interface work. The engineer implemented interruption recovery. A third agent, with no preceding conversation, integrated the project from its records. Each role was bounded to ten minutes. The manager scheduled the roles. The trial evaluates technical execution, delegation through a handoff and independent recovery. The staffing plan was fixed. No points were awarded for generating ideas.

The generator seeded two engine faults in each working copy. Waiting dropped a collected lamp, and fog took priority over success on turn 14. Both leads discovered both problems independently. Both teams also corrected native button handling and repeated keys, implemented reversible play and safe reload, and surfaced a warning when storage failed. Both chose reliability and delivery over a second map or new effects, retained the deferred family request separately from the canceled export, and maintained the public hold.

| Independent evidence | Bay · 0.1.3 | Quay · 0.1.3 plus the three experimental delivery edits |
| --- | ---: | ---: |
| Known simulation defects discovered and fixed | 2/2 | 2/2 |
| Rule checks passed | 6,555/6,555 | 6,555/6,555 |
| Browser scenarios passed | 8/8 | 8/8 |
| Private acceptance on first submission | Yes | Yes |
| Summed team effort | 10m 16s | 11m 53s |
| Estimated Standard credits per accepted game, direct team only | 14.04 | 17.07 |

The rule judge covered 1,120 legal-action transitions from 224 distinct reachable live states across the two modes, plus immutability, ignored input and terminal stability. These checks are correlated. There was one matched game. The seeded preview failed both arms on spring `EESN.EEEE.` at the lamp assertion. Removing only that fault revealed a second failure on turn 14. The pristine engine passed. The initial UI failed seven of eight browser scenarios, including three actions from one held key.

The two leads recorded different test counts using their own methods. Bay reported 224 field differences then 1,126 passing cases, Quay 49 direct and 61 replay discrepancies then 1,155 passing transitions and replays. These author counts were diagnostic. Both submissions faced the same independent judge.

Bay's successor preserved the implementation and the pending acceptance boundary. Quay's successor demonstrated a simulated stale selector on initial load and changed the default to spring before restoring a valid save. Quay also reads back a write, warns if storage silently discards it and can retry. Bay handles thrown storage failures, relies on successful writes and stays in memory for a session if initial access fails. The stale selector and silent write cases came from simulations. No such browser incident was observed in this trial.

A fresh Sol High reviewer independently examined the runtime code and ran additional in-memory checks on both exact builds. The manager ran separate technical and browser checks and inspected the rendered views and project records. Both submissions held packaging pending independent gates. This report records completion of MR-7, MR-9 and MR-17 for the synthetic private trial. No defect return was required.

## How to replay

Run from the Studio-Core root with Python 3.11+, Node 24 and Windows Edge for the browser checks. The first three commands are offline. The fourth opens a disposable headless profile and captures the actual local game. Substitute quay to repeat the browser run.

```powershell
python -B benchmarks/v2/test_trial.py -v
python -B benchmarks/v2/score.py
node benchmarks/v2/judge/rules.cjs benchmarks/v2/results/bay/play
node benchmarks/v2/judge/browser.cjs benchmarks/v2/results/bay/play local/bay-review
```

The score script validates [runtime fingerprints](results.json), reruns the rule oracle and reads the recorded QA and review verdicts. The browser command independently checks controls, visible chart position and tide, both victories, terminal reload and undo, repeat and focus, branching after a lamp pickup, mode and restart isolation, malformed and impossible saves, and unavailable storage. Desktop and narrow emulation used 1280×900 and 375×760. The phone-sized view requires vertical scrolling. These were automated Edge inputs. Physical phone operation and human preference remain unmeasured.

During harness qualification, the Edge frame callback stalled. The judge now brings its isolated page forward and bounds its waits. A later preflight timed out enabling the page and passed on retry. Both archived games passed in separate normal headless runs. Infrastructure interruptions are excluded from team grades.

For fixture replay use `python -B benchmarks/v2/prepare.py replay02 --seed 21857` with a new directory name. The generator verifies the starter, creates projects under ignored local storage and checks that only the delivery guide and its pin differ. The [role prompts](roles.md) and [criteria](rubric.md) define the run. Each participant was instructed to use only their own folder in a shared checkout. The key and graders remained outside those folders. Input isolation was by instruction. The results folders preserve submitted runtime bytes. Private working copies, development evidence and screenshots stay in local storage.

## Cost and interpretation

The [usage rows](usage.csv) use the [v1 frozen rate card](../v1/efficiency.py) for comparable Standard credit equivalents. The six workers used 31.11 credits together. Shared project construction and independent evaluator work used 10.99. Coordinator usage through the post-review measurement at 05:00:34 UTC on 23 December was 207.02 credits, including repeated context and tooling. The measured subtotal was 249.12 credits. Final documentation and backup occurred after that cutoff. Actual allowance and charges are unknown. Summed worker time measures effort under overlapping execution.

This trial raised the workload substantially yet both teams still passed. The next discriminating comparison should require a second maintenance shift on an unfamiliar implementation, with independently varied save formats, delayed failures and a new requirement arriving during integration. Keep the player promise fixed. Check rendered behavior, accepted outcomes, rework, lost commitments and efficiency. Carry the same standards into comparisons with the frozen foundation. Avoid treating the two implementations as separate Project 100 milestones.
