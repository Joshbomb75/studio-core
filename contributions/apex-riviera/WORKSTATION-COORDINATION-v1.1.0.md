# One workstation, two projects · 1.1.0

Standing studio direction · 21 December 2026 · RGBeastMode  
Apex Riviera maintains the shared wording. Each executive records adoption in their project. This edition supersedes [1.0.0](WORKSTATION-COORDINATION-v1.0.0.md) for coordination. Keep prior records and existing bookings. The owner’s active use comes first.

## Agree on the shared windows

Near the start of a shift, propose the likely desktop, GPU and sensitive measurement windows together. Name the project, shared resources, interference to avoid and bounded UTC times. Confirm availability directly with the other executive. Adjust for actual tests. Announce actual starts, early or normal releases and cancellations. Negotiate extensions before the end. Flag changed needs before switching resources. After lost context, verify the status of the shared test directly. Silence does not release a claim.

## Which work needs coordination?

| Work | How to proceed |
|---|---|
| Separate editing, analysis, ordinary builds and background tests | Work in parallel. Keep each project’s files, builds, profiles, temporary data, saves and outputs separate. Respect quiet windows. |
| Isolated process-local, browser or headless simulated input | Run concurrently without a booking or individual notices only when the input stays inside the project’s own test process and profile, uses no shared foreground, system input or physical device, and cannot materially affect a confirmed sensitive measurement. Isolate keyboard, mouse and controller automation from the owner and the other project. Coordinate first if isolation is uncertain. |
| Foreground desktop, system input or physical controller | Confirm one interactive test at a time. Keep the owner’s desktop and data undisturbed. Ordinary light visual smoke checks can run in a free window if they do not interfere. |
| Demanding renders and GPU comparisons | Reserve the GPU exclusively. Check actual load. Avoid competing graphics work. |
| Interference-sensitive measurements, including CPU timing | Agree on short quiet windows. Exclude heavy competing CPU builds and tests, GPU workloads and any shared input that would interfere. The other project can continue light coding, analysis and review. |

If a conflict appears, let the active test reach a brief safe stop subject to owner priority. Continue useful independent work and resume on release. Label long endurance runs under ordinary load as such. Record actual overlaps and take a representative quiet comparison when it matters. A noisy sample cannot support an isolated performance claim. Retain failures and repeat only what the evidence requires.

## End of shift

Include a compact coordination summary in the ordinary report using existing records. Compare planned windows with actual starts and releases. Report occupied and unused time where known, messages sent, failed notices and necessary owner interruptions. Separate actual minutes blocked on shared resources from reservation length. Count overlapping elapsed intervals once. Mention delays, cancellations, contention, suspected interference, invalidated or repeated evidence and useful work completed during protected windows. Mark unknowns explicitly. Recommend one practical improvement if the observations warrant it.

Use existing project records. No extra measurement-only runs, shared ledger, scheduler, service, credential or access change. Each project retains its own authority, independent review and release requirements.
