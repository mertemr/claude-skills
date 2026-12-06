---
name: actions
description: How GitHub Actions workflows, reusable workflows and actions are written - actions pinned to a commit, the least permissions per job, untrusted values kept out of run scripts and output files, secrets passed by name, short-lived OIDC and GitHub App tokens instead of stored keys, a reusable workflow's inputs treated as a contract, and actionlint, zizmor and pinact run before a PR. Use when writing, reviewing or debugging anything under .github/workflows or .github/actions, a workflow_call interface, permissions, a CI token, Dependabot for actions, or a zizmor, actionlint or pinact finding, also when the user just pastes a workflow file or says "CI is red", "add a pipeline", "pin this action", "harden the workflow", "actions yaml'ı düzelt", "CI neden kırıldı", "github action ekle".
---

# GitHub Actions

CI reaches the cloud and the secret manager named in `../../references/stack.md`. What is stopped
rather than warned about — a credential in a file, a reusable workflow change that breaks its
callers — is `../../references/guardrails.md`.

| Writing | Read | Template |
| --- | --- | --- |
| Any workflow, or fixing a zizmor / pinact finding | `references/hardening.md` | — |
| A repository's CI on pull requests | `references/hardening.md`, then `references/reusable.md` (callers) | `templates/ci.yml` |
| A reusable workflow or an action, or a change to one | `references/reusable.md` | `templates/deploy.yml` |
| Dependabot for actions and packages | `references/reusable.md` (callers) | `templates/dependabot.yml` |
| A repository that calls a shared workflow repository by branch | `references/hardening.md` (pinning) | `templates/zizmor.yml` |

Changing an existing workflow: keep its `name`, job ids and job names. Branch protection requires
checks by those names, and a renamed check is one that never reports.

## Every workflow

- `permissions:` at the top (`contents: read`) and per job, each job asking only for what its steps
  use; `id-token: write` only on the job that assumes a cloud role.
- Third-party actions pinned to a full commit SHA, the tag it came from in a comment. Tools installed
  during the run pinned to an exact version and, for downloads, a checksum.
- `persist-credentials: false` on checkout.
- No `${{ }}` expression inside `run:`; the value goes through `env:` and is quoted. Values written to
  `$GITHUB_OUTPUT`, `$GITHUB_ENV` or `$GITHUB_PATH` are cleaned or written with a random delimiter.
- Secrets passed to a called workflow by name, only those it declares; never `secrets: inherit`.
- No personal access tokens and no stored cloud keys: OIDC for the cloud, a GitHub App installation
  token scoped to named repositories for anything beyond `GITHUB_TOKEN`.
- `timeout-minutes` on every job; `concurrency` that cancels superseded PR runs and never cancels a
  deploy.
- Names, descriptions, comments and log lines in English.

## Before the PR

```bash
export GH_TOKEN="$(gh auth token)" GITHUB_TOKEN="$(gh auth token)"
actionlint                      # syntax, expressions, shellcheck on run steps
zizmor .github/                 # security audit
pinact run --verify --check     # every uses: pinned to a commit that matches its tag comment
```

Report the output of each. A tool that is not installed is a check that did not run — say so; the
file has not passed it. Findings are fixed, not silenced; an inline `zizmor: ignore[...]` is for a
finding that is wrong about that line, with the reason next to it.

## Reviewing

In order: credentials and tokens; injection through expressions and output files; permissions; pins;
for a reusable workflow, whether the change keeps its callers working; then conventions. Each
finding: file and line, what an attacker or a caller hits and when, and the line that fixes it.
