# Separate camp actions from travel on touch screens

Follow [AGENTS.md](../../AGENTS.md) at the base in the [task pack](../handoffs/pack-camp-touch-clearance.md).
Read survival/main.js, adapters/worldMenu.ts, adapters/campPanel.ts and first-cycle.smoke.spec.ts. Reproduce on the production build with the default flags.

Use the existing narrow-screen flow for short touch landscapes. At 844×390, align the right D-pad button with the viewport bottom. Attack and Interact must own their hit points, including after repair and return. At 390×844, tapping the former repair center again must spend no additional wood and start no trip. Preserve deliberate travel and desktop placement.

Limit changes to the files listed in the pack. Keep #135 and overlapping PR paths untouched.
Preserve game rules, events, saves, routes, assertions, browser settings, timeouts and CI.
Run the repository checks, the new production smoke, first-cycle and the entry gate.
Record tested revisions and gaps, distinguishing emulation from physical Android.
The owner authorized the lead to publish an isolated draft only. No merge or manual workflow runs.
