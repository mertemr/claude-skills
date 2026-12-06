# Modules: design, tests, releases

Template: `templates/module/` — a CloudWatch log group with optional KMS encryption and optional
metric filters. Copy the shape, not the resource.

## Layout

`versions.tf`, `variables.tf`, `main.tf`, `outputs.tf`, `README.md`, `tests/`, and the committed
lock file. In a repository of many modules, each top-level folder is one module and its folder name
is its tag prefix; a new folder name must not be an existing one plus a suffix, or tag globs collide.

## Interface

- **`name`** is required and is the default for every name the module derives — never a prefix it
  forces. Every derived name, and the `Name` tag, can also be passed in as-is. That is what lets an
  existing resource be adopted with `import` instead of being replaced: the module must be able to
  reproduce the name it already has.
- **`environment`** labels; it never changes behaviour.
- **`tags`** is the last variable and is merged last, so a caller's value — `Name` included — wins
  over the module's defaults (`ManagedBy`, `Project`, `Environment`, and the AWS service name).
- **One optional feature, one nullable object**, `default = null`, with `optional(type, default)`
  attributes; the resources behind it are counted on `var.x == null`. Not a cluster of booleans that
  only make sense together.
- **`validation`** on anything with a fixed set of values or a range the API would reject late.
- A value with an established name in another module keeps that name here.
- A `lifecycle` setting that must depend on an input is two resources with opposite counts; Terraform
  does not accept a variable inside `lifecycle`.

## Composition

A module built from other modules calls them by released source, never `../other`, so it can be
released on its own. The leaf is written, tested and released first; the composite follows in its own
change. Its README says how to drop down to the leaves when the composite does not fit, and the
leaves accept every name the composite fixes.

## Tests

`terraform test` with `mock_provider` and `command = plan`: nothing is created and no credentials are
needed, so the tests run anywhere. A module without `tests/` is not finished.

- Assert what the module decides — names, counts, tags, which optional resource exists — not values
  the provider computes, which the mock invents.
- An attribute that is optional and computed is unknown at plan time even when the module sets it to
  `null`; assert on an output the module derives instead.
- Each `validation` gets a run that it rejects (`expect_failures`) and a run at the edge it accepts.
- One run proves adoption: existing names passed in come out unchanged in the plan.
- A new input, branch or validation arrives with its run in the same change; runs are named after the
  behaviour so a failure reads as the bug.
- After a failed run the rest of the file is skipped; read the first failure.

```bash
cd <module> && terraform fmt -check && terraform init -backend=false && terraform validate && terraform test
```

## README and changelog

The README gives a usage block with a pinned source, an inputs table and an outputs table that match
the code exactly (hand-written or `terraform-docs`, updated in the same commit), and notes on what the
module replaces or interacts with. The changelog keeps an `Unreleased` section by kind (Added,
Changed, Fixed, Removed), each line naming the module and what a caller must do.

## Releases

Tags are the versions: `<module>-v<semver>`, or `v<semver>` for a single-module repository. CI tags
each module whose `.tf` changed since its last tag, at the highest bump the merged PR labels ask for:

| Label | Bump |
| --- | --- |
| `breaking-change` | major |
| `feature` | minor |
| anything else | patch |
| `do-not-merge` | none; it waits for the next release |

Breaking means a caller's next `init` can fail or its plan can replace something: an input or output
removed, renamed or retyped, a validation tightened or added, a default that changes what is created.
Callers pin `~> major.minor`, so a breaking change under a smaller label reaches all of them at once.
A first release is `v1.0.0`. When a registry publishes from tags, creating its entry is a person's
step; say that it is needed.
