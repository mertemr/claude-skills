# craft

```bash
claude plugin marketplace add mertemr/claude-skills
claude plugin install craft@mertemr
```

Five entry points for building software alone. Not a chain of steps to run in order: each one
carries its work to the end, and hands over to another only when the work changes kind.

| Skill | You say | It does |
| --- | --- | --- |
| `/craft:plan` | "let's build X", "X ekleyelim", "we should refactor X", or nothing | Reasons about the request, asks only the decisions that change the build — one at a time, with a recommendation — and writes the result as an openspec change that holds everything the build needs. With no request, lists open changes and the work left for later |
| `/craft:make` | "uygula", "devam et", a change name | Picks the change up at its first unticked task — in the same session or a fresh one — builds it task by task with tests, then runs `prove` |
| `/craft:prove` | "çalışıyor mu", "doğrula", "review this PR", or `make` finished | Writes down what must hold before looking, watches it run, reads the diff without trusting the author's account; on a passing change archives it so the spec merges with the code |
| `/craft:fix` | "bu çalışmıyor", "hata var", or `prove` found a defect | Reproduce, localize, one hypothesis at a time, the smallest fix, a regression test seen red first, the same mistake checked elsewhere |
| `/craft:tidy` | "claude.md'yi incele", "yorumları kısalt", "bayat testleri temizle" | Measures and reads guides, comments or tests, shows numbered findings and what should stay, asks which to do, does those, and proves with a command that the code and the coverage are the same |

A known one-line fix, a question or an unrelated task enters none of them.

Under all five sits `/craft:ship`, the git and GitHub conventions. It loads itself before any branch,
commit, push, PR or merge — inside the other skills or on its own ("commit at", "PR aç"):

- the base branch, read from the repository's rulesets and history, and a current start;
- the identity that matches who owns the repository, with an `includeIf` fix when it does not;
- `<type>/<slug>` branches and Conventional Commits, staged by name, no AI attribution;
- a PR title in the commit format and an English body written only from the commits, the diff and
  what was run — Why, Changes, How it was verified, Release, and a warning block only when
  something goes wrong in production if nobody acts;
- a merge only when that PR is named, read from `mergeStateStatus`, and `--admin` only after saying
  which rule it skips.

## How decisions get made

`plan` stops only where a decision belongs to the user.

1. **Route first.** One sentence says where the request goes — fix, just do it, prove, a spike, a
   split, the interview — and why. No question about it.
2. **Reason, then ask.** Every open decision goes into one of three piles: the repo or memory answers
   it (**Found**); a different answer would not change the build or is cheap to reverse, so the agent
   decides and says why (**My call**); a different answer changes code, screen or contract and only
   the user holds it — only this pile is asked.
3. **Questions go singly.** Ask the one with the biggest effect on the build first, and ground each
   in something found or already answered. Keep it open-ended until the reason behind it is clear;
   only then offer options, their trade-off, and a pick.
4. **Approaches before details** when more than one credible shape exists.
5. **Silence is not consent.** Unanswered stays open; assumptions are never promoted silently.
6. **One approval.** The summary is approved once; writing the change follows without another stop,
   and `make` builds every task without asking between them. Pushing, PRs, merges and anything
   irreversible still ask.
7. **The tier carries the risk.** `quick`, `standard` or `critical`, set in `plan`, decides how much
   proof `prove` demands.

## Why plan and make are separate

A long interview and a long build do not fit one context. `plan` writes everything that was decided
into the change — decisions, rejected options, assumptions, scenarios, tasks with their models — so
`make` needs nothing from the conversation. It can run right after, in a fresh session, or days
later, and a run that stopped half-way resumes at the first unticked box.

## Why prove is independent

The agent that wrote the code is the worst reader of it. `prove` treats everything the author said
as a claim, writes its expectations before looking at the result, counts only what it observed this
run, checks that a new test fails without the change, and sends the diff read to a fresh subagent
when this session wrote the code or the tier is `critical` — with no account of what was done.

## Memory

A personal vault — `$CRAFT_VAULT`, else `~/ai-memory`, a git repository of Markdown notes — read by
all five before working and written when they finish. No separate step and no "should I save
this?": decisions that bind later work, observed facts, traps, and work left for later (`[later]`)
are kept automatically; contradictions, duplicates, dead pointers and oversized notes are tidied
whenever a note is touched. The agent asks only what it cannot settle: evidence contradicting a
decision you made, something outside its reach to verify, something you must do, data that would
need a secret to make sense, a missing vault, a sync conflict. Rules:
[`references/memory.md`](references/memory.md).

The vault is not the harness's own memory: the vault holds what is true about the work (code,
projects, tools), the harness's memory what is true about you (preferences, corrections). Nothing is
written to both.

```text
projects/<repo>.md            one repository
projects/<repo>/<topic>.md    its parts, past 10 KB
topics/<topic>.md             true across projects: a tool, a library
```

`scripts/vault.cjs push` stages only the named notes, refuses a line that looks like a secret,
commits, and pushes when the vault has a remote, setting the upstream on the first push; with no
remote it only commits. So `git init` plus `git remote add` (or `gh repo create --source`) is enough.

## Requirements

```bash
npm i -g @fission-ai/openspec@1.16.0
git init ~/ai-memory
```

`plan` runs `openspec init --tools none` in a repository with no `openspec/` yet. Without a vault,
the first skill to need one asks once whether to create it.

## Where it came from

A team flow of six steps (`ask → plan → build → verify → close → test`) with a tracker, a debt
register, ADRs, a docs site and session hooks. Kept: the way decisions are made, the split between planning and building, the openspec
discipline, one task per commit with its test, the evidence gate, archiving before the PR. Dropped:
the steps as separate commands, the tracker and test-environment step, asking before every record,
the docs and hooks.

## Tests

```bash
node --test plugins/craft/scripts/vault.test.cjs
```
