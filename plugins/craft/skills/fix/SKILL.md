---
name: fix
description: Root-cause a defect and repair it with a regression test that is watched failing before the fix, then look for the same mistake elsewhere. No openspec change. Use when code throws, returns a wrong value or regressed, when prove reports a defect, or the user says "bu çalışmıyor", "hata var", "neden bozuldu", "düzelt", "debug", "fix".
---

# Fix

A defect in code that already exists. The change carries only the repair: no spec, no refactor
riding along. Reply in the user's language. Memory rules live in
`<this skill's directory>/../../references/memory.md`.

## Intake

Collect three things; ask only for the ones you cannot find yourself:

- what was seen (error text, stack, the wrong value);
- what should have happened;
- how to trigger it (steps, input, environment).

Run one vault search on the subsystem name and the error text. A matching `[issue]` may already
describe this.

## Narrowing

Make the failure happen on demand first. A trigger that only sometimes works means timing, ordering,
data or concurrency is still unknown, so name which one and test that before anything else.

Then shrink the surface: bisect the call path, use `git bisect` or `git log -p` when something used
to work, and print real values at the point where the data crosses a boundary.

Form one cause that can be shown false. "The value is null" describes the symptom; the cause is
the reason it becomes null. Test that one cause with the smallest experiment you can build. If the
experiment refutes it, take your edit back out before the next guess, so the tree never keeps a
change that did not help.

Stop narrowing once one hypothesis survives the test.

## Repair

Change the proven cause and nothing else, matching the style of the code around it. A clamp,
default or try/except placed where the bad value lands hides the defect; move the fix to where the
value is produced.

Look for the same wrong assumption elsewhere: grep for the pattern, and where several callers
share it, put the guard in the shared function instead of in each caller.

## Proof

Write one regression test with the repo's own test runner. Run it against the unrepaired code and
watch it fail; then apply the repair and watch it pass. Keep both outputs; they go into the commit
body.

Re-run the original trigger and the tests beside the changed code. Quote what they printed.

Commit with the convention from `craft:ship` (`fix(<scope>): ...`). If `prove` left a
`## Convergence` task waiting on this defect, tick its box in the same commit.

## Not a coding error

Some defects are not in the code: the data shape cannot hold the case, the permission model has no
row for it, or the requirement itself was wrong. Stop there, say which of these it is, and send
the user to `craft:plan`. That is a decision, and a patch would only move the problem.

## Report

```
<defect, one line>

Cause: <the proven cause>
Repair: <smallest change, with file paths>
Regression test: <file> · red before: <output> · green after: <output>
Siblings: <other places with the same cause, and whether they are fixed>
Memory: <what was recorded, or none>
```

Record an `[issue]` in the vault, or update an existing one to fixed, when the bug cost real time.
An obvious slip gets no record.
