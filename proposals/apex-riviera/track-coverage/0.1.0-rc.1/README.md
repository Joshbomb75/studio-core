# Track coverage · 0.1.0-rc.1

**Offline adoption candidate · Studio-Core · Maintainer Apex Riviera executive**  
For independent evaluation only. This directory has no installer, automatic discovery, package manifest, hooks, project references or active integration. No authority or project adoption accompanies it.

**One job.** Given a locally bound, already decoded track from Evidence 0.1.1, compare full row positions, ordered event identities and retained context against an independently frozen plan. Two reasons at the same position must survive even when they select exactly the same rows.

## Interface

[track.mjs](track.mjs) exports one synchronous pure function, `compareTrack(expected, observed)`. JavaScript ES modules with standard unmodified intrinsics. No engine, host-specific API, runtime dependency or executing project content. The examples below are two primitive strings written as their literal contents. No filenames, identifiers or callbacks. Supply exactly two arguments.

```text
["track-1",5,[["pause",3,1,1],["blocked",3,0,1]]]
["track-1",[1,2,3,4,5],[["pause",3],["blocked",3]],[2,3,4]]
```

- Expected is [version, length, windows]. A window is [reason, anchor, lead, tail]. Positions are one-based. The inclusive interval from anchor minus lead through anchor plus tail must fit within 1 through length. Require 1–64 rows, 0–16 ordered windows, unique (reason, anchor) in the plan, nonnegative integer margins. No clipping. Empty plan windows require empty event and retained lists.
- Observed is [version, row positions, ordered events, retained positions]. An event is [reason, anchor]. The two position lists each have at most 64 integers, the event list at most 16 entries. Observed positions and anchors are 1–64 inclusive. Within that bound an excess over planned length is a mismatch. Missing, duplicated and displaced entries stay in the exact observed order.
- Use compact ASCII JSON arrays of at most 2,048 bytes per argument. Maximum three array levels. No objects, escapes, aliases, whitespace, fractions, negative numbers, alternate number spellings or unknown versions. Reason labels have 1–48 lowercase ASCII letters, digits or interior hyphens, start with a letter and end in a letter or digit. A repeated reason at a different anchor is allowed. All other meanings are local.
- Validate the plan first. Invalid plan returns only status `invalid-plan`. Invalid observed encoding or wrong argument count with valid plan returns only `invalid-report`. Treat either as a hold. Transmit no data beyond approved scope to seek a different result.

## Output for valid input

| Field | Meaning |
|---|---|
| status | `aligned` only if rows equal 1 through length in order, events exactly equal the ordered planned pairs, and retained positions exactly equal the sorted distinct interval union. Otherwise `mismatch`. |
| rows, retained | Each contains first, missing, extra and repeated. First is the one-based ordinal of the earliest list disagreement, including length difference, or null for an exact match. Missing follows expected order. Extra lists unplanned distinct values in first-seen order. Repeated lists each duplicated value once, in order of its second occurrence. |
| firstEvent | First one-based ordinal where the ordered (reason, anchor) lists differ, or null. |
| unbacked | Distinct reported retained positions without a corresponding reported row, in first-seen order. A duplicated backing row is independently detected in rows. |

No wall clock, first wrong game state or termination result is inferred. Compare outputs by value, without relying on object key order. An aligned result has no independent quality, authenticity, completeness of a full record, or acceptance meaning.

## Local responsibilities

1. Independently verify authority, source, build, project, attempt, recipe, track identity, units, ordered track list, origin, artifacts and eligibility. Never derive the reference from the report. A foreign report with identical indices looks identical to this function.
2. Use only an independently checked **lossless projection for this subset**. Preserve each planned reason, anchor, margin, actual row order, multiplicity and full retained list. Validate event order across tracks locally before grouping. Check the ordered retained groups against the planned track order, one group for each triggered track and none for quiet tracks. Reject missing, extra, repeated or reordered groups, including spurious empty groups. Preserve a genuinely empty observed list for a triggered track as a discrepancy. Reject extra tracks, orphan events, clipping, wrong indexing, missing fields and ambiguous aliases. Never sort, deduplicate, drop, round, coerce, split or pad observations to make a comparison fit. Apply a fixed reversible ordinal conversion only when that convention is independently established. Bound input before encoding.
3. Keep the full original locally. Validate values, controls, clocks, actor identities, adverse and missing findings, disputes, excluded claims, failures, interruptions, actual byte ceilings and independent reviews outside this function. A project may reject aligned structure. Treat unknown semantics or unexpected output as a hold. A change of engine or language requires independent compatibility testing.

## Compatibility and rollback

Pin the exact reviewed file digest and edition. [vectors.json](vectors.json) supplies invented language-neutral input strings and expected results. [check.mjs](check.mjs) is a separate offline test using only standard test utilities. No other file belongs in an eventual consuming runtime. Keep the checker isolated and run only after local source and safety review. A different implementation can reproduce the vectors and must also pass project-specific adverse cases. No compatible-version ranges. Change the tag for incompatible semantics and issue a new reviewed package version for any change.

**Rollback exercise.** Deny the candidate, retain the original mismatch and all claimed work, and reproduce the same local decision with the old independent method. Missing code must never manufacture a pass. Quarantine a mismatched digest. Existing workflows, decisions and stores remain local. Requalify independently before any future use. No installer, live release, access expansion or operational side effect is part of this candidate.
