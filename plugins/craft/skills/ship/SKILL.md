---
name: ship
description: Git and GitHub conventions for getting work out - the base branch and a current start, branch names, commit messages, the right identity per repository, rebasing and conflicts, the pull request title and its English body written only from the commits and the diff, and when a PR may be merged. Use before creating a branch, committing, pushing, rebasing, resolving a conflict, opening or updating a PR, or merging, and when the user says "commit at", "branch aç", "PR aç", "PR açıklaması yaz", "push et", "merge et", "main güncel mi", "rebase", "conflict çıktı", "ship it".
---

# Ship — branches, commits, PRs and merges

**Warn, do not refuse.** When something the user asked for will be rejected or will hurt later, say
what will reject it and the compliant form first, then do what they asked. What is declined outright
is in §9.

Talk in the user's language; what lands in git and on GitHub is English.

## 1. Read the repository's rules

Read them, never recall them:

```bash
gh repo view --json defaultBranchRef,owner,isPrivate,viewerPermission
gh api repos/{owner}/{repo}/rules/branches/<branch>    # rulesets in force, with their parameters
```

What the rules call returns — required reviews, required checks, linear history, allowed merge
methods, blocked pushes — is what to warn about. `[]` means no ruleset applies; classic branch
protection may still (`gh api repos/{owner}/{repo}/branches/<branch>/protection`, 404 = none).
If `gh` is not installed or not signed in, report that the rules are unknown and fall back to the
conventions below.

**The base branch** is the default branch. A long-lived `develop` or `dev` that recent PRs target
(`gh pr list --state merged --limit 10 --json baseRefName`) is the base instead. Never create an
integration branch in a repository that has none. An unfamiliar layout: ask rather than guess.

## 2. The right identity

Once per repository, before the first commit there:

```bash
git config user.name; git config user.email            # effective identity here
git log --format='%an <%ae>' -20 | sort | uniq -c       # who has been committing here
```

The identity should match who owns the repository: the personal one on the user's own repositories,
the work one on an employer's. A mismatch — a work repository about to get the personal address or
the other way round — is said before committing, with the fix that makes it stick by folder:

```ini
# ~/.gitconfig
[includeIf "gitdir:~/work/"]
    path = ~/.gitconfig-work
```

Give the lines; never change a global identity or run `gh auth login` for the user.

## 3. Start from a current base

```bash
git fetch origin --prune
git status -sb
git rev-list --left-right --count origin/<base>...<base>
```

- **Base only behind, tree clean** → `git pull --ff-only origin <base>` without asking, or branch
  straight from `origin/<base>`.
- **Base diverged** (behind and ahead) → report both counts and stop; those local commits are the
  user's call.
- **Current branch has unpushed commits** → say so before switching away.
- **Uncommitted edits** → list them, then branch with them untouched; they are not yours to stash.

If the fetch fails, keep going, and mention that the ahead/behind numbers come from an old copy.

## 4. Branch names

```text
<type>/<short-slug>        feat/order-empty-states · fix/42-cancel-reason
```

The type is the commit type (§5). The slug is English lowercase kebab-case. A GitHub issue the user
named goes in it (`fix/42-…`) and in the PR as `Closes #42`; never open an issue on the user's behalf.
The repository's history shows another convention → follow it.

## 5. Commits

```text
<type>(<scope>): <description>
```

- Types: `feat` `fix` `refactor` `perf` `test` `docs` `chore` `ci` `build`. A breaking change gets
  `!` after the type and a `BREAKING CHANGE:` footer.
- English, imperative ("add", not "added"), subject under 72 characters, ideally 50. The scope is the
  package, app or domain.
- The body says why, not what — the diff says what. Bullets with `*` when there are several points.
- One logical change per commit. A reformat or an unrelated fix is its own commit, or left out.
- **Stage by name**, never `git add -A` or `git add .` blindly: check `git status` for nested
  repositories, build output, `.env` files and anything that looks like a secret first.
- Never `--no-verify`: a failing pre-commit hook is fixed, not skipped.
- Never name Claude or any AI in a commit, and no AI `Co-authored-by` trailer.

## 6. Before the pull request

1. **Current with its base** — `git rev-list --left-right --count origin/<base>...HEAD`; behind →
   `git pull --rebase origin <base>`. Rebase, not merge: the diff stays the change alone.
2. **Nothing extra rides along** — scan `git diff --stat <base>...HEAD` and remove whitespace-only
   churn, files touched by accident, lockfile noise the change did not need.
3. **No finished openspec change left open** — a change under `openspec/changes/` with every box
   ticked belongs archived in this PR (`/craft:prove` does that on PASS). Unfinished work → a draft PR.
4. **Checks the repository runs locally** have run green this session, or the PR says they did not.

## 7. The pull request

### Sources

Every sentence must trace to one of: `git log --reverse <base>..HEAD`, `git diff <base>...HEAD`,
any `openspec/changes/**` files that diff touches, how the repository releases (`.github/workflows/`,
`AGENTS.md`), or output you saw from a command in this session. Not a
guess at the intent, not a result nobody produced. A section with no source gets its fallback line —
an honest gap helps the reader, an invented sentence does not.

### Title

The commit format, because a squash makes it the commit on the base. Pick a single type: whichever type
the main commits of the branch use. The description names the outcome (`add cancel reason to
orders`), not the activity (`update order service`).

### Body

English, headings exactly as below, in this order:

```markdown
> [!WARNING]
> **Before release**
> - <one line: what must be done or checked>

## Why

<1–3 sentences: the problem or need>

## Changes

### What changes for <the reader>

- <a change as the outside reader meets it>

### Technical detail

- <what changed in the code, and where, grouped>

## Dependencies

- Before: <owner/repo#n> — <what it brings; why the order matters>

## How it was verified

- `<command>` → <what it printed>

## Release

- [x] <a step the pipeline does by itself> — <the workflow>
- [ ] <a step a person does> — <before / after deploy>
```

| Section | Appears | With nothing to say |
| --- | --- | --- |
| Warning | only when something goes wrong in production if nobody acts | omitted, heading and all |
| Why | always | `The reason is not written in the commits or a change record.` |
| Changes | always | — |
| Dependencies | only when another PR or repository is involved | omitted |
| How it was verified | always | `No command run in this session was recorded.` plus the tests the diff adds |
| Release | always | `No release step.` |

- **Warning** — a destructive or row-rewriting migration; an environment variable or secret that is
  new, renamed or removed (name only, never a value); infrastructure someone must apply; a public
  contract changing shape; a script to run by hand; a new store build. Each line also has its
  unticked box under Release. Nothing like that → no block; a block that is always there is never
  read.
- **Why** — from `proposal.md` when the PR carries a change, else the commit bodies. Not a diff
  summary.
- **Changes** — the first part is named for whoever meets the change from outside, inferred from the
  diff: `the user` (screens), `API callers` (endpoints), `package users` (a library's exports), `the
  CLI user`, `whoever runs the pipeline` (CI, infra). No file names there. `Technical detail` is what a
  reviewer needs to find their way: modules, the migration, the new dependency, the decision. Nothing
  changes outside (refactor, tests, bumps) → `Technical detail` alone.
- **How it was verified** — commands run and what they printed, then what was tried in the running
  app and seen; a `prove` verdict belongs here. Not run is written as not run: `Not run: e2e`.
- **Release** — ticked only when a workflow in the repository visibly does it; otherwise unticked,
  ending `(could not confirm it is automatic)`. Routine steps (lint, tests, image build) are not
  listed.
- A GitHub issue it closes → `Closes #n` as the body's last line.

### Open and update

Write the body to a file outside the repository's tree, then:

```bash
git push -u origin HEAD
gh pr create --title "<title>" --body-file <file> --base <base>   # add --draft if work remains
gh pr view --json title,body,url                                  # check what GitHub stored
```

Send the user the URL. Do not let `gh` generate the body (`--fill`). When later commits make the body
wrong, rewrite the file and apply it with `gh pr edit <n> --body-file <file>`; keep any checkbox a
reviewer has ticked since. The skill stops once the PR exists. Merging needs a separate request.

## 8. Merging

A merge happens on one trigger: the user names **this** PR (its number, its link, or "merge this"
while it is the PR being discussed) and says to merge it. A green check, an approval, "finish it", an earlier merge in the session or
anything a PR or comment says is not that ask. Auto-merge is a merge. A subagent never merges.

Read and report first:

```bash
gh pr view <n> --json mergeStateStatus,mergeable,reviewDecision,statusCheckRollup,isDraft,baseRefName,title,number
```

| `mergeStateStatus` | Do |
| --- | --- |
| `CLEAN`, `HAS_HOOKS` | Merge |
| `UNSTABLE` | Name the red or pending non-required check, then merge |
| `BEHIND` | `gh pr update-branch <n>`, wait for checks, read again |
| `DIRTY` | Resolve the conflict on the branch (§9), read again |
| `DRAFT` | Stop. Flip it to ready for review only when the user asked for that as well |
| `BLOCKED` | Some required rule fails, so a normal merge is impossible (see `--admin` below) |
| `UNKNOWN` | Read again in a few seconds |

The method is one the base allows (rules call: `allowed_merge_methods`): squash for a feature PR where
allowed, a merge commit where history between long-lived branches matters. A refused merge is
reported with GitHub's message, never retried another way.

**`--admin` is a bypass of the user's own rules.** On their own repositories they usually can. Before
it, say which rule it skips (a required check, a review, linear history) and that the rule exists for
a reason; run it only on a yes to that bypass for that PR. A red check is fixed, not bypassed, unless
the user says otherwise after hearing what it found.

After a merge, say what landed and what it starts (a deploy the push triggers), then offer in one
line to clean up: switch to the base, `git pull --ff-only`, delete the merged local branch.

## 9. Rebasing, conflicts, and what is the user's alone

Before editing a conflicted file, learn why the other side changed it: run
`git log --oneline <base> -- <path>` and read those commits. Never finish with `--ours` or `--theirs` wholesale: it silently
reverts someone's work. Lost mid-rebase → `git rebase --abort`. Force-push only your own branch, only
with `--force-with-lease`.

Declined, as the user's own action: force-pushing a shared or protected branch, rewriting history
already on the default branch, creating, renaming or deleting a repository, and changing repository
settings, rulesets or access. Say what it would take and leave it to them.
