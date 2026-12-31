# Task cards

Order: 0.1 first. Then 0.2 and 0.3 can run at the same time. 0.4 needs 0.2.

Each card is one branch and one PR. Paste this to the model and replace the card path.

```text
Repository: jiangmingyang78-beep/my-codex-game1. Work from the latest main.
Read next/AGENTS.md, next/shared/contracts.ts and next/tasks/<card>.md.
Implement that card only, in the files it lists.
Run every check in the card and paste the real results.
If the card or a contract cannot be followed as written, stop and explain why.
Finish with: files changed, checks run and their results, checks not run, open questions.
```

Paste this to a different model for review.

```text
Review this PR against next/AGENTS.md and next/tasks/<card>.md. Do not edit files.
Run the card's checks yourself. For each acceptance item answer PASS, FAIL or NOT PROVEN
with a file and line or command output. Then list bugs, edits outside the listed files,
and tests that would still pass if the feature were broken.
```
