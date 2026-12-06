# Images, by language

## Picking the base

Start from the language's official image on Alpine, pinned to both the language and the Alpine
release (`python:3.13-alpine3.22`). Move to the Debian `-slim` variant when musl costs something
measurable — a dependency without a musl wheel that compiles for minutes, a vendor binary built for
glibc — and write that reason as the first comment in the Dockerfile. A compiled binary needs no
language runtime at all: build it static and ship it on distroless.

## Python

Template: `templates/Dockerfile.python`.

- **A virtual environment at `/opt/venv`**, built in the `deps` stage and copied whole into
  `runtime`. The runtime gets the interpreter from its own base image (same tag as `deps`) and puts
  `/opt/venv/bin` first on `PATH`; it never sees uv, compilers or `-dev` packages.
- **uv, pinned** (`ghcr.io/astral-sh/uv:<version>` as a stage), with `UV_FROZEN=1` so a lockfile out
  of date fails the build instead of being re-resolved, `UV_COMPILE_BYTECODE=1` for a faster first
  start, `UV_LINK_MODE=copy` because the cache is a mount, and `UV_PYTHON_DOWNLOADS=never` so the
  base image's Python is the one used.
- **Two syncs**: first `uv sync --no-install-project` with only `pyproject.toml` and `uv.lock` bound
  in — the slow layer, kept while only code changes — then the project itself after the source is
  copied.
- **Private git dependencies**: the token arrives as a BuildKit secret and becomes a URL rewrite for
  that one `RUN` through `GIT_CONFIG_COUNT` / `GIT_CONFIG_KEY_n` / `GIT_CONFIG_VALUE_n` environment
  variables, so nothing is written to a git config file in the layer. Locally the secret is
  `gh auth token`; in CI a short-lived GitHub App token.
- **Serving**: a WSGI or ASGI server from the venv (`gunicorn`, `uvicorn`), configured by a file in
  the repository, never Django's `runserver`. `collectstatic` and migrations are jobs, not build steps.

## Node

Template: `templates/Dockerfile.node`.

- **Even-numbered (LTS) majors only**, pinned to the minor.
- **pnpm at the version `packageManager` names** in `package.json`; a missing field is added, not
  worked around.
- **`pnpm fetch` from the lockfile alone** fills the store in a layer that depends only on
  `pnpm-lock.yaml`; the install after the source copy is then `--offline`. `pnpm prune --prod`
  removes the build-time dependencies before the runtime stage copies `node_modules`.
- **The runtime stage is a fresh `node` image**, not the build stage: no pnpm, no source, no
  compiler. It runs as the image's own `node` user (already UID 1000 — do not create another).
- **Signals**: Node as PID 1 ignores `SIGTERM` unless the app handles it. Handle it in the app
  (NestJS `enableShutdownHooks()`), or let the runtime start an init process (`init: true` in
  compose, `initProcessEnabled` on ECS).
- **Private registries**: `.npmrc` refers to `${NPM_TOKEN}`, and the token is a secret mount on the
  steps that install.

## Static binaries (Rust, Go)

Template: `templates/Dockerfile.rust`.

- Built on Alpine (musl) so the binary is static; `--locked` so `Cargo.lock` is honoured.
- The target directory is a cache mount, so the binary is copied out of it in the same `RUN`.
- Shipped on `gcr.io/distroless/static-debian12:nonroot`, pinned by digest in the repository's copy.
  No shell: smoke checks run the binary itself (`--version`).
- Go is the same shape: `CGO_ENABLED=0`, `-trimpath`, module and build caches as mounts.

## Outside inputs

A driver, certificate or binary that does not come from a package manager gets its own small stage
that fetches it and proves it is the expected file — `gpg --verify` against the vendor's key,
`sha256sum -c` against a published checksum, or `openssl x509 -fingerprint` against a recorded
value — and fails the build otherwise. The final stage copies only the verified result. A source
that is unreliable at build time is replaced by a copy committed under `docker/` and verified the
same way. Downloads choose their file by `TARGETARCH` and fail on an architecture they do not know.
