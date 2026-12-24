# Keep past quick slots reachable during a camp visit

Follow [AGENTS.md](../../AGENTS.md) at the base in the [task pack](../handoffs/pack-past-touch-clearance.md).
Read adapters/worldMenu.ts, game/world/PastAnchorView.ts, game/ui/QuickSlots.tsx, TouchControls.tsx, promptClearance.ts and touch-ergonomics.smoke.spec.ts. Reproduce on the production build with the default flags.

Separate the past visit menu, quick slots and touch groups, including mirrored controls. Check 320×568, 390×844 and 640×360. A physical-coordinate tap on the enabled second slot must reach that slot and keep the visit active. Hold the touch directions, take the cellar blueprint using the live prompt and return deliberately. Preserve standalone controls.

Limit changes to the files listed in the pack. Keep #135 and overlapping PR paths untouched.
Preserve game rules, events, saves, routes, assertions, browser settings, timeouts and CI.
Run the repository checks, the new production smoke, adventure-guidance and touch-ergonomics and the entry gate.
Record tested revisions and gaps, distinguishing emulation from physical Android.
The owner authorized the lead to publish an isolated draft only. No merge or manual workflow runs.
