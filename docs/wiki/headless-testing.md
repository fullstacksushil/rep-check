# Headless testing

- 2026-12-11: Smoke tests drive headless Chromium over CDP with `--use-fake-device-for-media-stream`. The fake camera has no person in it, so analysis always returns "No person found" and anything gated on detecting a person (e.g. auto-start, see [hands-free-sets](hands-free-sets.md)) cannot be tested this way.
- 2026-12-11: Pitfalls hit: seeding localStorage before the page finishes loading loses the seed (wait ~2.5 s after navigate); `focus()` over CDP does not fire the focus event (dispatch `new Event('focus')`); module pages need ~2-3 s before globals they define exist.
- 2026-12-11: The stats panel is checked by rendering synthetic squats onto a fake video canvas and screenshotting it. Pure logic is covered by `node test.mjs`.
- 2026-12-11: Two subagents ran headless Chromium smoke tests in parallel and collided on debug ports: one agent's CDP client navigated the other's tab. Give each parallel agent its own port range in the brief. To inject a person into the fake camera, a temporary `window.__dbg` hook pushed synthetic frames and was removed before hand-back; /tmp/smoke3/flow.mjs shows the pattern.
