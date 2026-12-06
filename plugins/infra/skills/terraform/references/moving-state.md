# Moving resources without replacing them

Restructuring — copied modules into released ones, one module split in two, a resource handed to
another state, something taken out of Terraform — has to plan as moves. A plan that destroys and
creates something running is a failed refactor, however clean the code looks.

## How to go about it

1. Write down every resource the change touches: its address today, its real name and ID (from
   `terraform state list` / `state show` and the cloud, read-only).
2. Write the new code with inputs that reproduce those real names. A module deriving a name its own way
   is the usual cause of a replace.
3. Add the blocks below in the same change.
4. Plan with exactly the values the real apply will have.
5. Accept the plan only as described at the end of this file; anything else is fixed in code.
6. One environment per change, the least important first.

## Within one state

```hcl
moved {
  from = aws_ecs_service.api
  to   = module.service.aws_ecs_service.this[0]
}
```

A `moved` block in the root can point into any depth of module, released ones included. When one is
rejected, the address is wrong — a missing index or key, a wrong module name — so correct it; never
fall back to letting the resource be recreated.

## Between states

`moved` cannot cross states. The receiving state imports the resource and the giving state forgets it,
both in one change:

```hcl
# receiving state
import {
  to = module.logs.aws_cloudwatch_log_group.this
  id = "/ecs/api-production"
}

# giving state
removed {
  from = aws_cloudwatch_log_group.api
  lifecycle {
    destroy = false
  }
}
```

Apply the receiving state first, then the giving one; nothing else applies to the resource in between.

## Out of Terraform

What Terraform should stop managing is `removed` with `destroy = false`: reversible, where a destroy is
not. Before deleting the real thing by hand, find out whether anything still reads it. A resource that
wrote values somewhere for others to read is replaced by outputs, or — for secrets — by the secret
manager filling the cloud's secret store (`references/roots.md`).

## Accepting the plan

Accept only when:

- no running service, database, file system, bucket, CDN distribution, log group, registry repository
  or DNS / service-discovery record is replaced or destroyed;
- resources leaving Terraform show as "will no longer be managed";
- what is added is what was asked for, plus new task definition revisions.

Normal and harmless: a task definition replaced (every change is a new revision); a grace period going
null on a service without a load balancer.

## What turns a move into a replace

- **A name built from a CI variable** — the service name CI passes differs from the one in the code;
  plan with CI's value.
- **Derived names** — service, task family, container name. A container rename also touches the load
  balancer and service-discovery settings that point at it.
- **Log groups** created by a module under its own naming scheme; pass the old name or adopt it.
- **Order inside a resource** — a service-discovery service whose DNS records were created in another
  order than the module declares is replaced; adopt it through a module that takes the order or the
  existing ARN.
- **Scaling** — with autoscaling the service lives at another address and ignores `desired_count`;
  without it, Terraform resets a hand-scaled service. Set `desired_count` to what is running first.
- **Containers beside the main one** losing environment they used to inherit.
- **A log stream prefix** change silently breaking the queries and metric filters that matched it.
