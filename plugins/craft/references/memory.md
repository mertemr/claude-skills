# Memory — kept by the agent, asked about only when it cannot settle it

The memory vault is a git repository of Markdown notes shared across every project and machine.
`plan`, `make`, `prove` and `fix` read it before working and write to it when they finish. Nobody
runs a separate step for it, and the user is not asked whether to save something: a note worth
keeping is kept, a note not worth keeping is not written, and the vault is tidied whenever a note is
touched.

## The vault is not the harness's memory

The harness (Claude Code and the like) keeps a memory of its own. The line between the two:

| Goes to | What |
| --- | --- |
| The vault | What is true about code, projects, tools and libraries: decisions about the work, observed facts, traps, work left for later |
| The harness's memory | What is true about the user: how they like to work, corrections to the agent's behaviour, preferences, who they are |

An observation goes to exactly one of them, never both, and nothing is copied across. A preference
learned during craft work ("don't ask before running the tests") is the harness's, not a vault line.
When the harness's memory holds something about a project that belongs here, move it on the next
write and say so in the report line.

```bash
VAULT=$(node <plugin root>/scripts/vault.cjs path)
```

`<plugin root>` is two directories above the skill's own directory.

## Reading

Before non-trivial work in an area, one search, both languages plus a synonym:

```bash
rg -i -c -e "<the subsystem>" -e "<the repo>" -e "<the same term in the other language>" "$VAULT"
```

Read the five notes with the most hits, never the whole vault, no rephrased retry.

| Tag | Means | Use it as |
| --- | --- | --- |
| `[decision]` | The user decided it | A constraint: state it, do not reopen it |
| `[issue]` | A trap someone already fell into | Part of the scope, often |
| `[fact]` | Measured or observed | The answer, instead of asking or rediscovering |
| `[later]` | Work knowingly left for later | Mention it when the current work touches it; done now → delete the line. `/craft:plan` with no request lists the repo's `[later]` lines as candidates |

## Writing — without asking

At the end of the work, write what future work would otherwise rediscover or lose:

- `[decision]` — a decision the user made that binds later work (an approach chosen, a rule set,
  a `design.md` decision that the archive would otherwise bury).
- `[fact]` — real behaviour of the code, a library, a tool or a vendor, observed this session.
- `[issue]` — a trap that cost time; when it is fixed, edit it to what is true now or delete it.
- `[later]` — work that was put out of scope or found and not done. Recorded on its own; no
  "should I record this?" question.

Nothing like that happened → write nothing. That is a normal outcome and needs no mention beyond the
report line.

Shape of a line: `- [fact] <what, one sentence> (<YYYY-MM-DD>) #<subsystem>`. Absolute dates only.
Not the task list, not the diff, not a summary of the session.

Where it goes:

- `projects/<repo>.md` — about one repository (`<repo>` is the git remote's name, else the folder).
- `projects/<repo>/<topic>.md` — that note's parts once it is split.
- `topics/<topic>.md` — true across projects: a tool, a library, a service.

## Tidying — whenever a note is touched

Whoever writes a note leaves it in order, in the same save:

- A new observation contradicts an old one → edit the old one in place; never append a correction.
- A duplicate → keep the better-tagged one. The same fact in several project notes that is really
  about a tool → one line in `topics/`, removed from the projects.
- A pointer to something gone (file, path, endpoint) that you came across → fix it if moved,
  delete the line if gone.
- The note passes 10 KB → split it by tag into `projects/<repo>/<topic>.md`; the repo note keeps the
  repo-wide lines and links the parts.

## Ask only for these

The agent settles everything above alone. It asks, in one line, only when it cannot:

| Situation | Why it cannot settle it |
| --- | --- |
| New evidence contradicts a `[decision]` | The user made that decision; which one holds is theirs |
| The observation is about something outside its reach — another person's system, an account, a contract, a payment, a vendor promise it cannot check | It cannot verify it, and acting on it may need the user |
| The point of the note is something the user must do (rotate a key, renew a domain, tell someone) | A note is the wrong place; say it as an action item instead, and ask if it should also be kept |
| A note would only make sense with personal or secret data in it | It is never stored; ask whether a redacted version is still worth keeping |
| No vault exists | Ask once whether to create `~/ai-memory` (`git init`); declined → skip memory for the rest of the session |
| The save failed with a rebase conflict | The script leaves the commit local; report it, never resolve blind |

## Saving

Read every changed note back first. A credential, token, API key, personal data, or a pasted payload
holding any of those → redact it, or drop the line. Then save, without asking:

```bash
node <plugin root>/scripts/vault.cjs push "memory: <what changed>" <every file touched>
```

vault has a remote — setting the upstream on its first push. With no remote it only commits.
vault's branch has an upstream.

## Report line

The last line of a skill's report:

```
Memory: <n observations → projects/<repo>.md · tidied: <what> / nothing worth keeping / no vault>
```
