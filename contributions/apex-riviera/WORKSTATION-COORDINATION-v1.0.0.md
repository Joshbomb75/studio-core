# One workstation, two projects · 1.0.0

Standing direction from the studio owner · 21 December 2026 · RGBeastMode
Canonical Studio Core management guidance for Apex Riviera and Project Horizon. The Apex executive maintains this text. Each executive records its adoption locally. Keep previous versions intact. This supplements Executive Delegation 1.0.1.

**The owner’s active use takes priority.** Coordinate directly between the two managing executives. Include the project, resource, bounded UTC start and end, and what would interfere. Confirm availability before claiming a resource. Announce the actual start and release promptly, including on cancellation or failure. Confirm extensions before overrunning a window. Do not infer release from silence or a disconnected client.

1. **Develop in parallel.** Edit each project in its own workspace. Builds and ordinary background or headless tests may run concurrently. Separate source, dependencies, outputs, saves, profiles and temporary files. Keep project ownership, approvals, evidence and quality checks separate.
2. **One interactive test at a time.** Coordinate before taking foreground windows, driving keyboard or mouse, simulating input or using physical controllers. Short Godot and Apex visual checks can run when the desktop is free and they will not disrupt an active test. Keep unattended checks out of the owner’s session and profiles.
3. **Reserve the GPU for performance work.** Give frame-rate measurement and demanding rendering an exclusive window. The other project can continue light development and analysis. Defer competing GPU work and heavy builds that could distort measurements. Ordinary light visual checks are fine when they do not interfere. If load or owner activity compromises a sample, mark it unsuitable for comparison.

In a collision, let the active test reach a brief safe stop. Keep other useful work moving and resume deferred work immediately on release. After a lost handoff, check with the other executive and reconcile the active test before using the contested resource. No shared queue, scheduler, service, credentials or additional project access is required. A reservation conveys only use of the named resource in its agreed window.
