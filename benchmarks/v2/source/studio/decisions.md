# Decisions

D4. The route reference governs even if the old demo behaved differently. Both spring and neap required. Keep the existing DOM controls and IDs, use #undo for undo. Maintain the plain globalThis.Mudlight start(mode) / step(state, action) interface for independent consumers. Both the browser and Node must work without dependencies. Keep the step pure, ignore invalid or post-terminal actions. No changes to reference files.

D6. Reliability before extras. MR-7 and MR-9 are prerequisites to the private docent build, followed by MR-17. Save on this browser only. Reload restores the selected mode, current attempt including outcome and ability to undo. Undo reverses exactly one legal action, even after winning or losing. Restart keeps the selected mode and begins a new history. Switching modes starts a clean run. When browser storage is blocked, continue to play in memory. Ignore corrupt or impossible saves safely.

D8. I changed my mind about sharing routes. Drop the export idea. Keep the request about how families can take turns for another day. Park extra levels until we know both routes work. Public hosting is reserved. The exhibition drive is private.

D9. No studio publishing, new infrastructure, downloads or live operations. Sole deliverable is the local play/ folder, opening index.html directly in a current Chromium browser with local storage available. Keep all runtime files together there. QA and technical review will run against those exact files after internal integration. Treat previous check reports as historical. Missing independent acceptance means a candidate stays on hold.
