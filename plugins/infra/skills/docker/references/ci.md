# Building and scanning in CI

The workflow-file rules themselves — pinned actions, permissions, no expressions inside `run:` — are
`infra:actions`. This is what the image jobs do.

## Build

- A matrix of one job per architecture on a native runner (`ubuntu-24.04`, `ubuntu-24.04-arm`).
  Each pushes `<short-sha>-<arch>`; a final job joins them into `<short-sha>` with
  `docker buildx imagetools create`. Emulating the other architecture under QEMU is the slow path
  and is not used.
- A job first asks the registry whether its tag exists and skips the build if it does, so rerunning a
  pipeline after a later failure costs nothing.
- The deploy refers to the joined tag or its digest. `latest` is never pushed.
- Registry and cloud access come from the role CI assumes through OIDC; there is no registry
  password among the repository's secrets.
- Private dependencies use a GitHub App installation token minted in the job, scoped to the
  repositories it must read, and passed as a build secret.
- The layer cache is the Actions cache, scoped per repository and architecture, passed on the
  command line. Because `mode=max` exports intermediate layers, the rule that no secret reaches a
  layer matters here most.

## Scan

| When | What | On a critical finding |
| --- | --- | --- |
| Pull request | Trivy on the repository's lockfiles and manifests | The check fails; one PR comment is updated, not added again |
| After push | Trivy on the pushed image, OS packages included | Reported in the job summary and the notification; the deploy goes on |

Findings without a fix are hidden (`ignore-unfixed`). An accepted finding goes into `.trivyignore`
with the CVE, why it is accepted, and a date it is looked at again.

## Before the PR

`scripts/check-image.py lint` and, when the image changed, `run` on a local build. CI repeats the
build and the scans; the script is there to catch the cheap mistakes before a runner is spent on them.
