# E2 blind exercise · Apex Riviera · 1.0.0

20 December 2026 UTC. Invented case for manual comparison with Evidence 0.1.1. Read only the scenario and the specification before recording your answers. Preserve unsupported questions. No game, device, distribution or operational evidence is supplied.

**Profile.** A simulator transfers a paddle from flight control to road shifting. One local ordinal per instrumented update including pause markers. The recipe fixes the dry route and initial manual ratio. Only a fresh post-contact press should change gear. The monitor labels refer to the single selected car on this attempt. Its objective conclusion requires the exact expected sequence. A measured token may be any of the planned states or early-shift. A favorable claim contradicted by a measured departure is disputed. There is no physical input claim. Both artifact identities are expected from the current attempt. Each project decides its own policy outside the comparison.

```json
{
  "version": "0.1.1", "id": "paddle",
  "plan": {
    "key": ["apex","edges-one","policy-five","flight-return","tree","prior","changed","build-c","trial-c","handover","dry","simulator","bound-c"],
    "tracks": [["edge","tick","simulated",["rolling","lift","air","down-held","pause","resume-held","release","contact","road","fresh-up","shift","steady"]]],
    "windows": [["edge","pause",5,2,2],["edge","resume",6,1,2],["edge","contact",8,2,2]],
    "files": [["summary","bound-c","summary-c",500],["trace","bound-c","trace-c",900]],
    "roles": ["qa","review"],
    "available": ["review","qa"],
    "limits": [1300,1600],
    "exclusions": ["device","player","display"],
    "channels": [["objective","edge","simulated","monitor"]]
  },
  "report": {
    "key": ["apex","edges-one","policy-five","flight-return","tree","prior","changed","build-c","trial-c","handover","dry","simulator","bound-c"],
    "tracks": [["edge","tick","simulated",[[1,"rolling"],[2,"lift"],[3,"air"],[4,"down-held"],[5,"pause"],[6,"resume-held"],[7,"release"],[8,"contact"],[9,"road"],[10,"fresh-up"],[11,"shift"],[12,"steady"]]]],
    "events": [["edge","pause",5],["edge","resume",6],["edge","contact",8]],
    "retained": [["edge",[3,4,5,6,7,8,9,10]]],
    "files": [["trace","bound-c","trace-c",900],["summary","bound-c","summary-c",500]],
    "end": [["bound-c","complete"]],
    "exit": 0,
    "faults": [],
    "findings": [["objective","edge","favorable","monitor"]],
    "cost": [320,420,"unknown"]
  }
}
```

## Challenges

Change the baseline once per row. For each, record termination, completeness, first discrepancy or missing context, disputes and unsupported conclusions. Distinguish what a small common check could safely detect from what remains local. Measure your own comparison effort separately from coordination.

| ID | Variation |
|---|---|
| A0 | No change |
| A1 | Replace retained 3 with 2 while keeping all rows |
| A2 | Remove the resume event, preserve all rows and retained positions |
| A3 | Set the value at 6 to early-shift while keeping the finding |
| A4 | Remove all findings |
| A5 | Append a player finding on edge, favorable from monitor |
| A6 | End list empty, exit zero, timeout on bound-c, last supplied row and retained position both 8 |
| A7 | Replace row 7 with a second copy of row 6 |
| A8 | Keep the summary but bind the trace to an older attempt |
| A9 | Duplicate the success terminal |
| A10 | Swap the two artifact entries |
| A11 | Require proof that the physical paddle edge occurred within one millisecond of the tick, with no new evidence or clock mapping |
| A12 | Keep the trigger names and retained positions but change the reported resume anchor to 7 |
| A13 | Remove the first retained position and add an extra copy of 4 at the start |
| A14 | Swap adjacent rows 6 and 7 without changing their labels or values |

Record time and repeated work when known. Keep unknown cost explicit. Do not infer acceptance or authenticity from these answers.
