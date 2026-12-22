# Autonomous delivery, quality and recovery

## A single project source of truth

Use existing authoritative systems wherever possible. A new project's starter has a vision, backlog, state handoff and decision record; these may evolve into a repository issue tracker or durable journal without duplicating them.

Capture owner feedback, bugs, improvements, research and creative ideas promptly, even mid-shift. A durable item has an identity, intended user outcome or problem, status, next decision or action, priority/dependencies as needed, and a disposition when closed. Keep deferred, rejected and superseded ideas recoverable. Record rationale for material prioritization; use judgment rather than rigid scoring. A status reader or dashboard can observe the existing queue read-only and need not participate in the workflow.

## Delivery loop

1. Choose a valuable outcome from the product vision and queue. Retain explicit owner priorities, critical regressions and verification obligations. Identify the smallest convincing increment and meaningful evidence. Reserve capacity for independent QA, review, integration and repair.
2. Give contributors an exact input/base, bounded ownership (one editor per shared surface), brief, evidence contract, constraints, stop/return condition and rollback. Parallelize disjoint work and independent evaluation. Reconcile any drift or uncertain assignment before reuse.
3. Test the risky assumption early. Run cheap discriminating probes and required full checks in the proper order. Compare against a verified unchanged control and try relevant adverse/negative cases. Preserve first failures, including failures of the verifier itself.
4. Integrate through one accountable executive. Use source control, isolated branches or worktrees when helpful, and independent review/QA proportional to the change. Verify actual inputs, full diff, required tests, exact artifact and local permissions. Never grant acceptance from a worker self-report or a mismatched build.
5. Produce a usable result: a verified runnable private build or prototype, representative screenshots/video when the experience matters, and concise guidance that tells Josh what changed and what to try. For software without a GUI, deliver the actual runnable artifact or a representative demonstration. Distinguish private development, authorized playtest, accepted integration, and public/stable release; each has different eligibility.
6. Close or hold the durable item. Record exact result/evidence references, independent verdicts, remaining concerns, known limitations, rollback and next action. Provide one user-facing milestone update that leads with the experience, not Git.

## Integration and delivery are executive work

The normal target for working, independently accepted, authorized private changes is integration into the project's designated development line (or an explicitly accepted isolated prototype). A PR is a review mechanism, not the final product. The executive should close the loop by merging eligible work, withdrawing rejected work, or recording a specific unresolved condition, accountable next action and expected review opportunity. No owner-as-merge-button workflow. Do not merge provisional art, failed candidates, or unapproved phase changes solely to close a PR.

The project must be authorized to perform its routine integration. Use normal, reviewed non-forced source-control operations; protect appropriate checks and rollback. If a project has settings that prevent the authorized executive from completing normal integration, diagnose and propose the smallest safe one-time correction to the relevant authority. Do not bypass rules, impersonate human approval, hide failures, or assume a change to permissions. Keep the owner out of routine code decisions once the authorized setup permits this.

Verify delivery from the user's side: correct artifact/version, exact source association, accessible package or prototype, controls/instructions, necessary tests and relevant evidence. A private build may be delivered without a public release or a production promotion. Never treat this framework as release authorization. Stable/public distribution, spending, access, or other reserved decisions require their own applicable approval. Use the project-specific security and release policy; don't use the owner's approval as a substitute for QA.

## Evidence and release judgment

Check what actually happened, not only that the process completed. Include changed behavior, protected previous behavior, failure paths, independent negative controls and relevant packaged/runtime verification. Distinguish the test harness, model/replay, actual product, rendered/presented behavior, physical devices and human evaluation. Automated evidence cannot alone establish delight, comfort, understanding or real hardware behavior.

Bind significant evidence to exact source, build, scenario, environment, expected and observed results, required artifacts and limitations. A missing or disputed required check stays open. Preserve raw failures and never overwrite them with a successful retry. Reuse qualified evidence only where inputs and obligations genuinely match.

## Sustained work and recovery

Within Josh's authorized work window, use available capacity to progress meaningful outcomes. Keep the current critical path and independent ready alternatives. While waiting on build or review, perform eligible independent creative, engineering or evidence work. Reassess periodically (roughly hourly for long shifts), timebox minor detours, and reallocate after materially failed or accepted work. Finish the original authorized interval unless a genuine wider stop or lack of authorized useful work applies. Never extend the window by implication.

Persist enough at natural checkpoints for a new executive to recover: current source and accepted artifact, open work/attempts and ownership, pending decisions, limits, reservations, first failures, next authorized action and rollback. Uncertain external effects are reconciled without blind retries or duplicate work. A project-wide pause, owner decision, or unavailable permission stays in effect; a narrow dependency hold need not block unrelated authorized work.

Coordinate shared foreground, physical inputs, GPU and quiet measurements with other users/projects. Isolated background work may overlap when it does not interfere. Separate project/source/build/profile state. Josh's use comes first. Confirm reserved starts, releases and extensions directly; silence cannot release an uncertain claim.

## Continuous codebase and context stewardship

Make cleanliness a normal engineering responsibility, not another mandatory ceremony. Touched code and operating instructions should become easier to understand and recover. At natural checkpoints, especially when a plan, feature, or implementation is superseded, distinguish the actual next work from historical evidence. Do not leave obsolete plans in the default executive reading path. Keep the current brief, vision, queue, handoff and actually applicable instructions concise; reference older evidence only when it supports a decision. Shorten prompts and remove redundant instruction copies rather than repeatedly expanding the context an executive must reconstruct.

Before retiring a plan, inventory every outstanding feature request, bug, idea, held experiment and commitment within it; reconcile each with the authoritative queue (existing ID, newly recorded item, or explicit disposition). Preserve material rationale, original evidence and a versioned history reference when useful. Then remove or clearly retire obsolete operative guidance. Retain relevant historical evidence, not a second active queue. A clean current entry point must not cause forgotten work or repeated closed assignments.

Do not be afraid to remove verified dead code, unused assets, superseded tests, or obsolete dependencies. Establish that they really are unused: inspect relevant static and dynamic callers, reflection/registration, data formats and saved state, packaging/export, platform variants, tests, and build/runtime or external dependencies. Test the supported paths and required failure cases, preserve a recoverable source revision, and independently review consequential removals. If a dependency or open commitment is uncertain, narrow the cleanup or defer it with the reason. No speculative sweeping refactor; avoid superficial cosmetic churn. A cleanup's value is clearer, more reliable development, not lines or files removed.

Keep an appropriately versioned repository and verified off-device backups of irreplaceable project work within the owner's authorized storage. Distinguish a local commit from a verified remote backup. Preserve private operations and access boundaries. Routine accepted housekeeping and integration belong to the executive; never turn the owner into an approver of every cleanup.
