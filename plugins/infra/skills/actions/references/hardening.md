# Hardening a workflow

A workflow runs with a token that can write to the repository and, often, a role in the cloud. Every
`uses:` line runs someone else's code with both; every expression is a place untrusted text can land.

## Pinning

```yaml
- uses: actions/checkout@<full commit sha> # v5.0.1
```

The comment is the tag that commit belongs to, looked up rather than assumed:

```bash
gh api repos/<owner>/<action>/git/ref/tags/<tag> --jq '.object | "\(.type) \(.sha)"'
# "tag <sha>" is an annotated tag: resolve it once more to the commit
gh api repos/<owner>/<action>/git/tags/<sha> --jq '.object.sha'
```

`pinact run` writes and checks these pins. If you keep reusable workflows in a repository of your own
and call them by branch on purpose, tell the tools so — `templates/zizmor.yml` (that owner
`ref-pin`, everyone else `hash-pin`) and `pinact --exclude` for that repository — instead of turning
the checks off. Dependabot moves the pins forward (`templates/dependabot.yml`).

Anything a step installs while running is pinned the same way: `npx --yes pkg@1.2.3`,
`pip install pkg==1.2.3`, `uv tool install pkg==1.2.3`, a release binary verified with its checksum.
No gate looks at these, which is why they are written exactly.

## Untrusted values

Titles, branch names, commit messages, issue bodies and a reusable workflow's inputs can contain
shell. An expression inside `run:` is pasted into the script before it runs, so it never goes there:

```yaml
- name: Label the build
  env:
    BRANCH: ${{ github.head_ref }}
  run: echo "Building ${BRANCH}"
```

The same text written to `$GITHUB_OUTPUT`, `$GITHUB_ENV` or `$GITHUB_PATH` as `key=value` can add
lines of its own with a newline. Reduce it to a safe set of characters first
(`"${BRANCH//[^A-Za-z0-9._-]/-}"`), or write it between a random delimiter:

```bash
delimiter="END_$(openssl rand -hex 12)"
printf 'branch<<%s\n%s\n%s\n' "$delimiter" "$BRANCH" "$delimiter" >> "$GITHUB_OUTPUT"
```

`pull_request_target` and `workflow_run` run with the base repository's secrets; in them, never check
out or execute the pull request's code. Untrusted code is built under `pull_request`.

## Permissions

`contents: read` at the top. A job that comments asks for `pull-requests: write`, a job that uploads
code scanning results for `security-events: write`, and only the job that talks to the cloud for
`id-token: write`. A called workflow can never have more than its calling job grants, so the caller
grants what the callee's jobs declare, no more. Without a `permissions:` block a workflow inherits the
repository default and breaks — or over-reaches — when that default changes.

## Tokens

- **Cloud**: the job requests an OIDC token and assumes a role whose trust policy names the
  repository, and for a deploy the environment (`repo:<owner>/<repo>:environment:production`). There
  is no cloud key among the repository's secrets.
- **GitHub beyond `GITHUB_TOKEN`** (another repository's code, a comment as a bot, a push that must
  trigger workflows): `actions/create-github-app-token` right before it is needed, with `repositories`
  listed and the smallest `permission-*` that works. The App's key is a secret; runs started by
  Dependabot see only Dependabot secrets, so it is stored there too when those runs need it. Give the
  App no `workflows` permission unless a job really edits workflow files.
- **No personal access tokens.**

## Values

No credential, account ID or ARN in a workflow file. They come from secrets and variables, or from
the secret manager through its action (`../../../references/stack.md`).
