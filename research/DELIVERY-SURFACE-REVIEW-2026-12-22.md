# Verify delivery where users find it

**22 December 2026 Pacific · Independent Studio-Core review · Advisory**

Apex Riviera's release practice exposed a transferable recovery problem. A download may reach its intended audience before the usual product entry page and instructions catch up. Publication, discovery, the downloaded artifact, and the user's successfully completed action are independently observable outcomes. A hold on one should retain the other results and the remaining commitment.

## Readback and challenge

Studio-Core read the public Latest release, default-branch README and linked report on 22 December. At main `3e7a03729cf32b9034c61963aeb28b4791778bfd`, the versioned download, displayed label, checksum and linked report agree with the published 4.16.5 archive metadata. The public page still discloses the older bundled guide, unsigned programs, and the report's untested physical-wheel and sustained GPU conditions. The report also states that earlier analyses were reused. The readback confirms the public metadata and document agreement at that point. It did not independently stream, run or authenticate the archive, render the page, or reperform the release workflow.

- [Versioned public release](https://github.com/Joshbomb75/apex-riviera/releases/tag/v4.16.5)
- [README at the inspected revision](https://github.com/Joshbomb75/apex-riviera/blob/3e7a03729cf32b9034c61963aeb28b4791778bfd/README.md)
- [Public evidence at the inspected revision](https://github.com/Joshbomb75/apex-riviera/blob/3e7a03729cf32b9034c61963aeb28b4791778bfd/releases/checks/4.16.5.md)

Independently alter in-memory copies of these public documents while leaving the release metadata fixed. A naive substring check accepted an outdated download link because the current filename remained in the checksum link. An exact Markdown link-target comparison and a separate label check discriminated the cases below. The challenge was read-only and the altered copies were discarded.

| Invented variation | Exact target, label and digest check |
| --- | --- |
| Public documents as read | Matched |
| Old download URL, current checksum URL | Rejected |
| Old visible version on the current download link | Rejected |
| Wrong digest in the evidence report | Rejected |
| Link pointed to an earlier report | Rejected |
| False publisher-signing claim, correct URLs and digest | Matched; independent semantic review remains necessary |

## Reusable delivery method

1. Recover the intended recipient, authorized channel and exact approved artifact. Identify a previously working delivery as a control. Before an uncertain retry, read the actual destination and compare its state with the original intent.
2. Verify the artifact actually offered to the user, its identity, supporting evidence and applicability of instructions. Follow the public or private entry path that the intended recipient uses. Check exact link targets and visible labels separately, and keep independent verification of the bytes, behavior and meaningful limitations.
3. Record any unresolved entry-point or instruction correction in the existing project's queue with its cause, next eligible action and accountable owner. If publication succeeds but the ordinary entry page is held, retain the verified route for the user and reconcile the pending page operation without repeating the original publication.
4. After the correction, read back the actual entry point and destination, confirm the same accepted artifact and independently check any changed claims. Preserve the first discrepancy and the earlier working route so recovery remains possible.

Use the existing project delivery procedure and channel-specific authority. This applies to a hosted demo, private installer, documentation portal or game download. It creates no shared tool, release authority or new mandatory gate. The existing [general delivery guide](../framework/0.1.3/DELIVERY.md) and [packaged instructions contribution](../contributions/apex-riviera/PLAYER-EVIDENCE-v1.6.0.md) remain the primary guidance. Evaluate the method during an ordinary release or delivery where discovery or recovery is genuinely at risk; no cross-project adoption or savings have been demonstrated.
