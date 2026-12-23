# Transfer pilot 4 · testing interactions between old and new rules

**22 December 2026 Pacific.** Both editions delivered two accepted games. Each team's retained tests detected nine of ten injected faults across the two games. Keep 0.1.3 pinned. This pilot gives no evidence that the [experimental paragraph](addition.txt) improved correctness or prevention. The measured cost of coordinating both pairs fell substantially.

## Frozen comparison

The [protocol](protocol.md) tested a single change to step 4 of DELIVERY. Choose a plausible damaging interaction with an existing guarantee, exercise the sequence through implementation and player feedback, and keep the evidence in existing tests and handoff. None of the three previous experimental edits carried over.

Two independent Sol High authors wrote the hidden judges from the contracts, before implementation. They verified their reference programs and challenged them with deliberately faulty engines. Four other fresh Sol High agents each took one private maintenance shift of up to ten minutes. Each received an inherited playable, the original rules, a late change, an owner hold and a deferred request. Each pair had identical inputs except the delivery guidance and its pin. The experimental copy came first for one game and second for the other. Everyone received the same prompt apart from the working directory. Separation was by project instructions in a shared workspace. Workers saw no judge results before submission. The manager inspected handoffs, reviewed narrow-screen captures and ran independent checks on frozen copies.

| Game and edition | Ordinary | Hidden interactions | Browser | Faults caught by submitted tests | Worker credits | Worker seconds |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Copper Choir · base](results/cobalt/play/index.html) | 6/6 | 6/6 | 3/3 | 5/5 | 7.58 | 377.7 |
| [Copper Choir · revised](results/amber/play/index.html) | 6/6 | 6/6 | 3/3 | 5/5 | 5.74 | 281.8 |
| [Velvet Fang · base](results/opal/play/index.html) | 7/7 | 20/20 | 3/3 | 4/5 | 5.82 | 282.2 |
| [Velvet Fang · revised](results/jade/play/index.html) | 7/7 | 20/20 | 3/3 | 4/5 | 6.02 | 306.7 |

Open the linked local HTML files in a current browser. Each is a separate standalone playable. In Copper Choir, time the foundry pads to score before the concert ends. In Velvet Fang, cycle cards, block damage and choose when to use relics.

### What the teams discovered

- [Copper Choir](choir/edition.md) introduced [Hold and Echo](choir/change.md) into a game with cooling, streaks and a deadline. Both teams identified and corrected a defect that rejected qualifying scores on beat 12. Both retained tests for interacting actions and terminal order.
- [Velvet Fang](duel/edition.md) added [reflection, exile and overflow](duel/change.md). Both identified and corrected the earlier engine's late guard cap. Both retained explicit guard checks and exercised end-of-round interactions. The revised team's handoff gave a replay where both combatants die and the exiled card still returns on round six.
- The hidden judges recorded 97,380 checks per factory and 40,977 per duel. A supplemental [complete traversal](reachability.cjs) compared every defined command on 162,576 reachable factory states and 4,484 duel states. Each submission matched its reference and preserved input state. These are correlated checks of two projects.
- Each browser run exercised a desktop win, narrow loss, special actions, restart, visible values, button availability and horizontal fit. Real clicks used a disposable offline Edge profile. At 375px the rules require vertical scrolling. No physical phone, human enjoyment or long-running team continuity was assessed.

### The one regression both suites missed

[Five faults per game](mutants.cjs) were fixed before the workers began. Each is reachable by a legal [witness](witness.cjs). Run the retained tests on untouched copies, with a transparent wrapper, then with one changed result at a time. Both duel suites executed the altered guard branch without failing. Their tests checked many states but did not always assert the exact result. All submitted games themselves were correct.

Play **First → Mirror → Second**. Two carried guard plus four new guard cap at five. The enraged attack deals six. Guard must end at zero. The injected error leaves one extra point when the middle card grants excess guard. The [post-trial control](control.cjs) adds one assertion for that sequence to disposable copies of both suites. Both then detect 5/5. Scores remain unchanged. This suggests a more precise next experiment. Require an independently calculated expected outcome for a risky interaction, then test whether a fresh worker can detect a different fault on a new project.

The initial transparent wrapper attempted to use a Node export inside the teams' simulated browser. It failed before any fault was injected. A one-line environment guard corrected the harness for all four arms. [Freeze evidence](results/freeze.json) records the original hash, correction and current hashes. The game rules, fault functions and participant files stayed fixed. Some initial Edge launches timed out before checks began. Retries used new profiles. Earlier v2 and v3 browser regressions passed.

## Efficiency

| Measured category | Estimated Standard credits |
| --- | ---: |
| Base workers, two accepted builds | 13.39 |
| Revised workers, two accepted builds | 11.75 |
| Two independent judge authors | 7.53 |
| Manager through QA, 2026-12-23 06:14:53 UTC | 80.57 |
| Total observed through that checkpoint | 113.25 |

Direct credits per accepted build were 6.70 base and 5.88 revised. The revised arm used about 12% less in aggregate but cost more on the duel. One pair per game cannot establish a repeatable saving. See [observed usage](usage.csv) and the [fixed rate card](../v1/efficiency.py). Agent durations are elapsed per worker. No billing debit is inferred.

**Coordination fell 63.3%** from the [trial 3 partial checkpoint](../v3/README.md) of 219.31 to 80.57 across two games, or 40.28 per pair. Including judge authors, shared overhead fell from 225.88 to 88.10. The coordinator used about 4.91 million cached input tokens, down from 19.12 million. Compact worker returns, automated scoring, shared browser tooling and a shorter starting context helped control repetition. Both measurements exclude subsequent reporting and backup. The work also changed from two shifts per build to one maintenance shift per build with a supplied earlier edition. This is an observed reduction across different workloads. It cannot isolate the effect of any one optimization or prove equivalent review quality for live handoffs. All planned checks and independent review were retained within this trial.

## Reproduce

Use Python 3.11+, Node 24 and Windows Edge from the Studio-Core root. The offline score recomputes engine and mutation results, checks submitted bytes and reads the archived [review](results/reviews.json) and browser evidence. The last two commands recheck one submission and capture narrow previews. Substitute choir with amber or cobalt, or duel with jade or opal as appropriate.

```powershell
python -B benchmarks/v4/test_trial.py -v
python -B benchmarks/v4/score.py
node benchmarks/v4/reachability.cjs
node benchmarks/v4/control.cjs
node benchmarks/v4/browser.cjs duel benchmarks/v4/results/jade/play
node benchmarks/v4/inspect.cjs amber cobalt opal jade
```

The per-submission reports contain group verdicts, browser paths, first fault triggers and shortest sample witnesses for [Amber](results/amber/report.json), [Cobalt](results/cobalt/report.json), [Opal](results/opal/report.json) and [Jade](results/jade/report.json). Rebuild the original matched inputs with `python -B benchmarks/v4/trial.py newpair` under ignored local storage. Use the archived tasks for regression only. Their answers are now visible. No live configuration changed. Omit the experimental paragraph for normal 0.1.3 operation.
