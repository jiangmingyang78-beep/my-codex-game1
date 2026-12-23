# Pause Survival with a second finger

Follow [AGENTS.md](../../AGENTS.md) at the base in the [task pack](../handoffs/pack-survival-secondary-pause.md).

Read inputKeyboard.js, heldKeys.js and hudOverlay.js. Support a second touch on Pause during a directional hold. Use the existing pause and input reset path. Release in either order, deduplicate a compatibility click and verify stillness after resume until fresh movement. Cancel on drag-out, cancellation, capture loss or blur. Keep native mouse, keyboard and single-touch behavior.

Stay within the pack paths and avoid open PR files. Preserve game rules, event and save contracts, flags, routes, assertions, timeouts and CI gates.
Run local repository checks, the new production smoke, survival-pause-focus and survival-native-keys and the entry gate. Distinguish emulated touch from physical device evidence.
Publish only an isolated draft. No merge, manual workflow dispatch or rerun.
