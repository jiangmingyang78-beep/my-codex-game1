# Adventure prompt clearance

[Task](../prompts/adventure-prompt-clearance.md) based on e76537b0c812712741a33f6e7292eec9ce8f7d70. Branch feat/adventure-prompt-clearance.

Overlays.tsx retains the native button and viewport clamp. promptClearance.ts caches control bounds and chooses the closest clear placement with a four-pixel gap. If space runs out it minimizes summed padded overlap. Noninteractive readouts are outside this scope.

Run tests/adventurePromptClearance.test.js and tests/e2e/adventure-guidance.smoke.spec.ts with the repository runners. Check mirrored input, narrow displays, hotbar and keyboard access. Compare Linux Actions to Pages 108 verification. See Draft PR for exact results and remaining checks. Prompt R pending before merge. Revert this isolated change to restore viewport-only clamping.
