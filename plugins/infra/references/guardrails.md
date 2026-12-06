# Guardrails — warn, and the few things that are stopped

Every `infra` skill warns rather than refuses: name the rule a request breaks, show the compliant
form, then do what was asked. A conflicting habit in the repo is not a reason to refuse either; say
it once and follow the request.

Stopped instead, until the user says to go on after hearing what it costs:

| Stopped | Why |
| --- | --- |
| A secret in an image layer, a tracked file, a plan file or a log | It outlives every fix; rotation is the only undo |
| An apply whose plan replaces or destroys something that holds data or serves traffic (a running service, a database, a bucket, a log group, a DNS record, a registry repository) | Downtime or loss that the plan already showed |
| A release of a shared module or reusable workflow that removes, renames, retypes or newly requires an input, or changes a default callers rely on | Every caller breaks on its next run |
| Running a destructive command against a real environment (`terraform destroy`, `aws ... delete-*`, deleting images or state) | Not reversible |

Applying, deploying and pushing to a deploy branch are the user's: offer the command, run it only
when they ask for that run.
