# P1 combat feedback and timing

Owner assignment in this session. Follow [AGENTS.md](../../AGENTS.md) and the [handoff protocol](../HANDOFF_PROTOCOL.md).

- Characterize the synchronous Adventure combat output, then separate batch decisions and the single scene hitstop clock. Preserve RNG streams, gameplay, balance, existing cues, view registration and public interfaces.
- Limit implementation to presentation coordination, timing, tests and handoff. Preserve the existing order of sound, impact, particles, scenery, combat labels and feature cues. Reduced motion must suppress camera movement without disabling hitstop.
- Compare normal, critical, hurt, kill, block, ordinary and perfect counters, elements, same-output guard priority, cooldown and forced stops. Check absent audio, mute, disabled particles, pause, resume and fresh scenes.
- Run typecheck, check, depcruise, validate:data, check:hygiene, test, build, knip and the Playwright gate in order plus focused regressions. Record the actual checkout, results and gaps in the [pack](../handoffs/pack-p1-combat-feedback.md).
- Local work only. No commit, push, merge, publication, baseline changes or later executor rewrite.
