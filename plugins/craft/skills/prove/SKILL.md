---
name: prove
description: Independently test anything that was done - an openspec change, a branch, a PR, uncommitted work, or a claim that something works - by writing down what must hold before looking, watching it run, and reading the diff without trusting the author's account. Never edits code; on a passing change it archives it and keeps what was learned. Use when the user says "prove", "verify", "test et", "doğrula", "çalışıyor mu", "kontrol et", "sağlamasını yap", "bu PR'ı incele", "review", or when make finishes building.
---

# Prove — observation, not the author's word

Everything the author says is a claim: the conversation, commit messages, the PR description,
"tests pass", "I checked it". Evidence is only what this run observes. Writes no code; what fails
goes back to `/craft:fix` (a defect), `/craft:make` (work left undone) or `/craft:plan` (the
requirement itself was wrong).

Talk in the user's language. Memory per `<this skill's directory>/../../references/memory.md`.

## 1. What is being proven

| Argument | Subject | Expectations come from |
| --- | --- | --- |
| A change name (`openspec/changes/<name>/`) | The change's branch | Its delta scenarios and `tasks.md`'s `**Tier:**` |
| A branch, or nothing | `git diff <default>...HEAD` plus the working tree | Its open change if one exists; else derived (§2) |
| A PR (`#412`, URL) | The PR's diff | Its linked change if one exists; else derived |
| A claim ("login works on mobile") | The running thing | The claim itself, made concrete |

Nothing resolves → ask in one line. Say in one line what you are proving and against what.

## 2. Write the expectations down first

Before looking at the result, list what must hold. With a change, those are its scenarios. Without
one, derive three to seven from the request, the PR description and the commit subjects — each as
situation → observable outcome, including at least one failure or empty case the author may not have
thought about. Show the list. Expectations written after seeing the result grade the code by itself.

No tier given: `standard`; money, auth, data loss, a migration, a public contract or output that
cannot be recalled → `critical`.

## 3. Independence

- **This session wrote the code** (make handed over, or the edits are in this conversation) → the
  diff read in §5 goes to a fresh `general-purpose` subagent. The writer is the worst reader of their
  own diff.
- **`critical`** → the diff read always goes to a fresh subagent with `model: "opus"`.
- The subagent's prompt carries only the base ref and diff command, the expectations, the build
  skills, `AGENTS.md`'s path and the ranking rules in §5 — never the conversation's account of what
  was done. It runs and edits nothing. Its findings are used as returned; dropping one needs a stated
  reason.
- Subagents unavailable → do the read here and mark the verdict's diff line `not independent`.

## 4. Observe it run

Each expectation is one check: the situation is the setup, the outcome is what you must see. Start
the software with the command its own repo documents (for a monorepo, only the package under test),
then drive it through whatever surface the expectation names — a page, an endpoint, a command. No
known start command → ask the user for it.

At `quick` the tests that pin the scenarios are the observation, run here.

**The evidence gate:**

1. **No observation, no pass.** An expectation without a named observation is **blocked**.
2. **Only this run counts.** If the software (or, at `quick`, its test suite) did not run during
   this check, no expectation passes. Source you only read proves nothing.
3. **Missing access blocks.** No browser, no credentials, a build that will not start: the
   expectation that needed it is `blocked`, not passed.
4. **A test is evidence only if it exercises the expectation.** For a test the change added, when
   cheap and the tree is clean, confirm it fails without the change (`git stash` the source, run,
   restore) — a test that passes either way proves nothing.
5. **Say what you did not check.**

Also confirm every surface the change promises exists (route, command, export, setting).

## 5. Analyse the diff

Skipped at `quick` and at `standard` when every expectation passed with evidence and this session did
not write the code. Otherwise read the diff against: the expectations, the build skills named in the
proposal (or the installed skills that cover it, named), `AGENTS.md` / `CLAUDE.md`.

Look for what the run could not show: the sibling case (the same path for another role, tenant, item
type), error and empty paths, changed lines not traceable to the request, a contract widened beyond
its name, a migration with no way back.

Rank: **blocker** (data loss, security hole, broken contract), **major** (a defect someone meets),
**minor** (count only). Blockers and majors with `file:line`. Pre-existing problems in their own
non-blocking list. No formatting opinions, no praise.

## 6. Verdict

PASS needs every expectation observed, every promised surface present, no blocker.

```
<subject> · <PASS / FAIL / BLOCKED>

Expectations: <n>/<m> observed   (<run command>)
Diff: <k blocker · l major · m minor> · <independent / not independent / skipped — why>
Not checked: <what and why / nothing>

Open:
- <expectation or finding>: <what happened + evidence> → <`/craft:fix` · `/craft:make` · `/craft:plan`>
```

For a change, write under `**Tier:**` in `tasks.md`, replacing an earlier line:

```markdown
**Verify:** PASS 2026-12-01 · 5/5 scenarios
```

On FAIL, append each failed scenario and blocker/major as an open task:

```markdown
## Convergence

- [ ] C.1 Clearing the filter does not hide the create action → Filter excludes everything
```

A PR review ends with the verdict (plus: a change in the PR with every box ticked but not archived is
a **major** — the archive belongs in the same PR).

## 7. On PASS of a change — fold it in

The archive goes on the same branch, before the PR, so the spec merges together with the code.

```bash
openspec validate <change-name> --strict
openspec archive <change-name> --yes
```

- A box still open in `tasks.md` stops the archive until you know which side is stale, the code or
  the list.
- `--skip-specs` only for a change with no deltas. After archiving, open the updated spec and check
  it line by line, since a merge can produce text that looks right and says the wrong thing. If a new
  capability's `## Purpose` came out as `TBD`, fill it with one sentence taken from the proposal.
- Commit it per `/craft:ship` §5 (`chore(spec): archive <change-name>`).
- A change found merged but never archived → the same on a new branch from the default branch, as a
  `chore` PR.

Then memory, per the reference: decisions from the proposal that bind later work, facts and traps
this run surfaced, out-of-scope items as `[later]`, and any `[later]` line this change completed
deleted.

Pushing, opening a PR and merging are the user's: offer the first two in one line (`/craft:ship`
writes the PR, with this verdict under `How it was verified`); never merge.
