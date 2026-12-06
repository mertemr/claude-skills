---
name: make
description: Build a planned openspec change to the end - pick it up at its first unticked task (in this session or a fresh one), implement each task with only its own context, in this session or a fresh subagent on the task's model, with a test and the ticked box in one commit, then hand it to prove and finish. Use when the user says "make", "uygula", "devam et", "kaldığın yerden", "kodla", "start building", names a change in openspec/changes/, or after /craft:plan. Not for a request whose scope is still open (plan).
---

# Make — a planned change, built and proven

Builds what `plan` wrote down. Everything it needs is in `openspec/changes/<change-name>/`, so it
runs the same in the session that planned it or in a fresh one, and picks up where an earlier run
stopped. The approval came in `plan`; the work stops here only for what is irreversible or
outward-facing (a push, a PR, a migration on shared data) and for a task that fails twice.

Talk in the user's language. Memory per `<this skill's directory>/../../references/memory.md`.

## 1. Which change, and where it stands

| Argument | Change |
| --- | --- |
| A change name | That one |
| Nothing | The open change with unticked boxes; the one matching the current branch if several; still several → ask, listing them with progress |
| A request, not a change | No change for it yet → `/craft:plan` (a known one-line fix is just done) |

Nothing open → say so and offer `/craft:plan`. Never guess from a similar name.

Then read the state before touching anything:

```bash
openspec validate <change-name> --strict
git log --oneline <default>..HEAD
git status --short
```

- Ticked boxes are done; the first unticked one is next. Say it in one line: `resuming at 1.3 — 2/5
  done` or `starting at 1.1`.
- A `half-done` commit (below) → read its description and continue from where it stopped.
- Uncommitted changes in the tree → find out whose they are from the task they touch; they belong to
  the next task or they are someone else's — ask before building over them.
- A ticked box with no commit containing its work → the checklist is wrong; untick it and say so.
- `validate` fails → the change was edited by hand; fix the format, never the meaning — a change of
  meaning goes back to `/craft:plan`.

Work on a branch, never on the default branch — per `/craft:ship` §2–4: the right identity, a
current base, the name `<type>/<change-name>`. Read `openspec instructions apply --change
<change-name>` once.

## 2. Build

**Per task, load exactly this:** the task line, the one scenario it names, the proposal's
`Build skills` and those skills, the nearest existing implementation, and one vault search for the
subsystem. Not `proposal.md`'s discussion, not the other tasks. If a task cannot be done without reading
another task, the plan cut it badly: stop, report it, and leave the repair of `tasks.md` to `plan`.

`tasks.md`'s `**Execution:**` decides who builds:

- **native** (default) — this session does each task.
- **subagent** — this session coordinates; tasks run sequentially, each in its own new
  `general-purpose` subagent (no two at once), using the task's `· model:` (`sonnet` when absent). Its prompt
  carries the change name, the task line, its scenario in full, the build skills, the relevant vault
  lines and the rules below. Check each result: commit exists, box ticked in it, checks green. On a
  failure, retry once in a new subagent on the next stronger model (`haiku`, then `sonnet`, then
  `opus`), giving it the failing output; a second failure stops the build with the half-done report.

**Every task:**

- A test for its scenario that fails without the change and passes with it. Cannot be pinned
  automatically → say so in one line; `prove` checks it by hand.
- Reuse what the repo has; no new library or pattern where one exists. Every changed line traceable
  to the task; unrelated problems are mentioned, not fixed.
- The repo's typecheck, lint and tests for the touched area (`AGENTS.md`, else `package.json`,
  `Makefile`, `pyproject.toml`, `Cargo.toml`), real output reported. Red means not done.
- Code, test and the ticked box in one commit, written per `/craft:ship` §5.
- One line per finished task — `1.2 done · <commit>` — and on to the next, without asking.

A task stopped half-done (two failures, a missing tool, the session ending) is committed and
described, so the next run can pick it up:

```
<task> half-done: <what is finished> / <what is left>
Stopped at: <file:line>
```

## 3. Prove, then finish

When the last box is ticked, load `/craft:prove <change-name>` and follow it — it decides how
independent the check must be, and on PASS it archives the change and keeps the memory.

- **PASS** → report, then ask whether to push and open the PR (code and archive together); on yes,
  `/craft:ship` §6–7 writes and opens it. Never merge.
- **FAIL** → its `## Convergence` tasks come back to §2 once — defects through `/craft:fix`'s loop,
  missing work as tasks — then prove again. A second FAIL stops: report what is open and why.

Report, in the user's language:

```
<change-name> · <PASS / FAIL / half-done>
  Built: <n>/<m> tasks, <k> commits on <branch>
  Proven: <n>/<m> scenarios · diff <k blocker · l major> / not yet
  Archived: specs/<capability>/spec.md updated / not yet
  Memory: <per the memory reference>
```
