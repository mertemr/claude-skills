# The stack — the one place providers are named

Every `infra` skill speaks in roles: *the cloud*, *the container registry*, *the runtime*, *the
secret manager*, *the state backend*. This file says which product fills each role today. When a
provider changes, this file changes and the skills do not; a skill that names a product outside an
example is a bug.

The repository wins: when a repo already uses something else for a role, follow the repo and say so
in one line. This table is the default for new work and the tie-breaker when the repo is silent.

## Today

| Role | Today | Used as |
| --- | --- | --- |
| Cloud | AWS | Region from the repo (provider block, CI variables); none set → ask, never assume |
| Runtime | ECS on Fargate, ARM64 (Graviton) first, Fargate Spot for what tolerates interruption | Kubernetes only when asked |
| Container registry | ECR, one repository per service | Images also on GHCR when they are public |
| CI and its cloud access | GitHub Actions, assuming a cloud role through OIDC | No long-lived cloud keys in CI or in a state backend |
| Secret manager | Infisical | Read-only from Terraform; injected at run time everywhere else |
| IaC | Terraform `~> 1.14` | Backend per repo (below) |
| State backend | The repo's choice: S3 with native locking, or a hosted backend | Never local state for anything shared; never state in git |

## The secret manager, by role

What a skill means when it says each of these, and what it is today:

| A skill says | Today (Infisical) |
| --- | --- |
| *Run with secrets* — inject into one process, nothing on disk | `infisical run --env=<env> -- <command>` |
| *Deliver secrets to a running service* | an Infisical secret sync into the cloud's secret store — AWS Secrets Manager, one JSON secret `<project>/<environment>` — read by the task definition's `secrets` with `valueFrom` |
| *Read secrets in CI* | the Infisical GitHub Action with OIDC machine identity, else client id/secret as CI secrets |
| *The environment slug for local work* | `dev` |
| *Secrets as files* | `infisical export --format=dotenv` into a gitignored path, only where a tool cannot take env |

Swapping it is filling this table again — Doppler (`doppler run --`, its sync to AWS Secrets
Manager), Vault (`envconsul`, Vault Secrets Operator or a sync job), or AWS Secrets Manager itself as
the source of truth — and nothing else moves. The runtime always reads the cloud's secret store by
reference, so a swap changes what fills that store, not the infrastructure code. The rules around it
never change:

- **Secrets reach a running service by reference** (`valueFrom` of a secret ARN), read by that
  service's own execution role. A secret value is never a plain environment variable in a task
  definition, where anyone allowed to describe it can read it.
- **Terraform never reads secret values** — what it reads lands in the state and the plan. It
  references secrets by ARN. The one exception is a resource argument that itself needs a value (a
  provider token, a database master password); prefer a generated, managed password
  (`manage_master_user_password`) over reading one.
- Secrets are never written back by Terraform. A value Terraform computes is an output, or a
  non-secret environment variable.
- Nothing secret in a tracked file, an image layer, an `ARG`/`ENV`, a plan file or a log.
- A secret found in a tracked file is rotated first, then removed. Removing it alone is not a fix.

## Environments

Names come from the repo (branches, workspace or state keys, the secret manager's environments). A
repo with none yet uses `local`, `testing`, `production`. A request saying `staging`, `test` or
`prod` is mapped to the repo's names out loud in one line, never answered by creating a new one.
`local` is a developer machine and is never a deploy target.
