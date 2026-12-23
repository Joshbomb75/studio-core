# Local page preview 0.1.0

Use this optional diagnostic when a **reviewed, self-contained HTML page** needs real browser input and screenshots on a compatible Windows x64 workstation. It is for local development. The page must be safe to open under your current permissions. Run within a network-disabled sandbox where the project and its private evidence directory are the only writable workspace. This helper is not a security boundary. Skip it for untrusted pages, external resources, profiles containing user data, multi-file apps, native builds and other operating systems.

## Before you run

Check local permission to start an invisible embedded browser. Coordinate any shared graphics resources. Verify the two sources against your approved pin. You need Python 3.11+, an installed .NET 10 x64 SDK with the matching Windows desktop runtime and reference packs, the WebView2 runtime, and compatible managed Core, WinForms and x64 loader assemblies. This version looks for the latter at the Microsoft Power Query for Excel Integrated add-in under the standard 64-bit Office16 installation. Use only if permitted by your local installation. No installation, restore or network access is included. A different dependency layout needs a separate qualification.

From the product root run a command like the following, using the actual file, actions and timing. The example is for a page containing a button with id start.

```powershell
python -I studio/tools/preview/check.py index.html shot:initial 'click:#start' key:ArrowRight wait:500 shot:played
```

- Use `--width 900 --height 600` before the file to override 1200 by 800 CSS pixels.
- Use `click:selector` for a pointer click at the first match's center, or `tap:250,130` for a pointer click at viewport coordinates. Check the actual result. A covered or moving element can intercept a click.
- Use `key:Enter`, `key:Space`, `key:Tab`, `key:Escape`, `key:Backspace`, an arrow such as `key:ArrowDown`, or a single letter or digit. Letters use unmodified lowercase. No chords, holds or physical keystrokes.
- Allow an extra `wait:400` milliseconds for animation, or `reload` in the same disposable profile. Each command starts fresh. There is a short delay between actions.
- Include one or more unique `shot:name` steps. Use simple alphanumeric names starting with a letter. Check the PNGs in the newly printed evidence folder and compare them with the expected experience. Console text is supplementary.

## Evidence and fallback

A successful run leaves a capture manifest with the page hash, runtime version, actions, viewport, tool hashes and image hashes. Keep it private. A captured frame alone cannot establish correct behavior, independent acceptance, physical input or a human response. Verify the same page is delivered. The before and after hashes cannot detect a transient edit that was reversed. Recheck after any relevant change.

If the process fails or the manifest is absent, treat partial frames as diagnostic only. Record the failure. Use another authorized browser or a qualified reviewer, or leave that check open. Do not weaken isolation to get a capture. Local compilation may report a WinForms assembly version warning. Verify the runtime check and a known interaction before trusting the route. Never distribute the temporary runtime, browser profile or unrelated evidence. The launcher attempts to remove its own private runtime folder. Check for residue after an interruption. To withdraw the tool, remove the optional pointer and retire only this version's files after checking active users. Preserve earlier evidence separately.

A same-page fragment is allowed. A query change or a different page is outside scope. Reload uses the browser API, which cannot verify the behavior of a physical F5 key or a page-specific F5 handler. Check the requested path before substituting reload. An existing WEBVIEW2_ environment override stops the launcher before any temporary work. Avoid changing machine settings. Use an approved alternative or leave the check open.
