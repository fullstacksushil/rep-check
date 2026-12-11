# Reference site

- 2026-12-11: The owner uses arshmankhalid.com/claude-workout as the visual reference, plus a 7-prompt Instagram carousel (god of prompt) describing its pipeline: track body, measure every rep, grade out of 100, draw the coach on the video, a ghost of a perfect rep, a one-page coach report.
- 2026-12-11: Gaps against that reference, as of `fullstacksushil/rep-check@798dc05`: no height-based real distances, no joint angle labels or green/red limbs on the video, no bar path, no ghost rep, no coach report, video is 1080×1920 not 1080×1350, and no "strong points" in the result. The stats panel (see [hands-free-sets](hands-free-sets.md) for flow) already covers per-rep scores, speed, checks and a cue.
- 2026-12-11: The owner expects the stats panel live on the camera screen while recording, not only on the result video (screenshot of the reference's curl panel: phase pills, rep score cards, height-vs-shoulder graph with speed bars, live speed in m/s, live angles, checks "waiting", cue bar). As of `fullstacksushil/rep-check@798dc05` the panel is drawn only on the result screen. Queued after the hands-free change.
- 2026-12-11: Coach lines, ghost rep and real distances were added in analyze.js and panel.js (`fullstacksushil/rep-check@7360f6a`). Decisions taken by the implementing agent, not the owner:
  - Ghost = the best-scoring rep, time-warped onto each rep, no scaling. Anchors: ankle for squat/deadlift/push-up, wrist for pull-up, hip for curl/press.
  - Distances come from height × 0.88 over the median nose-to-ankle pixels. This is a rough side-view ratio; without a height the cm fields stay empty.
  - Angle labels go only on true joints (knee, hip, elbow).
  - The gap marker can appear on a rep that scored 100, because it compares the rep to the ghost, not to the checks.
  - With a height, the gap marker goes on whichever joint is furthest off in pixels. On a squat that can be an arm joint; a filter to leg joints only for squat/deadlift was offered, not applied.
