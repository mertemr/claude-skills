# infra

```bash
claude plugin marketplace add mertemr/claude-skills
claude plugin install infra@mertemr
```

How container images, Terraform and GitHub Actions are written. The skills load when the work matches
— a Dockerfile open, a `.tf` file pasted, a zizmor finding — or by name.

| Skill | Covers | Ships |
| --- | --- | --- |
| [`/infra:docker`](skills/docker/SKILL.md) | Non-root images with read-only code, pinned or verified inputs, build secrets, one process that handles signals, a health path, an allowlist build context, native multi-arch builds, local compose stacks, CI build and scans | Dockerfiles for Python (uv, `/opt/venv`), Node (`pnpm fetch`, offline install) and Rust (static, distroless), an entrypoint that waits for `WAIT_FOR`, `compose.yaml`, bake file, `check-image.py` |
| [`/infra:terraform`](skills/terraform/SKILL.md) | Pins, state, values read from other states, adoptable names, tags merged last, nullable feature objects, secrets by reference only, least privilege, mocked plan-only tests, tag releases, moving resources without a replace, reading every plan | A `log-group` module with tests, a service root split by concern with its own execution role |
| [`/infra:actions`](skills/actions/SKILL.md) | SHA pins, permissions per job, untrusted values kept out of scripts and output files, OIDC and GitHub App tokens, reusable workflows as contracts, the workflows that call them, Dependabot, actionlint / zizmor / pinact | `ci.yml`, a reusable `deploy.yml`, `zizmor.yml`, `dependabot.yml` |

## Providers live in one file

The skills speak in roles — the cloud, the runtime, the registry, the secret manager, the state
backend. [`references/stack.md`](references/stack.md) says what fills each role today: AWS (ECS on
Fargate, ECR), Infisical, Terraform with a backend each repository picks, GitHub Actions with OIDC.
Moving to another cloud or secret manager means filling that table again; the skills stay as they are.

Terraform never touches secret values: the secret manager syncs them into the cloud's secret store,
and a task reads each one by reference with its own execution role. So no secret is in the state, the
plan or the task definition, and changing the secret manager changes what fills that store, not the
infrastructure code.

A repository that already uses something else for a role wins over the table.

## Warn, do not refuse

A request that breaks a rule gets the rule named and the compliant form shown, then it is done as
asked. The few things refused instead are in [`references/guardrails.md`](references/guardrails.md).

## Tools

| Skill | Needs |
| --- | --- |
| docker | Docker with Buildx, Python 3; hadolint, or Docker to run it from its image |
| terraform | Terraform `~> 1.14`; read access to the state backend to plan |
| actions | `actionlint`, `zizmor`, `pinact`, `gh` signed in |

A missing tool is a check that did not run, never one that passed.
