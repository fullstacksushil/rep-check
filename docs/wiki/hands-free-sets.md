# Hands-free sets

- 2026-12-11: The owner reported three frictions on the live screen: having to tap Record after Start, rest not starting when a set ends, and no way back to home from the live screen.
- 2026-12-11: Decided: recording starts once a person is in view for about 1 s, then a 3 s countdown. A graded planned set stops by itself about 1 s after the target reps are reached. Rest starts on the result screen as soon as a set ends. Home always works and cancels a recording in progress. Cause of the missing Home: the button was disabled during countdown and recording. Implementation pending review; commit to be cited once made.
- 2026-12-11: A follow-up change (commit to be cited once made) did four things:
  - The stats panel is drawn live on the camera screen while recording, re-analysed every 250 ms. It is unmirrored on the front camera so the text reads correctly.
  - The recording is the clean camera stream; the panel and coach lines are drawn only at playback/export.
  - A height setting feeds cm distances.
  - Rest no longer starts after a 0-rep set.
  Re-analysing the whole set 4× a second measured ~23 ms per call on a laptop at the 90 s cap. If phones stutter, the planned upgrade is to analyse only the tail.
