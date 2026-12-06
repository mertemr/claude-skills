---
name: terraform
description: How Terraform is written and changed - pinned versions, state the repository chooses, platform values read rather than copied, names that let existing resources be adopted, tags merged last, optional features as nullable objects, secrets passed by reference and never through state, mocked plan-only module tests, tag releases, moving resources without replacing them, and reading every plan before it is applied. Use when writing, reviewing, refactoring or debugging Terraform, a module, its tests or its release, or a plan that wants to replace something running, even if the user only says "infra yaz", "modül ekle", "yeni servis için infra", "plan servisi silip yeniden oluşturuyor", "tftest yaz", "state taşı" or pastes a .tf file.
---

# Terraform

The cloud, the secret manager and the state backend are named in `../../references/stack.md`. What
is stopped rather than warned about — an apply that would replace something holding data or
traffic, a breaking module release, a secret in a file — is `../../references/guardrails.md`.

Two kinds of code, with different rules:

- **A module** is reused and released by tag. It has no backend and is never applied by itself.
- **A root** is applied: one state, one folder, calling modules at pinned versions.

| The task | Read | Template |
| --- | --- | --- |
| A new module, or a change to one; its tests; its release | `references/modules.md` | `templates/module/` |
| A service's infrastructure | `references/roots.md` | `templates/root/` |
| Moving resources between addresses, modules or states; adopting what exists | `references/moving-state.md` | — |

Read what the repository has first — its backend, its module sources, the versions it pins — and
follow it where this file does not forbid it.

## Always

- **Versions.** `required_version = "~> 1.14"`; each provider `~> <major>.<minor>` (`~> 0.<minor>.0`
  below 1.0); `.terraform.lock.hcl` committed. A module source is a release tag
  (`?ref=<module>-v1.4.0`) or a registry version `~> <major>.<minor>` — never a branch, never
  unpinned.
- **Nothing hardcoded that another state owns.** Network, cluster, shared roles and zones are read
  from that state or looked up by a data source. No account ID, ARN or resource ID literal outside
  examples and tests (`data.aws_caller_identity` gives the account).
- **No credentials in Terraform.** The provider takes them from where the run happens: CI's OIDC
  role, a local profile, the hosted backend. Never `access_key` / `secret_key` variables, never a
  real value in a committed `*.tfvars`, and a plan saved with `-out` is deleted after use — it holds
  every value in plain text.
- **Secrets by reference.** Terraform never reads a secret value: what it reads is stored in the state
  and printed in the plan. A container gets secrets as references the runtime resolves at start
  (`valueFrom`), and only that service's own execution role may read them. Terraform never writes
  into the secret manager.
- **Least privilege.** No IAM action `*` on resource `*`; statements are scoped to ARNs. A service's
  permissions are on its own role, never added to a shared one.
- **Encrypted and not public by default.** Storage encrypted at rest; ingress from anywhere only to a
  public load balancer on 443; a public bucket only on purpose, said out loud.

## Before any apply

Run the plan with the values the real apply will use (the variables CI sets, the image tag that is
running), and read it. Stop and fix the code — never "apply and see" — when it would:

- replace or destroy a running service, a database, a file system, a bucket, a log group, a DNS or
  service-discovery record, or a registry repository;
- destroy a secret something still reads;
- change something nobody asked to change.

The fix is a `moved`, `import` or `removed` block, or an input that matches what exists
(`references/moving-state.md`). When CI applies on merge, this reading happens before the merge.

## Reviewing

In order: secrets and credentials; anything a plan would destroy; version pins and module sources;
privilege and exposure; module conventions (`references/modules.md`). Each finding: file and line,
what breaks and when, and the line that fixes it.
