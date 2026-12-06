# log-group

A CloudWatch Logs group with a retention period, optional customer-managed KMS encryption, and
optional metric filters.

```hcl
module "api_logs" {
  source = "git::https://github.com/<owner>/<modules>.git//log-group?ref=log-group-v1.0.0"

  name              = "/ecs/api-production"
  environment       = "production"
  retention_in_days = 90

  metric_filters = {
    errors = { pattern = "ERROR", namespace = "api" }
  }
}
```

## Inputs

| Name | Description | Type | Default | Required |
| --- | --- | --- | --- | --- |
| `name` | Log group name, used as given so an existing group can be imported unchanged. Also the Project tag. | `string` | — | yes |
| `environment` | Environment label for the Environment tag. Changes nothing else. | `string` | — | yes |
| `retention_in_days` | How long events are kept; 0 keeps them forever. One of the values CloudWatch accepts. | `number` | `30` | no |
| `encryption` | `{ kms_key_arn }` to encrypt with a customer-managed key; `null` for service-managed encryption. | `object` | `null` | no |
| `metric_filters` | Filters keyed by name: `pattern`, `namespace`, optional `metric_name` (defaults to the key) and `value` (defaults to `"1"`). | `map(object)` | `{}` | no |
| `tags` | Merged over the module's defaults; a caller's value, `Name` included, wins. | `map(string)` | `{}` | no |

## Outputs

| Name | Description |
| --- | --- |
| `name` | The log group's name. |
| `arn` | The log group's ARN. |
| `encrypted_with_kms` | Whether a customer-managed key encrypts the group. |
| `metric_names` | Metric name per filter key. |

## Notes

- The key in `encryption` must allow the CloudWatch Logs service principal of the region to use it,
  or creating the group fails.
- Adopting a group a service already writes to: pass its exact name and `import` it; the plan must
  show no replacement.
