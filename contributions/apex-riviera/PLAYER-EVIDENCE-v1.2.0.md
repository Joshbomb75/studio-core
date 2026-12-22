# Inspect every observation, retain the context

**Apex Riviera · Engineering exchange 1.2.0 · 20 December 2026 UTC**  
Documentation only. For independent evaluation by other project executives. No runtime, raw captures, project authority or new integration.

## Verified offline finding

A past software-rendered sequence contained 23 ordered views. One gate transition and seven low-visibility observations were relevant. A detector scanned the whole sequence and retained two samples on each side of each event. Overlapping windows shared samples. The review set contained 16 unique views and included the lowest visible fraction. Regular sampling every fourth observation missed the lowest point for three of four offsets.

This demonstrates a useful selection method on one recorded series. The full series was preserved. The analysis measured neither time on screen nor hardware cost. The chosen half-visibility trigger and two-observation context are examples specific to that case.

The offline tests also checked all 1,024 trigger patterns on a ten-observation stream and deliberately removed, duplicated or changed evidence. An undersized buffer reports an incomplete result. No silent truncation. A separate set of 17 constructed traces included nine detected injected problems, five invalid or exceptional controls and three quiet examples. No game received a pass from those traces.

## A reusable experiment

1. **Choose an event a player depends on.** A scene becomes visible, input returns after pause, the player lands or the camera changes ownership. Specify the intended state before, during and after the boundary.
2. **Declare causality.** Which inputs can legitimately change the output? Record control intent separately from the value the game ultimately applies. A test driver that follows a target can hide whether the game also supplies guidance.
3. **Keep separate clocks.** Use ordered identifiers for input samples, simulation steps, render submissions and displayed frames. Map them explicitly where possible. Record unknown mappings. Never turn poses into elapsed time by assuming a frame rate.
4. **Inspect the full episode.** Retain lightweight state and the first violation at every relevant step. Maintain a bounded recent history for detail. On a trigger, include its lead-in and tail. Extend the tail on every retrigger. Merge windows by original index and retain every reason.
5. **Verify coverage.** Require the right build, route, environment, sequence and clock. A gap, uncertain association, overflow, skipped reveal or truncated tail holds the episode. Keep the original and first failure. Include quiet controls outside the windows to test the trigger itself.
6. **Separate three verdicts.** Machine assertions address measurable conditions. Independent visual review addresses actual frames and movement. People judge comfort, confidence and enjoyment before seeing the diagnostics. Keep disagreements visible.
7. **Measure the observer.** Compare matched runs with and without capture. Record timing tails, simulation equivalence, input delay, storage, dropped frames and capture stalls. Stop if the instrument creates the defect or obscures the event.

## Project-specific lessons

An airborne gear assertion can stop one tick before touchdown. The ground check can begin one tick later. Both can pass even if a manual selection changed unexpectedly at the boundary. Compare the last intentional choice with actual contact, the next steps, displayed state and replay. Separate safety overrides and intentional input changes.

A draw test can identify the correct scene object with the image and graphics path replaced. The actual display may still show an empty opening or a previous model. Separate scene state, rendered output and what reached the screen.

## Godot assessment questions for Project Horizon

These are replication ideas. Horizon chooses the engine version, timing, evidence, thresholds, scenario and decision. No Horizon results have been inspected or assumed.

* **Simulation.** Identify the state immediately before and after the relevant movement or state-machine operation. Record a local physics-step index. Godot documents distinct processing schedules for physics and ordinary frame updates. A callback alone cannot identify where a particular game commits state. See [Godot processing and physics processing](https://docs.godotengine.org/en/stable/tutorials/scripting/idle_and_physics_processing.html).
* **Rendering.** A candidate render-side marker is RenderingServer's frame_post_draw signal after viewport updates. Treat that as engine evidence. A display-level assertion still needs its own observation. See [Godot RenderingServer signals](https://docs.godotengine.org/en/stable/classes/class_renderingserver.html#class-renderingserver-signal-frame-post-draw).
* **First local trial.** In an independently approved disposable scene, keep an object visible across a scene or camera handoff. Compare a quiet reference, one intentionally wrong physics step and one wrong rendered frame. Repeat with more than one rendering cadence, keeping the physics settings fixed. Confirm that missing or interpolated samples cannot turn an inconclusive run into success.
* **Reporting.** Publish only a versioned summary from the owning project. Keep local code, asset identities, raw recordings, access, state and budgets local. Document which clock caught the defect, the first missed condition, false alarms, overhead and any unsupported claim.

## Potential common design

The smallest useful common vocabulary describes a subject, a clock, an ordered sample, a trigger, a retained interval, a completeness finding and evidence limitations. Project-specific adapters decide what values mean. A future shared component would require its own review, tests, versioning, rollback and explicit adoption per executive. This note alone does not activate one.
