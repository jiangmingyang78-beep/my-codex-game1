# WebGL 2 pixel lighting and feedback

[Task](../prompts/webgl2-pixel-lighting-feedback.md) · baseSha b4a5887d3ef1648bb33ca14b6e98fd53dc994fe1
Lead branch lab/webgl2-pixel-lighting-feedback. Independent review pending.
Standalone loopback development lab only. No runtime, save, entry, dependency,
flag, budget, workflow or asset changes. No merge or deployment.

## Added paths and line counts

- dev-lab/pixel-lighting.html 62, dev-lab/lab.css 219, dev-lab/lab.js 247
- dev-lab/field.js 128, dev-lab/landscape.js 133, dev-lab/palette.js 80
- dev-lab/renderer.js 180, dev-lab/shaders.js 176
- dev-lab/serve.mjs 22, dev-lab/capture.mjs 198, dev-lab/README.md 106
- docs/prompts/webgl2-pixel-lighting-feedback.md 7
- docs/handoffs/pack-webgl2-pixel-lighting-feedback.md 30

## Local evidence

Windows Node 22.23.5, pnpm 10.26.1, baseSha plus the listed code before commit.
Documentation added after measurement. The same locked dependencies and LF
worktree produced 98 identical production paths and SHA-256s, 4,455,612 bytes.
All three entry files present. No lab markers in dist. Production start rejected.
Knip, check:swc, typecheck, check, validate:data, check:hygiene, depcruise,
depcruise:budget against baseSha, build, check:production, check:bundle,
check:tapes, test:simulation and test passed. Unit 1471/1471. Lab Biome lint passed.
[Capture instructions and measurements](../../dev-lab/README.md) cover
15 local PNGs and 7 frame-interval runs under Chromium SwiftShader.
A separate UI exercise verified pointer input, freeze, pause, solver, format and pan.
See the draft for browser gate results and current automatic CI.
No native hardware, Safari, Linux lab run, independent review or owner acceptance.
