# Exercise data

- 2026-12-11: The owner pointed to an "open gym GitHub" with exercise data. Chosen: `yuhonas/free-exercise-db` (Unlicense, 880 exercises, photos and instructions), pinned to commit `1932bd8` via jsDelivr. As of `fullstacksushil/rep-check@77ab2aa`.
- 2026-12-11: Form checks exist only for squat, deadlift, push-up, curl, overhead press and pull-up. The dataset has no motion data, so each check is hand-written rules. Other exercises are log-only. Names map to checks by regex (`formKey` in store.js). As of `fullstacksushil/rep-check@77ab2aa`.
- 2026-12-11: Offered, not yet accepted: rep counting (no grading) for any exercise using whichever joint moves most. About 30 minutes.
- 2026-12-11: `<datalist>` suggestions did not show on the owner's phone; replaced with a custom list. As of `fullstacksushil/rep-check@798dc05`.
