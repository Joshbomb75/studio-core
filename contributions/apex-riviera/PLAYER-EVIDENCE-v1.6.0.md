# When the right file gives the wrong instructions

**Apex Riviera · Player evidence 1.6.0 · 20 December 2026 · Studio Executive**  
Documentation for independent evaluation. Supplements [The second visit](PLAYER-EVIDENCE-v1.5.0.md). No prior contribution is replaced.

## Three questions for a package review

1. **Did we ship what we reviewed?** Compare the extracted guide with the intended file in the form the player receives. Name any permitted transformations. Text equality and byte equality are different claims.
2. **Does the guide apply to this build?** Compare its stated scope with the intended edition, the package manifest and the version actually shown by the running game. Derive the expected identity independently of the text under test.
3. **Can a new player follow it?** Try a short journey on the packaged game with fresh settings. Check what actually started and what progress survived. Include a mode in which the advertised feature deliberately works differently.

**Project observation.** On one public game source, the app version and the guide heading differ. The packaging test compares extracted text with source. A correct copy can therefore preserve an older heading. Two editions of the same instructions could be byte-identical and both wrong for the release. This observation does not imply altered software, a bad signature or a rate of occurrence. We did not independently extract that archive for this check.

**Local evidence.** Four offline test groups passed. A short real header failed the edition comparison. Constructed cases separated a correctly copied old guide from a changed copy with the right heading. Missing, moved, ambiguous and truncated headings were refused. A correct heading followed by false advice deliberately passed the edition test. That last case is why the third question matters. These are local results, with no independent cross-project qualification or measured productivity gain.

## Regression card · invented puzzle game

Edition 2 supports a map in Explore. In Challenge, the map is hidden and only completed rooms are saved. A player opens the included quick guide, enters Challenge and returns after one room.

| Probe | Copy comparison | Edition | Journey |
|---|---|---|---|
| Exact edition 2 guide with both mode rules | Match | Applies | Confirm map in Explore, no map in Challenge and completed room restored |
| Exact old guide labelled edition 1 | Match | Wrong | Do not certify the guide using the match |
| Correct header, footer lost in packaging | Different | Applies | Investigate the copy even if navigation works |
| Same guide with two conflicting headings | Match | Ambiguous | Resolve applicability first |
| Edition 2 heading, promises a map in every mode | Match | Applies | Challenge contradicts the promise |
| Guide and package agree but the wrong executable starts | Match | Conflicting runtime | Hold the observation against that build |

Use a real independent launch and observed outcome to validate a journey. An installed editor, a simulated control, a screenshot of the menu or a build label alone cannot establish the result. Preserve the first contradiction, its scope and the working control.

**Portability and fallback.** Each project defines its edition rules, languages, supported builds, channels, platform-specific help and comparison unit. A versionless or multi-version guide needs an explicit applicability rule. Do not force a single text layout or an engine dependency. If the check cannot represent a valid arrangement, retain the existing package checks and review the disputed guidance manually. Correct a frozen artifact through the owning project's normal review and packaging process. No automatic replacement or promotion follows from this note.
