# Reusable workflows and actions, and the workflows that call them

## A reusable workflow is an interface

Its `on.workflow_call` block — inputs, secrets, outputs — is a contract with every repository that
calls it. Read it from the ref the callers use, not from a local branch:
`git fetch origin && git show origin/main:.github/workflows/<file>`.

- **Only additive changes.** A new input or secret is optional with a default. Nothing is removed,
  renamed, retyped or made required, and a default that callers rely on does not change. To rename,
  add the new input and keep the old one working, marked deprecated in its description; a retired
  secret stays declared, optional and ignored.
- **How callers pin it is the blast radius.** Called by branch, a merge reaches every caller at once
  and the only rollback is another commit. Called by tag, callers move when they choose. Decide per
  repository and say which in its README.
- **A change in behaviour lists the callers it reaches** in the commit body
  (`gh search code "<file>@" --owner <owner>`).

Template: `templates/deploy.yml`.

## Writing one

- Inputs and outputs in `kebab-case`, each with `description` and `type`; optional ones with a
  `default` (`""` for an empty string). Booleans are `type: boolean` and tested bare in `if:`.
- Secrets each with a `description` and an explicit `required:`.
- `permissions: contents: read` at the top; each job declares its own, minimal.
- Every job has `name`, `runs-on` and `timeout-minutes`. A self-hosted or large runner label is an
  input with a default, so a caller with other runners can change it.
- `defaults: run: shell: bash` so every script runs with `-eo pipefail`.
- A deploy has `concurrency` built from its inputs and repository with `cancel-in-progress: false`.
  Inside a called workflow `github.workflow` is the caller's name, so it cannot tell two deploys apart
  on its own. Cancelling superseded PR runs is the caller's job.
- Results a person reads go to `$GITHUB_STEP_SUMMARY`. A PR comment is one comment, found and edited
  on each run, not a new one per push.
- Notifications are best effort: a missing webhook or a failed post is a warning, never a failed job.
  A security check is the opposite: it fails when it is told to.
- A pipeline made of reusable workflows is a thin file of `uses:` jobs. A job after an optional one
  runs on `!cancelled() && needs.<a>.result == 'success' && needs.<b>.result != 'failure'`, because a
  plain `needs:` treats a skipped job as a reason to skip.

## Actions

Under `.github/actions/<name>/`, each with a README (what it does, inputs, outputs, when it fails).
A composite action takes string inputs only — `"true"` / `"false"`, compared as strings — and every
`run:` step names its shell; logic longer than a few lines is a script next to `action.yml`, found
through `github.action_path`, with a test when it branches. A JavaScript action needs no build step
when it has no dependencies; with dependencies, the built `dist/` is committed with the source change.

## The workflows that call them

Template: `templates/ci.yml`.

- The environment comes from the right field: on `push` the branch (`github.ref_name`), on
  `pull_request` the branch it merges into (`github.base_ref`). `github.ref` on a pull request is the
  merge ref, so a check meant for production would quietly use testing's settings.
- Every `with:` key exists in the callee's inputs on the ref being called; an unknown key fails the
  run when it starts.
- The calling job's `permissions:` grant what the callee's jobs need and nothing more.
- Secrets by name, only those declared; a callee that declares none gets no `secrets:` key.
- A required check has no `paths` or `paths-ignore` filter: a PR that skips it waits forever. Deploys
  ignore `.github/**`, so changing a workflow is tested on a PR or by `workflow_dispatch`, not by a
  surprise deploy.
- Versions and commands come from the repository (`.node-version`, `packageManager`, `.python-version`,
  `uv.lock`, the scripts in `package.json`); a missing one fails rather than falling back to a guess.

## Around them

- **Dependabot** (`templates/dependabot.yml`): monthly, with a cooldown, grouped by patch / minor /
  security, majors one at a time; `github-actions` for the root and each local action; a repository
  of your own that you call by branch is ignored. Patch updates can merge themselves once checks pass.
- **CODEOWNERS** when workflow changes need a second reviewer: `/.github/workflows/**` (the single-star
  form misses subfolders); a later catch-all line overrides an earlier one, because the last match wins.
- **Labels**, if a labeler runs: namespaced (`type/`, `area/`) and created in advance — a label the
  labeler has to create appears grey and unexplained.
