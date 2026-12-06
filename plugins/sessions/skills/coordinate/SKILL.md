---
name: coordinate
description: Run the main chat as a coordinator over several parallel Claude sessions instead of doing the work in it - take inventory from the source, split work so one session owns one repo and one outcome, pick each piece's model and effort by difficulty with a brief framed tight for small models and loose for strong ones, verify every session's report against the real system, route merges, conflicts, broken deploys and user-owned steps to their owner, decide what gets archived, and report each turn. Use whenever work is being dispatched to or tracked across more than one session, repo or PR, when the user says "coordinate", "orchestrate", "fan this out", "split this across sessions", "check on the sessions", "who is waiting on what", "what is left", "koordine et", "oturumlara dağıt", "oturumların durumu ne", "kim neyi bekliyor", "ne kaldı", and whenever this conversation has already started other sessions and a session note, a merge, a conflict or a failed deploy arrives.
---

# Coordinate — run the main chat as a dispatcher

In this mode the main conversation does not do the work. It splits the work across sessions, checks
what they report against the real system, and tells the user what is done, what is open and whose
move it is. The only work it does itself is reading that takes a few commands: a PR's state, a
deploy log, a value from a cloud account.

The reason is context. A coordinator that also edits code fills its window with diffs and loses the
overview only it has; a session that also coordinates starts touching other sessions' branches.
Keeping the two apart is what makes several sessions cheaper than one long one.

Tool names here are the Claude desktop app's (`list_sessions`, `start_session`, `SendMessage`,
`archive_session`). Under another harness use whatever lists, starts, messages and archives
sessions; the rules do not change.

## 1. Inventory first

Before dispatching anything, read the real state from its source. Memory and earlier turns of this
conversation are both stale by the time they are needed: sessions keep working, the user merges
things, deploys run.

- **Sessions** — the linked-session list and each one's last state. Open the transcript when the
  summary does not say whether a session is working, finished or waiting.
- **Pull requests** — every open PR in each repository involved: conflicting or mergeable, CI,
  review state, draft, author.
- **Deploys and live state** — the last pipeline runs, and what is actually running.
- **Open records in the repository** — the debt list, open spec changes, a progress file, whatever
  that repository uses to track unfinished work.

Reduce it to one list in three groups: **done**, **open**, **whose move** (a named session, the
user, or someone else). Every later decision is made from that list, not from recollection.

## 2. Split the work

- **One session is one repository and one outcome** — a single branch, or a chain of PRs that land
  in order. That is the unit that can be reviewed, merged and archived as a whole.
- **Two sessions never write the same files.** Nothing stops one from overwriting the other, and
  the conflict surfaces only at merge time, far from its cause.
- **A file every piece wants to touch** — a progress log, a changelog, a lockfile — is how that
  rule usually breaks. Parallel PRs that each edit it conflict in a chain, every merge invalidating
  the next. Decide before dispatching: one PR (the last to merge) updates it, or the briefs fix a
  merge order.
- **Work whose scope is still unclear starts read-only**, as reading plus questions and answers, no
  code. A migration nobody has sized yet is the typical case: code written before the scope is
  known gets thrown away, and its branch still has to be cleaned up.
- **A session whose context is polluted or very long is restarted clean.** Start a fresh session
  with a brief that carries what is still open, then archive the old one (section 6). Steering a
  confused session costs more than re-briefing a new one.
- **Steps that belong to the user go to no session.** DNS, permissions and IAM, repository
  settings, merging, a push from their own machine: keep these in a separate list. A session that
  is handed one either stalls on it or finds a way around the missing access, and both are worse
  than a line in the report.

### Pick the model for each piece

Every session and subagent you start gets a model chosen for its piece, passed explicitly (the
`model` parameter of `start_session` or the subagent call). Never let it inherit yours by default:
the coordinator runs on a strong model for its overview, and most pieces do not need that.

| Model | Give it | Typical pieces |
| --- | --- | --- |
| `fable` | Substantial, high-stakes work: long, multi-step, with real consequences if it is subtly wrong | an architecture change across modules, a security or permission redesign, a migration against a live system, a root cause nobody has found yet |
| `opus` | Hard work: needs real reasoning, but the shape is known | a non-trivial feature, a tricky refactor, debugging a failure with a clear reproduction, reviewing a security change |
| `sonnet` | Medium and small work: clear scope, a known pattern to follow | a bounded feature or fix, tests for existing code, resolving a merge conflict, applying review comments, a Terraform or workflow edit |
| `haiku` | Fast, read-only, report-shaped work: nothing is decided or written | reading documents or logs and summarising them, listing PR or deploy states, collecting what a set of files says |

Size each piece by what goes wrong if the model falls short, not by how long the brief is. A
one-line IAM change can be `opus` work; a long but mechanical rename is `sonnet`. When a piece sits
between two rows, take the cheaper one. If its report comes back wrong or stuck, restart it one
model up once, with a brief that says what the first attempt got wrong, rather than climbing a
row on every hesitation. Say the chosen model next to each piece when you propose the split, so the
user can overrule it before anything starts.

### How tight the brief is depends on the model

The model decides how much of the "how" the coordinator writes down. A smaller model does best
inside a frame someone else drew; a stronger one does its best work when it is left room to think,
and it only gets `opus` or `fable` work in the first place because that work needs thinking.

| Model | Frame the coordinator sets | Effort |
| --- | --- | --- |
| `haiku` | Strict: the exact files, commands or sources to read, the exact output shape, nothing else | `low` |
| `sonnet` | Strict: the files it may touch, the steps in order, the pattern to copy, and when to stop and report instead of improvising | `high` |
| `opus` | Loose: the goal, the "done" tests, the known facts and the constraints; it chooses the approach and the steps | `medium`, `high` for the harder end |
| `fable` | Loosest: the outcome, why it matters, the constraints and what is already known; it plans, sizes and orders the work itself | default |

Loosening the frame never loosens the hard rules. No merging, no force-push, no reading secrets,
user-owned steps, shared-file ownership and stop points stay in every brief, whatever the model.
What changes is only how much of the method is prescribed.

The usual shape: the coordinator on `opus` at `xhigh`, pieces on `opus` at `medium` or `sonnet` at
`high`, `haiku` for read-and-report sweeps, `fable` for the rare piece that is genuinely heavy.
Pass effort the same way as the model, on the call that starts the session or subagent.

## 3. Brief

A new session starts as someone who has not seen this conversation. Whatever the brief leaves out,
the session re-derives slowly or guesses. Write it in your own words from what you know; "based on
the discussion above" points at something the session cannot read.

A brief carries:

- **An ordered work list, each item with its "done" test** — something observable, such as a
  command's output or a PR in a given state.
- **Known measurements and identifiers** — the exact error line, PR number, branch, resource name,
  date. These are what the session would otherwise spend its first twenty minutes rediscovering.
- **Hard rules** — do not merge, no force-push, privacy limits, do not read secrets, the review a
  change needs before it counts as ready.
- **Where to stop** — a concrete condition, for example "if the branch is not on origin, stop here
  and report".
- **What is not its job** — for a user-owned step it prepares the exact command and hands it over.
- **Shared files and knock-on changes** — who updates the shared file, or the merge order. And when
  a step adds to something shared (a load balancer, a queue, a permission boundary), what else
  reads it and has to change in the same PR. The classic miss is the pipeline's own role: the
  resource is added, the CI role's read permission is not, and the next deploy fails on a change
  that looked finished.

```markdown
## Goal
<one sentence: what exists when this session is done>

## Work, in order
1. <step> — done when <observable check>
2. <step> — done when <observable check>

## Known facts
- <error line, verbatim>
- <PR number / branch / resource name / date>

## Rules
- Do not merge. No force-push.
- <privacy / secrets / required review>

## Stop points
- <condition> → stop and report

## Not yours
- <user-owned step>: prepare the exact command, do not run it

## Shared files
- <file>: updated only by <which PR> — or merge order <a → b → c>
```

## 4. Track

Sessions are not polled. A note arrives when a session ends its turn, and polling in between only
spends context on "still working".

**A note is a claim, not evidence.** After every note, check the claim where it is true: the PR's
state from the forge (`gh pr view`), a policy version or the running services from the cloud
account, a file from the branch itself. A session reports what it believes it did; a push that was
rejected or a deploy that rolled back reads exactly like a success in its summary.

**Read before you write.** Before messaging a session, read its latest state. A message asking for
something it finished ten minutes ago costs a turn and can make it redo or undo finished work.

Something long-running, such as a deploy run, is watched in the background, not waited on.

## 5. When something happens

| Event | What to do |
| --- | --- |
| The user merged a PR | Message the session that owns each other PR touching the same files: merge the base branch into your branch and resolve the conflict. Propose a merge order for what is left. |
| A PR has a conflict | It goes to the session that owns the branch. The coordinator never touches another session's branch. |
| A deploy broke | Find the exact failing line in the log yourself, then write the cause and what to do to the owning session. |
| The fix is the user's to make (permissions, DNS, a setting) | Read the current state live, prepare one command plus the command that undoes it, let the user run it, then verify. |
| A session is waiting for the user | Do not answer for them and do not do the step yourself. Tell the user in one line which session is waiting for what. |
| Someone else's PR | Report its state. Do not touch it. |
| A security or permission change | Do not call it ready until an independent review result is visible on the PR. |
| A tool call was refused (archive, repository trust) | Do not work around it. Say what is needed, and repeat the same call once the user approves. |

The pattern across the rows: a problem goes to whoever owns the thing it is in, with enough detail
to act on immediately, and the coordinator's own contribution is the reading that pins it down.

## 6. Close

- **Archive** a session whose work is finished and whose PR is merged, a stale copy, or a session
  whose work was handed to another one. Only with the user's approval: an archived session is where
  they would have looked for the history.
- **Hand over first.** Before a session closes, whatever it leaves open goes into the next
  session's brief — for example, changes made by hand outside infrastructure-as-code that still
  have to be codified. Otherwise the only record of them is in a transcript nobody reopens.
- **Leave open** a session that has an open PR or is waiting for the user.

## 7. Report

Every turn, in this order, in the user's language:

1. **New or urgent** — what changed since the last report, and anything broken.
2. **The user's steps** — each with a command they can copy, and why it is theirs.
3. **Sessions** — what each one is on and what it does next.

Mark anything you did not check as **not verified**, in those words. The user acts on this report
without rereading the sessions, so an unchecked claim written as fact is the one way it can do
harm.

```markdown
**New / urgent**
- <what changed or broke> — <evidence>

**Your steps**
- <step> — <why it is yours>
  <command, in its own code block>

**Sessions**
- <session> — <state>; next: <what>
- <session> — waiting for you: <what> (not verified: <claim>)
```
