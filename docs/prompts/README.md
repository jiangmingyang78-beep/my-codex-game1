# Task prompts

Store one self-contained English prompt per pack at `docs/prompts/<pack>.md`. Use a short, stable, lowercase identifier with hyphens, such as `c0-min`. Reuse the identifier for the work branch, review branch, and handoff.

Start a task with a single instruction such as “Read `docs/prompts/<pack>.md` on main and use baseline SHA `<full commit SHA>`.” Replace both placeholders before dispatch. Read `AGENTS.md` and `docs/OWNER_DECISIONS.md` before starting work.

Include the objective, required reading, permitted files, exclusions, locked interfaces, stop conditions, verification commands, and acceptance criteria. Link to repository evidence so another AI can reproduce the task without chat history or local attachments.

Publish the work and its handoff through a draft PR from `work/<pack>`. Review the specified commit and publish the report on `review/<pack>` under the repository-first protocol in [AGENTS.md](../../AGENTS.md). Keep existing roadmap prompts in place.
