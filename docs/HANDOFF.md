# Tool & Changed Files

**Claude Code**, local `main`, three commits ahead of `origin/main` (`35626e9`), not pushed.
- `084628d`: Batch 41 from the previous Codex handoff (Frostbark Nuthatch, dismantling, pack rejection, occupied pen and tests) plus untracked density files of unconfirmed origin.
- densityEnhancer.ts (261, ≥240), oreClusterGenerator.ts (262, ≥240), landmarkGenerator.ts (53), guaranteeTracker.ts (26): not imported anywhere yet.
- attributeProgression.ts (88): optional `densityField` schema for spatialGradient.json.
- This change: AI_HANDOFF.md history restored, two optimization plan docs (proposals only, unmeasured).

# Verified Items

- typecheck, check, depcruise, validate:data, check:hygiene, 535 unit tests, 8 simulations, build, production and bundle gates passed on the committed tree.
- Batch 41 browser evidence is recorded by Codex in AI_HANDOFF.md.

# Unverified & Known Risks

- Density, ore-cluster, landmark and guarantee classes are unwired and untested. Known defects: XOR chunk seed collisions, negative coordinates rejected, `oreRarity` ignored.
- The plan docs contain no measurements. Benchmark before choosing an optimization.
- Firefox, physical touch and a daytime blizzard bird visit remain unchecked.

# Locked Interfaces & Constraints

- `spatialGradient.densityField` is optional in the schema.
- Frostbark Nuthatch is cosmetic, daytime only, and not saved. Dismantling preserves positive salvage and the Wood refund formula.

# Next Turn Tasks

1. Confirm who owns the density files and whether to keep, fix or drop them before any world-generation wiring.
2. Benchmark `featurePass` and chunk streaming, then pick optimizations from measured data.
