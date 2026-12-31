# Task cards

Order: 0.1 first. Then 0.2 and 0.3 can run at the same time. 0.4 needs 0.2. The M1 cards, 1.1 to 1.6, run one after another.

Each card is one branch and one PR. Paste this to the model. Fill in the card and the full SHA of the `main` commit to start from.

```text
Repository: jiangmingyang78-beep/my-codex-game1. baseSha: <full SHA>.
Read next/AGENTS.md, next/shared/contracts.ts and next/tasks/<card>.md at that SHA.
Implement that card only, in the files it lists.
Authorized: edit those files in your own workspace and run the card's checks.
Not authorized: creating a branch, committing, pushing, opening or updating a PR,
merging, deploying, deleting, or triggering or rerunning CI.
If the card or a contract cannot be followed as written, stop and explain why.
Finish with: files changed, checks run and their real output, checks not run, open questions.
```

To have the model publish its work, replace the two authorization lines with these.

```text
Authorized: edit those files, run the card's checks, create branch work/<card>,
commit, push that branch, and open and update one draft PR for it.
Not authorized: marking it ready, merging, deploying, deleting, or manually
triggering or rerunning CI.
```

Some cards end with **Add to the dispatch prompt**. Paste those lines with the template. A card grants nothing by itself, so they count only when they are in the prompt.

Paste this to a different model for review.

```text
Review <PR or diff> at headSha <full SHA>, baseSha <full SHA>, against next/AGENTS.md
and next/tasks/<card>.md. Read only. Do not edit, commit, push, comment or merge.
Run the card's checks yourself. For each acceptance item answer PASS, FAIL or NOT PROVEN
with a file and line or command output. Then list bugs, edits outside the listed files,
and tests that would still pass if the feature were broken.
```
