# Frozen Brook · trace on the coal road

## Current scope

**Frozen Brook** is an explicit departure from the repaired dais. It uses the selected Adventure hero and the current world. The landing is one tile west of the overturned cart in [regions.json](../src/frontend/src/data/regions.json). The ordinary **Past** action resumes the last Adventure position. Choosing **Frozen Brook** again deliberately travels to the cart approach. Returning commits the current Adventure position, just like a normal visit. No separate character or inventory is created.

The cart retains its existing inspection text. The player can leave without inspecting it. Inspecting does not grant canal knowledge or a new relic. Current event families, graph flags, save format and the independent Adventure entry stay unchanged. To roll back this entry point before integration, retain the upstream camp travel contract without this branch. Keep the original world and Adventure payloads.

## Optional echo for owner review only

Past / Adventure, Trace, F1 in the [signed narrative spine](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/fde7f24fa1e8f6e0a17c0c0029b68921eff0ea26/docs/NARRATIVE_SPINE.md). The cart is evidence of the work behind the fire network. It does not identify a single cause of the disaster.

1. Past. A nearby, deliberate inspection of the overturned cart could let a survivor remember the old haul road. Merely visiting the Brook supplies no evidence of inspection.
2. Present. If the player later chooses to mark a winter crossing, a pair of stakes could show where the road meets the stream. Retain the option to leave it unmarked.
3. Future. A deer could see the stakes and replacement bindings in the reeds. Leave a worn bank and a boot print on the alternate route. Use equally quiet feedback on either route. Neither route changes combat, grants a score or penalizes the deer.

No implementation, receipt reuse, new event or inference is authorized by this proposal. Before implementation decide what evidence may persist, how to distinguish discovery from arrival, and whether the future crossing fits the approved geography. Never upgrade historical trips into inspections. Follow [D7](OWNER_DECISIONS.md#task-09) and the current observation limits.
