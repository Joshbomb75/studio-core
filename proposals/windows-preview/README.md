# Local page preview · 0.1.0

**Opt-in diagnostics for one trusted HTML file on a qualified Windows workstation.** A team that has trouble getting visual evidence from a protected browser can use a small WebView2 host for offline pointer, keyboard and reload checks. [Read the operating limits](0.1.0/README.md) before adopting. Ordinary projects have no dependency on this tool.

## When it helps

Independent operators on one Windows host returned usable captures more quickly than operators given a working implementation recipe alone. The cost included extra input and returned command text. Operators still had to inspect pixels, check actions and report broken behavior. Qualification included fragment navigation, unwanted resource and path rejection, failed renders and changes during capture. Changes of file path or query remain out of scope. Existing WebView2 environment overrides cause a refusal before temporary work begins.

A page can respond differently to an embedded browser, a physical key and a browser reload command. No physical F5, live user, screen reader, multi-file game, persistence after closing the browser or other system was qualified here. The tool cannot grant permission, protect against hostile content or sign off a release.

## Adopt at an authorized checkpoint

1. Check for active work and shared resources. Require an approved network-disabled workspace, permission to run an invisible embedded browser and the existing dependencies in the [guide](0.1.0/README.md). Review the actual page source. Use another authorized route or leave the check open when these conditions do not hold.
2. Verify the [manifest](0.1.0/manifest.json) against the catalog pin and each listed file. From the Core root run `python -B proposals/windows-preview/test_preview.py`. This checks local packaging and launch validation without starting a browser.
3. Copy only the three listed files into an unused `studio/tools/preview/` in the receiving project. Recheck their hashes. Record version, manifest pin, intended uses, owner and fallback in the existing project records. Keep the pin with those records. No downloads, dependency changes, profile transfer or edits to a pinned guide.
4. If helpful, use the following local instruction alongside the project's current guidance. Check a reviewed small page with a known interaction and a rejected action before relying on the installation. Inspect actual frames and the returned manifest. Use an independent reviewer where the work requires one.
5. To withdraw, first reconcile all active work. Retire the local instruction and this installation only. Preserve prior sources, first failures and relevant private evidence. Fall back to a qualified protected browser, an authorized reviewer or an explicit open check. Never lower browser or OS protections. Check for private residue after any interrupted attempt.

## Optional local page checks

For trusted self-contained HTML on this Windows machine, if browser tooling is unavailable, a nonactivating WebView2 WinForms host can run in the offline sandbox. The installed .NET 10 SDK's Roslyn csc.dll can use local desktop reference packs and the WebView2 Core, WinForms and loader DLLs in the Office16 Power Query for Excel Integrated add-in bin. Use a fresh private profile, block other URLs and downloads, use CallDevToolsProtocolMethodAsync with Input.dispatchMouseEvent or Input.dispatchKeyEvent and Page.captureScreenshot. Confirm the page hash. Inspect the result. Never weaken permissions or claim human play.

The prepared local helper is in studio/tools/preview. See its README or use python -I studio/tools/preview/check.py --help.
