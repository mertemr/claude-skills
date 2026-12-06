# A service's infrastructure

Template: `templates/root/` — one service on the runtime from `../../../references/stack.md`, with its
secrets passed by reference.

## Folders and state

`infra/shared/` holds what every environment uses (the image repository); `infra/<environment>/`
holds one environment. Each folder is one state, keyed `<repo>/<folder>`. The environments differ in
the backend key and variable defaults, nothing else. A state keeps its key when its folder is renamed;
renaming state is its own deliberate change.

The template splits an environment root by concern, so a change touches one file:

| File | Holds |
| --- | --- |
| `versions.tf` | Terraform and provider pins, the backend |
| `providers.tf` | The provider, with default tags and no credentials |
| `platform.tf` | Values read from the platform's and the shared state |
| `secrets.tf` | The secret's ARN and the reference for each key the container reads |
| `iam.tf` | The service's own execution role, the only reader of its secret |
| `service.tf` | The image and the service module call |
| `variables.tf`, `outputs.tf` | Inputs CI sets, and what other states read |

## What reaches the container

- **The image**: the shared repository URL with the tag CI passes. If the repository strips a
  leading `v` from git tags, keep doing exactly that — changing it changes every tag.
- **Plain settings** Terraform knows (environment name, region, a bucket name) as environment
  variables.
- **Secrets as references**: the secret manager syncs this service's secrets into one cloud secret
  per environment, `<service>/<environment>`, as JSON keys. The root looks up that secret's ARN —
  metadata, not the value — and gives the container `KEY = "<arn>:KEY::"` for each name in
  `secret_keys`. Values never pass through Terraform, so they are in neither the state, the plan nor
  the task definition. A name is either a setting or a secret, never both.

## Shapes that come up

- **Internal service** reached by name inside the network: a service-discovery entry, no load
  balancer; a gRPC port next to HTTP.
- **Public service** behind a shared load balancer: a target group and a listener rule whose priority
  is free on that listener; a load balancer no state exports is found by name with a data source.
- **Worker**: no port, its own command, optionally a migration container that must finish before the
  main one starts. Extra containers in the task get only the environment and secrets passed to them.
- **Scaling**: target tracking on CPU, or scheduled actions that take a worker to zero at night.
  Adding scaling to a running service changes its address; it needs a `moved` block.
- **Capacity**: one on-demand task as a base, the rest on Spot, for anything that tolerates a task
  being stopped.

## How it is applied

CI sets the image tag, the service name and the environment as `TF_VAR_*`, assumes the deploy role
through OIDC and applies the environment folder. `infra/shared` is applied by hand, rarely. When CI
applies on merge, a change that could replace something is planned locally with CI's values before
the PR is merged.
