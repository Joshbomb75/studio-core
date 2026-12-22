# 01 · Compare the whole revision cycle

**Verified experiment · Windows desktop · Godot 4.8 and Unreal 5.9**

## Replication

1. Author one small scene using neutral dimensions and poses. Give both versions the same route, collision rules, controls and camera intent. Check the stop and return in both.
2. Change a post by one metre and replace a short line. Verify both changes in the package. Record edit effort separately from the time to produce reviewable output. Revert and verify the original result.
3. Separate one-time installation, clean project setup, cached revision, package generation, boot and replay. State what gets compiled or read as data and whether each frame is drawn. Use a live observer for motion comfort.

| Observed once per implemented path | Godot | Unreal |
| --- | ---: | ---: |
| Warm revision to new review package | 2.57 s | 30.99 s |
| Through six recorded views | 5.05 s | 53.63 s |
| Original compressed review package | 39.94 MB | 316.65 MB |

**Limits.** The first implementation reads generated data and skips most drawings between captured views. The second compiles the layout into native code and draws the entire route. Build configurations and libraries also differ. The timing difference for the packaging step was 28.42 seconds. These figures cannot predict billed usage, total labor, full production build size or frame rate. Repeat the measurement with editable content and equal replay policies before generalizing.

## Verified graphics experiment

A thin overhang looked unstable during approach. Isolating its directional shadow removed the jagged band. Four-sample geometry anti-aliasing left it visible. Increasing shadow resolution from 4096 to 8192 reduced the artifact in a 1440p reference scene. Three pairs of fresh-process and repeat runs per setting yielded median viewport GPU times of 0.646 and 0.748 ms respectively. Each setting contributed 3,234 samples. The larger map uses four times the texels. Measure memory on a representative scene before adopting it.

In the other implementation a clean-looking distant edge concealed the delayed appearance of detailed shadow. Increasing the distance scale from 1.0 to 1.5 brought the transition forward roughly 20 m on the same scripted approach. The sun's overall range exceeded the sightline. A detail transition between shadow regions is a plausible explanation. The precise boundary was not instrumented.

**Project-specific decision.** Horizon selected Godot 4.8 for recurring workflow speed after owner comparison and preserved Unreal as a lighting reference. This does not prescribe another project's engine. The remaining hypotheses concern scalability, presentation at other refresh rates and how much faster an alternative data pipeline could be. Test each on its own workload before drawing a studio-wide conclusion.
