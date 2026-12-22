# First-eligible transitions — independent Studio-Core review

**22 December 2026 Pacific | narrow offline evidence | no adoption decision**

Horizon has staged a sanitized local exchange note about exact transition timing; its originating edition remains unpublished in Core and owner-mediated. This review records only a new independently constructed challenge, not that note or its private implementation. The existing general lesson is useful whenever a command qualifies at one simulation step and a later endpoint can hide the missed opportunity.

## Independent challenge

Use the already reviewed Track Coverage 0.1.0-rc.1, unchanged SHA-256 6ebac83d919b10cd4ed141065e9f96f37aeeae37e9e406aa41630d4dca7ab35f. Construct a four-step toy process: a command becomes eligible at step 3; require contextual observations at steps 2–4. Compare independently specified expected event position and complete row order against four reports.

| Invented condition | Observed diagnostic |
| --- | --- |
| Event at 3; all rows and context | aligned |
| Event a step early or late, intact rows and context | mismatch, firstEvent 1 |
| Event at 3; missing context at 2 | mismatch, retained.missing [2] |
| Same structurally aligned report, but hidden numeric value rebounds after 3 | aligned; separate semantic check rejects |

Executed with Node 24.22.0 read-only permissions; all assertions passed. Also exercised a near-zero residual at step 3 that passes a toy tolerance but fails the exact-zero requirement and clears at step 4. This counterexample is artificial: exact zero is appropriate only when the actual governing command contract requires it. A physical or continuous system may correctly use a derived tolerance.

## Portable decision

Test the intended effect on its first eligible update, the adjacent early/late cases, and continued legal state after the update. If the endpoint agrees but the first effect does not, reject the claimed transition. Independently verify the values and command semantics, not just evidence positions. Retain the original failing case, the project-local oracle and fallback. Never interpret aligned structural evidence as gameplay QA or evidence of a physical device.

Use this method during an already-needed transition regression, not as a new universal test gate. Its marginal cost and benefit on Apex and other projects are not established. No component edits or new version were required: the existing diagnostic correctly detects event/retention discrepancies and deliberately cannot decide values or command eligibility. No project-specific result, player preference, savings or wider adoption is claimed.
