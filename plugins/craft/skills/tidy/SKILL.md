---
name: tidy
description: Slim down what a repository has accumulated without changing what it does - agent and operations guides (CLAUDE.md, AGENTS.md, README) with wrong or bloated parts, comments and docstrings that repeat the code, and tests that are stale, duplicated or written only for coverage. Measures and reads first, shows numbered findings, asks which to do, does those, and proves nothing was lost. Use when the user says "tidy", "toparla", "claude.md'yi incele", "AGENTS.md'yi kısalt", "yorumları kısalt", "gereksiz commentleri temizle", "bayat testleri temizle", "testleri birleştir", "coverage için yazılmış testler", "context'i iyileştir", or types /craft:tidy. Not for bugs (fix), refactoring code or behaviour changes (plan), or checking finished work (prove).
---

# Tidy

Three targets: **guides**, **comments**, **tests**. The result says the same with less, and every
claim of "nothing changed" is checked by a command, not by care. Behaviour never changes here. A bug
or a refactor met on the way goes in the report, not in the diff.

Talk in the user's language; what lands in the repository follows the repository's own. Memory per
`<this skill's directory>/../../references/memory.md`.

## 1. What was asked

| Argument | Do |
| --- | --- |
| `guides`, `comments`, `tests`, or a path | That target only |
| Nothing | Survey all three briefly (§2), then ask which to take and in what order |
| "review", "incele", "öner" | Findings only. Change nothing until the user picks |
| A target plus an instruction to do it ("shorten the comments") | That is the pick: survey, say in a few lines what will go and what stays, and carry on without a second approval |

Take the targets one at a time in the order guides, comments, tests: the guides say which comments
and tests the project wants. Each one is its own commit.

**Baseline before the first edit:** a branch per `/craft:ship` §3–4, then the project's own checks
(tests, linter, types, generated files) run once, with results and duration noted. Checks that are
already red are said now. If the environment is stale, build a separate one outside the repository
and leave the user's alone.

## 2. Survey, then ask

Measure to find candidates, then **read each candidate before calling it one**. A number never
justifies a removal.

Show the findings numbered, so the user can answer "1, 3 and 5", with the labels in the user's language:

```markdown
**Findings — <target>** (<size now>)

Wrong
1. <file:line> — <what it says> → <what is true, and where that was seen>
Not needed
2. <what> — <why it is not needed; where the same thing already lives>
Keep
- <what looks removable but is not> — <why>
```

**Keep** is not optional: it shows what was weighed, and it is where the user corrects a wrong
reading. Then ask once which to do, with `AskUserQuestion` (multi-select, grouped, recommended first) when
the harness has it. Ask separately, one at a time, only what the repository cannot answer: a rule
that contradicts the code (which side is right?), a guide that names something not found anywhere.
"Do them all" covers every finding listed, not one found later.

## 3. Guides

Every line of an agent guide costs context in every session. A line stays when an agent would get
something wrong without it **and** could not find it quickly in the code.

- **Check facts first.** Run or look up every command, path, name, version and claim about CI or
  deploy. A wrong line is worse than a long one, and gets fixed even where nothing is shortened.
- **Keep:** rules whose breach is expensive (what a push triggers, what must never be shown or
  committed), traps, commands that are not obvious, a one-line-per-module map.
- **Move or drop:** what a docstring already says, what the linter enforces, generic advice, history.
  Before dropping a unique fact, put it where it is used.
- Headings that code, scripts or other documents refer to keep their names: `grep` for them.
- `CLAUDE.md` and `AGENTS.md` hold one text: one imports the other.

## 4. Comments

- **Keep:** why, a rejected alternative, an outside system's quirk, a measured value and its unit, a
  concurrency or ordering constraint, a security reason, a link to an incident.
- **Shorten:** three sentences where one carries the reason.
- **Drop:** what the next line says, a docstring that restates the signature, section banners in a
  short file, commented-out code, what git history records.
- **Unclear whether a comment still holds** → check it against the code. Wrong → correct it. Cannot
  be told → leave it and list it.

Some comments are code. Before editing, find out which docstrings are read at run time: API schemas
(FastAPI, Pydantic), CLI `--help` from `__doc__`, doctests, generated reference docs. Leave those, or
regenerate their output and show the diff. Linter, type checker, formatter and coverage directives
keep their place and text.

**Proof**, for Python:

```bash
python <this skill's directory>/scripts/same_code.py <base>            # working tree against <base>
python <this skill's directory>/scripts/same_code.py <base> <commit>
```

It compares syntax trees without docstrings, and the directives with their positions; files it cannot
compare are listed as not checked. For another language use what the toolchain offers (compile or
minify both sides without comments and compare), or say the check was reading only.

## 5. Tests

Find candidates with: tests per file and durations; tests without an assertion; bodies of the same
shape; helpers and fakes defined in more than one file; fixtures nobody loads; markers and what they
select; per-test coverage (`--cov-context=test`).

**Identical coverage is a reason to read two tests side by side, never a reason to delete one.** Two
inputs through the same lines can guard two rules.

| Found | Do |
| --- | --- |
| Another test asserts the same thing, at least as strictly | Delete; name the test that remains |
| It repeats a constant or default from the source | Delete, unless the value is a promise to someone outside |
| It asserts nothing | "Does not raise" is a claim: keep it if that is the point, else give it an assertion |
| The same body with other data | One parametrized table. Every case stays, with an id that says what it shows |
| It runs once per variant of something it does not touch | Move it out of that parametrization |
| The same helper in several files | One shared module; prefer a real library fake to a hand-written one |
| The feature is gone or about to be removed on a date | Gone: delete. Dated: leave, and say when it goes |
| Slow | Make the setup cheaper, not the claim weaker. Afterwards show it still fails when it should |
| A marker nearly every test has, or none | Remove it, with its uses in CI and the guides. Look for open branches that still use it |

**Proof:** the full suite, and coverage compared by branch, since a percentage can stay the same while
a branch goes untested:

```bash
python <this skill's directory>/scripts/lost_coverage.py <before.coverage> <after.coverage>
```

Run it with the project's `coverage` installed and the source unchanged between the two runs. Each lost
branch is explained: a deleted test (put it back), or timing (name the test that still covers it).

## 6. Finish each target

Rerun the baseline checks on the final tree, then report in the user's language:

```
<target>: <before> → <after>  (<bytes / lines / tests / seconds>)
Removed:     <what, and what still covers it>
Merged:      <what>
Corrected:   <wrong → right>
Checked:     <command → result; the proof of §4 or §5>
Not covered: <what was not read, or not checked>
```

Say how much was read: a survey that covered part of the files is not a review of all of them. If
little was worth removing, say that; a small diff is a valid result.

Before offering to commit, check open pull requests for the same files (`gh pr list`, then a trial
`git merge-tree`), because a wide tidy conflicts with everything: name them and recommend which goes
first. Then offer in one line the next target, or commit and PR through `/craft:ship`.
Pushing, opening a PR and merging wait for the user.
