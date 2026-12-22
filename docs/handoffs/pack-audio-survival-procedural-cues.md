# Survival procedural cues

[Task](../prompts/audio-survival-procedural-cues.md) · baseSha `61628f58ae5c4a8565126d88b30aa053b40ec8ce`

Under src/frontend/src, audio/zzfxVoice.ts (42 lines) shares the renderer with
game/audio/zzfx.ts (57) and game/audio/zzfxPresets.ts (205). Survival uses
survival/survivalClips.ts (155) from survival/audio.js (242). Only buffer creation
changed in the player. Voice reservations and note scheduling remain in place.

- src/frontend/survival.html (160) and tools/survival-pcm.mjs (30) clarify provenance.
- tests/survivalClips.test.js (154) replaces tests/survivalPcmDelta.test.js (removed).
- The task (11), this pack (20) and docs/AI_HANDOFF.md (17) track delivery.

Linux x86_64, Node 24.22.3 and pnpm 10.26.1. Gzip level 9 over dist/assets fell
from 1,536,098 to 1,511,083 bytes. Typecheck, check, dependency checks, data,
build, production, budget and focused audio tests passed. See the draft for the
final test matrix, waveform comparison and playback checklist. Independent review
and listening remain pending. No flags, assets, budget or simulation changes.
Restore the baseline code and matching tests together to roll back. The archived
converter still reads individual baseline clips. No merge or deployment.
