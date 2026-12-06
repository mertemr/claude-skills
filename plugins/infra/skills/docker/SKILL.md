---
name: docker
description: How container images and local compose stacks are built - small and non-root, every input pinned or verified, secrets never in a layer, one process that handles signals, a health endpoint, native multi-arch builds, and a check script that inspects the built image. Use when writing, reviewing or debugging a Dockerfile, .dockerignore, compose file, bake file or entrypoint, or an image that is too big, builds slowly, runs as root, will not start, or fails a hadolint or Trivy check, even if the user only says "Dockerfile yaz", "imajı küçült", "build çok yavaş", "compose ayağa kaldır", "container açılmıyor", "permission denied" or pastes one of these files.
---

# Docker

The registry and the runtime images ship to are in `../../references/stack.md`. What is refused
rather than warned about is `../../references/guardrails.md`.

## Before writing

Look at what the repository has — its Dockerfiles, `.dockerignore`, compose and bake files, the CI
job that builds them — and say in one line whether this is a new image, a change, or a review. An
existing file is changed in place: the stage names, ports, environment variable names and health
path it has are what CI and the running service depend on. Templates in `templates/` are for new
images only, and are cut down to what the service needs.

| Building | Read | Template |
| --- | --- | --- |
| A Python service or worker | `references/images.md` (Python) | `templates/Dockerfile.python` |
| A Node service | `references/images.md` (Node) | `templates/Dockerfile.node` |
| A Rust or other static binary | `references/images.md` (static) | `templates/Dockerfile.rust` |
| Anything pulled from outside a package manager | `references/images.md` (outside inputs) | — |
| A local stack | `references/compose.md` | `templates/compose.yaml` |
| Several images, or a long `docker buildx build` line | — | `templates/docker-bake.hcl` |
| The CI build, push and scan | `references/ci.md` | — |

## The rules, by what they protect

**What runs.** A numeric, non-root user (`USER 1000:1000`; distroless images use their own `nonroot`,
65532). The application code belongs to root and the process cannot change it; only the directories
it writes to at run time are given to its user. A shell and package manager in the final image only
when the language needs them — a static binary ships on distroless.

**What it is built from.** Base images, helper images and installers are pinned to a version, with
the version as an `ARG` at the top; floating tags and bare majors are not used. The build stage and
the final stage use the same base version, or copied files break at import. A digest pin for an
image whose tag moves (distroless). OS packages ride on the base image's pin.

**What it carries.** No secret in a layer: build-time credentials come through
`RUN --mount=type=secret`, never `ARG`, `ENV`, a copied file or a global git config. The build
context is an allowlist (`templates/dockerignore`): everything is excluded, then the paths the build
reads are let back in. Anything downloaded outside a package manager is checked against a
signature, checksum or fingerprint before it is used.

**How it starts.** One process, as PID 1, receiving `SIGTERM`: exec-form `ENTRYPOINT`/`CMD`, and an
entrypoint script — only when something must happen first — that ends in `exec "$@"`. No migrations,
asset builds or calls to other services during the image build; those are one-off jobs run from the
same image.

**How it is watched.** An HTTP service answers `GET /health` with 200 without touching its
dependencies; a readiness check that does touch them is a second path. The health check is
configured in the runtime (task definition, compose), not with `HEALTHCHECK` in the Dockerfile.

**How fast it builds.** Dependency manifests before source, so a code change keeps the dependency
layer; cache mounts for every package manager; each architecture built on its own runner and merged
into one tag, never emulated.

## Checking

`scripts/check-image.py` — copy it into the repository the first time.

```bash
python3 scripts/check-image.py lint                       # hadolint, buildx --check, compose config, bake --print
python3 scripts/check-image.py inspect <image>            # user, health check, history, writable code
python3 scripts/check-image.py run <image> --health /health --port 8000 --env-file docker/smoke.env
```

Without Docker running, only the file checks run; say that the image was not built or inspected.

## Reviewing

Read in this order and stop at the first group that has findings worth fixing before the rest:

1. A secret in a layer, in history or in the context; an unverified download.
2. A build that is not reproducible: floating versions, base mismatch between stages.
3. Root at run time, writable code, a shell wrapper around the process, work done at build time that
   belongs to a job.
4. Size and speed.

Each finding: file and line, what goes wrong and when, and the line that fixes it. An existing image
is evidence of what runs, not of what is right.
