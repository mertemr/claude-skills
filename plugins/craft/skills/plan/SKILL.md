---
name: plan
description: Settle an open request and record it as an openspec change - pick the route, read before asking, ask only the decisions that change the build (one at a time, each with a recommendation), then write the proposal, spec deltas and tasks.md with a tier, an execution mode and a model per task, and validate them. With no request, list what is waiting (open changes, later-lines). Use when the user says "let's build X", "X ekleyelim", "şunu yapalım", "yeni özellik", "we should refactor X", "nereden başlayalım", "ne yapsak", or types /craft:plan. Not for bugs (fix) or checking work (prove).
---

# Plan

Turns an open request into a change that `craft:make` can build without the conversation. The
session stops only where the user holds a decision: the questions in §2 and the approval of the
summary. Once that approval is given, writing the change runs straight through.

Answer in the user's language. Read the memory reference once, at the start:
`<this skill's directory>/../../references/memory.md`.

## 0. Pick a route

**No request** — list what is waiting, then ask which one to take:

- changes in `openspec/changes/` that still have unticked boxes, with their progress (goes to `/craft:make`);
- the repository's `[later]` lines from the vault, newest first (goes to planning here).

If nothing is waiting, say so and ask what to build.

**A request** — choose one row, say which and why in a single sentence, and go. Do not ask first.

| What arrived | Route |
| --- | --- |
| Something broken, throwing, or giving a wrong output | `/craft:fix` |
| A known fix in a file the user names, with nothing to decide | Make the change, run the checks, commit |
| A question of whether X works, someone else's PR, or work already finished | `/craft:prove` |
| A change for this already sits in `openspec/changes/` | `/craft:make <change>`, or back to §2 if its scope should move |
| Unclear whether it can be done at all (a library limit, vendor behaviour, query cost) | A spike: write the question and the probe in two sentences, run the probe, answer with evidence, delete the probe code, keep the answer as a `[fact]` |
| Several independent pieces | Name them and ask which comes first. A decision they share gets settled before the split. Pieces in different repositories become separate changes |
| Scope already fixed by the user | Skip to §3 |
| The shape is genuinely open | §1 |

If the request contradicts what the code shows, say so before you route it. A route can get
heavier partway through on your own judgment; it gets lighter only if the user says so.

## 1. Read before asking

Build a picture of how things work today and what the change would touch. Read `AGENTS.md` or
`CLAUDE.md`, the specs under `openspec/specs/` for the capabilities involved, the vault, and the
closest existing feature. Work out what the request implies without saying it: records already
stored in an older shape, a second caller, a permission, an empty state. A slow lookup can go to a
subagent while the conversation carries on.

Every open decision falls into one of three piles:

| The decision | What happens |
| --- | --- |
| The repository or the vault already answers it | Put it under **Found** |
| A different answer would not change the build, is cheap to undo, or the codebase already settles it | Decide it and give the reason under **My call** |
| A different answer changes code, a screen or a contract, and only the user knows | Ask it |

Only the third pile becomes a question. Process details (where a file goes, what to read first) are
never questions, and neither is anything the repository states. When the user asserts something the
code contradicts, cite the file and say so: either it is a mistake or it is the real change.

The first message is about two hundred words, with labels in the user's language (Turkish:
**Talep / Bulgular / Benim kararım / Varsayım**):

```markdown
**Talep:** <what the request says: what, for whom, and why as far as it says>
**Bulgular:** <how it works today and what the change touches, with files; closest existing feature; relevant vault lines>
**Benim kararım:** <each call made, with its reason>
**Varsayım:** <what was filled in that nobody stated and could not be checked>
```

Drop any block that is empty. Finish with exactly one of these:

- **Why is unknown** — one open question with no options, saying what the answer would change.
- **Why is known, questions remain** — the question that changes the build the most.
- **Nothing left to ask** — the proposed edge cases, what is out of scope, the tier, and a request
  for approval (the summary in §2).

If the request arrived as a plain sentence and not through `/craft:plan`, add one line offering to
skip the questions. Then the assumptions are written down as unconfirmed and the work goes to §3.

## 2. Settle what remains

**One question per turn.** Ask the most consequential question whose prerequisites are already
settled, then wait. Sort again after every answer. Each question rests on a finding or on the last
answer, with a reference, for example: "Cancelling closes the whole order (`order.service.ts:142`).
What happens to a shipment already on its way when only part of the order is cancelled?" Never a
generic question.

**Open before options.** Until the reason the work is wanted is clear, ask without listing options.
After that, offer named options, each with the trade-off that separates it from the others and your
recommendation. If the harness provides `AskUserQuestion`, use one card: recommended option first,
labelled `(Recommended)` in the user's language, with a `preview` when the options differ in shape. A
cheap, reversible call is not put to the user; state it as "I'll do X because Y; say if not" under
**My call**. Restate each part once you have understood it.

**Shapes before details.** When you know who the change is for and what they will see, check whether
more than one credible shape exists (a new screen or a tab, filtering on the client or on the
endpoint, a library or hand-written code). If there are two or three, offer them before asking any
detail. If there is only one, say that in a line.

**What to cover, not a script:** the reason and what success and failure look like; who uses it and
what they see; the failure, empty and slow states; the most similar existing feature; what must not
change; permissions and anything irreversible (these always belong to the user, never to **My
call**); the data source and its real shape; what is deferred; how it will be verified. Propose the
edge cases yourself, one line each, in the form situation → outcome. Confirmed ones become
scenarios. Use the repository's vocabulary. If the user introduces a new word, ask which existing
concept it means.

**No answer is not consent.** An unanswered question stays open. Only an explicit "the rest is up to
you" accepts the remaining recommendations. Nothing that was assumed becomes a requirement without
the user's confirmation.

**Tier.** Recommend one, with the reason. The user may overrule it.

| Tier | Use when | What `prove` does |
| --- | --- | --- |
| `quick` | Automated tests already pin every scenario | Accepts those tests as the evidence |
| `standard` | The default | Runs every scenario against the running system |
| `critical` | Money, auth or permissions, data loss or a migration, a public contract, output that cannot be taken back | Scenarios, plus an independent read of the diff |

**Reader check.** When nothing is left to ask, read the decisions as a builder who never took part
in this conversation. `make` may run in a fresh session that only has the change's files. Where would
that builder have to guess, and does the guess matter? At `critical`, or when the change crosses
several apps, give this reading to a fresh `general-purpose` subagent on `sonnet`: read-only, at most
six questions back, most important first. Questions already answered go into the draft; minor ones
become your call; anything that needs the user goes out as one message.

**Summary.** Decisions, your calls, the examples, assumptions, what is out of scope, and the tier,
in one message. Mark new items as new. Wait for the answer. That approval also covers §3.

## 3. Record the change

`openspec` owns the file formats. Ask the CLI for each template; do not write one from memory. This
was written against openspec 1.16.0.

```bash
openspec --version
```

If it is missing, stop and show the install line: `npm i -g @fission-ai/openspec@1.16.0`. If the
repository has no `openspec/` folder, run `openspec init --tools none` and say so in one line.

```bash
openspec new change <change-name>
openspec instructions <proposal|specs|tasks|design> --change <change-name>
```

The change folder holds everything `make` will know. Nothing decided in conversation stays only in
the conversation.

**proposal.md** contains what §2 settled: the decisions, each with `rejected: <alternative>` when one
was actually on the table; the agent's own calls, marked as calls; assumptions, marked unconfirmed;
and what is out of scope. It also has one line naming the installed skills whose descriptions cover
what the change touches. List only those, and none if there are none:

```markdown
**Build skills:** `tdd` · `frontend-design`
```

**Spec deltas** go in `specs/<capability>/spec.md`. Include only what changes. The prose follows the
user's language, but the parts openspec parses stay exact:

- Section headers `## ADDED|MODIFIED|REMOVED|RENAMED Requirements`, requirement lines `### Requirement:`
  and scenario lines `#### Scenario:` are never translated. Otherwise `validate` fails with
  `No delta sections found`.
- Every requirement contains the literal `SHALL` or `MUST`. Scenario steps use `**WHEN**` and `**THEN**`.
- A requirement is at most 500 characters and covers one behaviour. Edge cases become scenarios. A
  requirement that is too long is split into several; it is never cut down.
- A new capability begins with a `## Purpose` section of at least 50 characters. Without it, `archive`
  writes `TBD`.
- `MODIFIED` and `REMOVED` repeat the existing `### Requirement:` line exactly. `archive` matches by
  exact name, and a `REMOVED` that does not match leaves the requirement in place without any error.
- Every confirmed example is a scenario, or is covered by one.
- When nothing about behaviour changes (refactor, tooling, docs), set `skip_specs: true` in
  `.openspec.yaml`. Never invent a requirement to fill the space.

**design.md** only when the change crosses a package boundary, changes a shared contract, or chooses
between approaches with a trade-off that is not obvious.

**tasks.md** holds vertical slices. Each one can be finished and verified on its own, ends with the
exact heading of the scenario it satisfies, and names its model:

```markdown
# Tasks — order-empty-states

**Tier:** standard
**Execution:** native

## 1. Order list

- [ ] 1.1 Add `listOrders` to the order service and its query hook → List opens · model: haiku
- [ ] 1.2 Render the list with loading and both empty states → Filter excludes everything · model: sonnet
```

Every scenario has a task, and every task names a scenario or says why it has none. A task that needs
context from another task was cut in the wrong place. `**Execution:**` is your decision, stated in one
line: `subagent` for four or more tasks that share no files, or at `critical`; `native` otherwise.
Choose the model per task: `haiku` for one or two fully specified files, `sonnet` (the default) for
several files or work that needs interpretation, `opus` for an open design question or a wide read.

```bash
openspec validate <change-name> --strict
```

Never hand off while validation fails.

Out-of-scope items go into the vault as `[later]` lines now, following the memory reference. Delete
any `[later]` line that this change takes on.

## Hand off

In the user's language:

```
<change-name>: <n> tasks · <tier> · <execution> · validate passed
  openspec/changes/<change-name>/ proposal.md · specs/<capability>/spec.md · tasks.md
  Memory: <what was recorded, per the memory reference>
```

Then offer one line: build it here with `/craft:make <change-name>`, or, if this conversation is already
long, in a fresh session with the same command. The change folder holds everything that session needs.
