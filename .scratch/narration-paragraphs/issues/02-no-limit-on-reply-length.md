# 02: No limit on reply length

**What to build:** The app no longer limits how long the storyteller's reply can be, so long narration is never cut off by the app. No reply limit is sent to the model. The Max output tokens setting is removed from Settings, and any value already saved is ignored. The only ceiling left is the model's context length, which is set in LM Studio. Spec: `.scratch/narration-paragraphs/spec.md`.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Taking a turn sends no reply limit to the model.
- [x] The settings no longer include a reply limit, and Settings doesn't show Max output tokens.
- [x] A reply limit saved before is ignored, and saving settings works as before.
- [x] Settings screen and settings store tests are updated to match, including the one added for the 4,096 default.

## Comments

- Delivered in edd26df, with review fixes in 3d1019b, on the narration branch.
