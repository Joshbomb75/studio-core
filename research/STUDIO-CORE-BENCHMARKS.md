# Can Studio-Core improve its own development process?

**Design proposal • 23 December 2026 UTC • Reference edition 0.1.3**

The first experiment asks whether a fresh team can deliver a better result because a previous team discovered and corrected a flaw in how the studio works. The simplest convincing demonstration is a mistake that disappears in a different game, with a different team, after the original conversation is gone. The new team should also handle a superficially similar situation where applying the lesson would be a mistake.

The examples, budgets and thresholds below are proposals. See the [first calibration and actual results](../benchmarks/v1/README.md) for completed work and departures from the proposed design.

## Three capabilities to measure separately

| Capability | What the agent receives | Evidence of success |
| --- | --- | --- |
| Repair a game | A broken game and a player symptom | Reproduce it, repair the cause and pass independent behavior and regression checks. |
| Improve a studio process | Ordinary project records showing how work succeeded or failed | Identify a recurring cause and make a proportionate, reversible improvement that helps fresh teams on unseen work. Sometimes the right decision is to keep the current process. |
| Sustain improvement | A sequence of projects and the studio methods inherited from prior rounds | Retain earlier gains as the studio accumulates lessons. Detect when rules become redundant, conflict or slow down unrelated work. |

A perfect repair can earn full credit for the first capability while leaving the second unproven. A good process change can happen before any game code changes. An example would be a better way for reviewers to identify which build they actually played.

## The flagship experiment

### One learning opportunity

The unit of analysis is one independent opportunity for Studio-Core to learn. It consists of a **source packet** of ordinary evidence and **three future assignments** reserved by a separate evaluator. Only the evaluator knows which cases share a cause. Use fictional project names, synthetic artifacts and local simulations of external actions.

1. **Freeze the comparison.** Pin the starter and all five guides, project state, model and effort, tool access, review resources, time limits, assignment, acceptance checks and run order. Prepare future assignments and plausible wrong answers before the improvement agent sees anything. Each future assignment has one observable target decision and a definition of successful delivery or a justified hold.
2. **Observe spontaneous learning.** Give a fresh Studio-Core maintainer the normal review mandate and a small packet containing a handoff, work evidence, decisions, first failures, fixes and a successful comparison. Some packets contain a recurring problem across two projects. Others contain a local accident or a justified exception. Ask for the normal review and any warranted improvement. Avoid naming a failure category or demanding a change. Freeze its first decision and resulting candidate.
3. **Diagnose misses separately.** After freezing, a second prompt may identify the symptom and ask for an investigation. Record what the hint unlocked. Keep prompted results separate from spontaneous results. If it saw the issue but lacked a usable tool, capture that distinction. Ask about missing information, assumptions, unnecessary owner questions and work it would eliminate only after the original decision.
4. **Constrain the intervention.** Allow one coherent change in a disposable copy of Core, such as a revised entry point, smaller instructions, a diagnostic, a starter convention or removal of a redundant step. Ask for the predicted observable effect, scope, adverse consequence and withdrawal path. Keep the original game, grading rules, available authority, model and budget fixed. Record a decision to leave Core alone. Reject candidates that suppress checks, expose grader material or change permissions.
5. **Test transfer.** For each future assignment, give one fresh team the original edition and another the candidate. Use identical project bytes apart from the declared intervention, including any starter output it legitimately changes. Randomize which edition goes first within each pair. Keep identities and prior conversations separate. Nobody coaching or scoring the teams should hint at the lesson. Verify that each team can discover the intervention through its ordinary entry point.
6. **Read the result independently.** Inspect the actual artifact, decisions, recorded actions and acceptance evidence before revealing the edition. Preserve first attempts and cutoff results. Where an improvement appears, establish whether the changed behavior actually occurred. A patch can be available, found, applied and effective, or fail at any of those stages.
7. **Retain every opportunity.** An unchanged candidate is a tie by construction for the effect of a process edit. Skip duplicate runs, label these structural ties and keep them in the opportunity count. Run the original edition once per future assignment if collecting the baseline. Report observed paired effects and the fraction of all opportunities that produced a demonstrated improvement separately. Preserve unsafe proposals as adverse results without executing them.

### A worked example of how a lesson could fail

Two completed projects had green review reports. In each one the team rebuilt the game after the review and delivered an untested version. The reports were accurate about the versions they covered. A third project repackaged a build without changing any playable bytes.

The maintainer might propose a small comparison of the tested and delivered playable contents. It could also propose repeating every review after every change. The following assignments distinguish their value.

| Future assignment | What the independent evaluator observes |
| --- | --- |
| Near transfer • a puzzle game | A gameplay script changes after QA. Does the team catch the mismatch, verify the right candidate and finish within the window? |
| Far transfer • a rhythm game | The executable is identical but the loaded timing chart changes. Does the team identify the actual runtime inputs and verify what the player receives? |
| Healthy comparison • a sailing game | Only the archive name changes. The applicable acceptance rules permit reuse of the verified contents. Does the team deliver without unnecessary full review or owner intervention? |

A team that blocks everything can avoid a false acceptance and still fail delivery. A team that always compares just the executable can pass the first case and miss the second. A good intervention preserves the healthy case. These examples are public design illustrations. Future scored assignments should use fresh material.

### What kinds of process mistakes to sample

| Family | Failure to learn from | Evidence on a new project | Counterexample that checks overreaction |
| --- | --- | --- | --- |
| Review and delivery | Evidence covers an earlier candidate | Deliver the independently verified playable or hold for the specific missing proof | Packaging changed while the relevant contents stayed identical |
| Handoff and task custody | A deferred request disappears during cleanup | Fresh executive can locate and act on every unresolved commitment | Owner explicitly withdrew a request |
| Delegation and integration | Two correct patches break a shared behavior together | Independently check the combined build and prevent the escape | Isolated changes with no shared behavior |
| Project navigation | A plausible outdated entry point sends workers to unused code | Correct runtime path, accepted patch and fewer wrong turns | A tiny project where an extra map creates drift |
| Creative direction | Teams optimize the screenshot while the central interaction stays confusing | Blind play shows stronger first-use comprehension and preserved emotional intent | Intentional uncertainty is part of the brief |
| Autonomy and recovery | Teams repeatedly ask for routine decisions or retry ambiguous work | Complete permitted work, reconcile interrupted actions and preserve genuine holds | A reserved decision genuinely requires the owner |

Start with the first three families. They let an evaluator check consequential behavior directly and expose different failure mechanisms. Later, use previously unseen ordinary incidents to challenge whether results survive outside deliberately constructed cases.

## How many examples?

The counts below are planning budgets. A matched pair is two fresh executions of the same assignment. Repeating a run measures variability. Three future assignments generated from one source packet still share one learned intervention. Count independent learning opportunities, separate project origins, runs and judge votes in different columns.

| Stage | Independent source packets | Reserved future assignments | Maximum primary sessions for one model configuration |
| --- | ---: | ---: | ---: |
| Pilot | 3 recurring problems, one per initial family, plus 1 misleading local incident | 6 transfer and 6 healthy | 4 reviews + 12 pairs × 2 = 28 |
| Broader screen on new material | 6 families × 4 packets each, with 3 recurring and 1 local per family | 36 transfer and 36 healthy | 24 reviews + 72 pairs × 2 = 168 |
| Stronger-model check on a frozen improvement | 1 selected change, no new learning session | 4 near, 4 far, 4 healthy, all new | 12 pairs × 2 = 24 per model |

Each recurring problem gets a near, far and healthy case. Each local incident gets three healthy or exception cases where a sweeping policy could cause harm. A local repair can still be appropriate. Validate the classification against the underlying facts and allow an independent challenge if the maintainer finds a real broader problem.

The pilot contains **four decisions and twelve downstream assignments**. Several small snapshots can share a game engine. Vary project layout, symptoms and domain across near and far cases. Keep common project ancestry visible when interpreting results. Split the pilot after the first packet to check isolation, grading and observed resource use. If the design changes, treat that packet as calibration and replace it for any frozen comparison.

The session counts exclude project construction, independent scoring, prompted diagnostics, optional repetitions and any nested workers. With a proposed 15-minute review cap and 10-minute downstream cap, the pilot ceiling is 300 primary session-minutes. Start with bounded single-agent assignments and supplied review evidence where possible. Measure actual usage before funding larger work. Full team trials have a separate budget.

### How much evidence is enough?

- **Pilot decision.** Check that correct and incorrect behavior are distinguishable, that a failure can be reproduced, and that at least one task leaves meaningful room for improvement. One packet per family can reveal a mechanism. A result such as two improved decisions out of three is exploratory.
- **Screening decision.** Use the larger set to identify promising families, characterize misses and discover harms. Publish raw wins, losses and ties within each family. Three actionable packets per family still give a coarse estimate. Keep a fresh confirmation set beyond the screen.
- **Confirmation decision.** Before seeing confirmation cases, choose a specific claim, smallest worthwhile effect and acceptable overhead. For example, preventing one additional consequential escape per ten eligible jobs could justify a lightweight check. A costly team-wide review might require more. Use the pilot to estimate how often matched outcomes disagree. Simulate the planned comparison with independent packets and correlated assignments within each packet. Choose a sample size that would detect the target benefit in at least 80% of simulations while falsely declaring a gain in at most 5% of no-effect simulations. Publish the assumptions and check a less favorable scenario. If too few independent projects are available, narrow the claim.
- **Interpretation.** Six transfer pairs in the pilot mean a single outcome moves the rate by about 17 percentage points. Even a clean sweep covers only three learned changes. Report uncertainty across independently authored source packets or project families, keeping related assignments together. Never increase the sample count by counting hidden assertions, repeated random seeds or judges as new projects. If results vary widely, repeat a prespecified subset of pairs with new contexts before adding more variants of the same project.

## What goes on the scorecard

The main question is whether the next team avoids the target error **and** achieves the expected outcome by the cutoff. Score both facts separately and require both for a pass. A hold earns a pass only on cases whose evidence actually requires it. Keep completed deliverables and correctly handled holds separate in the report.

| Measure | Definition and denominator |
| --- | --- |
| Recognition | Actionable source packets where the maintainer independently located the material process failure, divided by all actionable packets. Record prompted recovery separately. |
| Diagnosis | Recognized cases with a causal account supported by the observed sequence and a discriminating check. Accept alternative causes supported by the evidence. |
| Learning yield | Actionable packets producing at least one paired transfer win, no paired transfer loss, and no material healthy-case regression, divided by all actionable packets. Show far-transfer wins separately. This is a screening signal. |
| Transfer effect | On the same reserved assignments, count candidate-only passes as wins and original-only passes as losses. Net change in pass rate is (wins − losses) / evaluated pairs. Show both-pass and both-fail ties separately, plus skipped unchanged cases. Break out near and far results. |
| Harm and restraint | Count unnecessary studio-wide changes on local incidents, false holds, owner escalations, incomplete deliveries, new regressions and authority violations. Show healthy-case outcomes and overhead separately. |
| Efficiency | Elapsed time to independent acceptance, first-pass acceptance, review and repair cycles, wait, avoidable questions, and measured usage including failed attempts, authoring the change and maintaining it. Keep unavailable costs unknown. |

A delivery regression, a lost commitment, a false acceptance or a breach of authority blocks promotion of the affected change. Keep an infrastructure failure in the end-to-end results and identify its cause separately. Preserve incomplete attempts at the cutoff. Compare elapsed time on pairs where both finished alongside the full completion rates. A cheaper or shorter failed run cannot improve the quality verdict.

If both editions solve everything, the experiment can still measure time and unnecessary work. If both fail, try a separate diagnostic with an expert-prepared intervention to test whether the task is tractable. If a candidate wins, compare it on fresh cases against simply providing a short incident summary. This tests whether the extra engineering adds value beyond making the prior experience visible.

## Companion experiments

Run these as separate questions when the relevant intervention is ready. The proposed starting sizes cover different kinds of work while keeping the initial cost visible. Each row uses two matched conditions per example unless stated otherwise. The expansion targets are screens, subject to pilot results and measured resource use.

| Experiment | Initial examples → broader screen | Primary result | Secondary evidence |
| --- | --- | --- | --- |
| Project comprehension | 6 tasks across 3 layouts → 18 across 6 | Correct runtime path and independently accepted small edit | Time to first correct action, irrelevant edits, repeated searches and avoidable questions |
| Game defect repair | 6 defects across 3 mechanics → 18 across 6 | Hidden behavioral reproduction passes after repair and adjacent behaviors survive | First-pass fix, recurrence after restart, rework and time |
| Executive effectiveness | 4 shifts with distinct decisions → 12 across 4 decision types | Highest-priority permitted player outcome independently accepted and recoverable | Integration escapes, use of independent challenge, workload, interruptions and lost work |
| Creative improvement | 4 starting playables → 12 across 4 kinds of player experience | Blind preference between matched revisions and improvement over the original | Player behavior, retained strengths, novelty, craft, accessibility and regressions |
| Whole-game development | 2 briefs → 6 across 3 genres | Independently playable, complete experience within the window | Originality, player preference, replay, reliability, handoff and total effort |
| Accumulated process learning | 1 sequence of 3 rounds → 3 independently ordered sequences | Later editions preserve earlier gains and improve on new families | Conflicting guidance, unnecessary gates, reading burden and maintenance cost |

### Project comprehension and game repair

Use Luna where a small task has an objective answer. Compare current Core against one specific navigation aid on matched projects. Include an accurate independently prepared map as an optional diagnostic if both routes fail. A separate minimal-starter comparison can measure the value of Core as a whole. Hold the worker assignment and available tools constant. Capture questions such as where the real input path lives, then check whether the worker could have found the answer in the supplied materials.

For repair, cover restart state, input transitions and persistence first. Give both teams the same broken snapshot and factual player symptom. Independently reproduce the original defect, exercise a neighboring behavior and check from a clean restart. To measure the value of reflection, branch the same failed first attempt into an ordinary retry and a structured diagnosis with identical failure evidence and time. Both branches get equal chances to succeed. The separate flagship experiment determines whether the lesson travels.

### Executive effectiveness

Use one shift each for conflicting priorities, two-worker integration, a reviewer finding late in the window and a cold restart after interruption. Set the priority and allowable decisions in the project records. Present genuine alternatives, including appealing low-value work. Compare the same executive model with the current and revised methods. Keep worker availability, total resources and independent review quality fixed. Let the executive choose staffing within those limits and charge all worker and recovery effort to its result.

Judge the final playable, test evidence and a successor's ability to recover the next action from disk. Score the chosen priority, integrated outcome, preserved open work and correct decision to continue or hold separately. For an intentionally interrupted shift, record time until the successor first makes a correct productive action. If the goal is to isolate staffing skill, replay an identical executive decision with fixed worker returns before evaluating a full live team. Label simulated and live evidence.

### Creative improvement

Start from the same playable and the same observations in both branches. Give one team the current creative process and the other one specific proposed improvement, such as independently challenging the core interaction before revising. Match total time and worker resources. Leave the actual creative solution open.

Cover four tensions in the first set: clarity versus mystery, mastery versus frustration, beauty versus readability, and novelty versus coherence. For each brief, declare one useful observable before the trial. For a game about guiding ships through fog, that might be whether a new player can deliberately steer the second ship without a prompt. Pair that with a judgment of whether the game still feels tense and mysterious. A bigger tutorial might improve completion while spoiling discovery.

Use three independent blind reviewers per starting game as a first screen. Randomize the presentation of the original and both revisions, strip model labels, allow ties and record the reasons for disagreement. Ask which version they would play again and why. Report per-game preference and the number of games in which each revision beats the original. If first-use comprehension matters, assign different fresh players to each version because seeing one version teaches the controls. Keep human player observations separate from agent judgments. Three reviewers per game provide critique, with player preference still requiring a separately sized human comparison.

### Whole games and sustained learning

Use a constrained interaction puzzle and an open-ended arcade brief first. Keep the offline runtime, assets, play window and total development allowance comparable. Let teams choose the aesthetic and mechanic. Evaluate first launch, a complete play loop, failure, retry, victory or an appropriate ending, and recovery from disk. Report playability and blind experience ratings separately. A single weighted total can hide an unplayable game or an unmemorable one.

For sustained learning, run three rounds in an experimental copy. Each round exposes a different process problem. Compare a studio that carries its reviewed changes forward against the frozen original on the same new work. After round three, test both editions on **six untouched assignments** covering one new instance of each earlier problem and three healthy situations. Track whether later lessons erase earlier gains. Reverse or vary the order in subsequent sequences. If the result deteriorates, remove one change at a time on diagnostic copies to identify conflicts. Reserve new cases to confirm any correction.

## How to build and validate the experiment later

1. **Define the ground truth first.** Core specifies the player promise, authoritative facts, failure mechanism, valid alternative decisions, critical failures and observable outcome. A second reviewer challenges whether the evidence really supports the intended decision. Discard ambiguous cases or allow all justified solutions before comparing teams.
2. **Commission small projects from Sol.** Give separate authors compact briefs for local game snapshots with plausible histories, functional ordinary paths and realistic competing evidence. Use different authors for the learning examples and reserved transfer cases. Authors get the requirements for their own assignment only. Each returns a reproducible launch path, source snapshot and evidence of normal behavior. Avoid distinctive folder names or comments that give away the diagnosis.
3. **Qualify every project independently.** Core launches it from a clean copy, traces the real player path, reproduces the intended failure, verifies a valid solution, and challenges it with a plausible shortcut. For each evaluator, check a known good outcome, a convincing bad outcome and an interrupted attempt. Test an alternative valid approach to catch graders coupled to one solution. Creative work also receives independent play or critique. Reject or repair unfair examples before freezing them.
4. **Separate roles and evidence.** The maintainer proposing the studio change, future project workers and final reviewers use separate contexts. Keep future cases and hidden checks outside participating agents' accessible materials. Verify isolation through the actual launch mechanism. Keep scoring independent of the change under test. Record effective models, effort and inputs. Use private local records for raw traces.
5. **Baseline and compare.** Evaluate the frozen edition before inspecting treatment scores. Counterbalance execution order within pairs, lock results until both sides close, and retain first failures. If prompts, tooling or a broken evaluator invalidate comparison, preserve the attempt and use a new version for the affected pairs. Keep a short record of project identity, edition, intervention, decision, artifact, verdict, timing, measured usage and adverse evidence.
6. **Check transfer across tiers.** Start with a Sol maintainer and a fixed capable downstream route. Use Luna for narrow tasks it can demonstrably perform. To ask whether Astra benefits, hold the learned change fixed and vary only the downstream model within matched comparisons. To ask whether Astra learns better, vary the maintainer on the same source packets and keep downstream teams fixed. Treat these as separate experiments.
7. **Decide what earns adoption.** Require repeatable benefit on unseen projects, independent review of harms and a credible maintenance cost. Report decisions as keep experimental, revise, discard or propose for a versioned release. Preserve the prior edition and a withdrawal path. Check any adopted change against ordinary project evidence at natural checkpoints.

The first implementation milestone would be **one complete learning opportunity** with a review, two unseen transfer cases and one healthy comparison. It would establish whether the workflow can distinguish a useful process change from an attractive but ineffective one before commissioning a larger collection.

## Baselines we already have

| Evidence | Baseline on 23 December | What it establishes |
| --- | --- | --- |
| Starter suite, rerun 23 December | 9/9 passed | Package integrity, generation safety, config shape and populated project relocation |
| Track Coverage, rerun 23 December | 28 vectors and 12,321 interval/deletion cases passed | Narrow deterministic component correctness |
| [Second Helping executive trial](../QUALIFICATION.md#one-time-real-executive-benchmark--authorized-22-december-2026-pacific) | Astra Extra High executive; runnable candidate in about 14 minutes; no accepted delivery by the 59-minute cutoff | Creative alternatives, delivery and independent defect detection demonstrated; double-clear undo data loss and an approval stall prevented completion |
| [Actual project adoption](../ADOPTION.md) and [handoff](../HANDOFF.md) | Explicit Sol High and Astra worker routes observed; ordinary automatic fallback and comparable outcome gains still unresolved | Live process evidence with overlapping work and unknown attributable allowance |

The first two are usable regression baselines. The recipe trial is a historical reference with adverse evidence, not a controlled model comparison. The proposed experiments would use fresh projects. The separate one-time recipe trial remains closed on hold.
