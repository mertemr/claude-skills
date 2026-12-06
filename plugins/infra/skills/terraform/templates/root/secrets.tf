# The secret manager keeps this service's secrets in one cloud secret per environment,
# "<service>/<environment>", as JSON keys. Terraform looks up only the secret's ARN, so no value
# reaches the state or the plan; the runtime resolves each reference when a task starts.
data "aws_secretsmanager_secret" "service" {
  name = "${var.service}/${var.environment}"
}

locals {
  # KEY => "<arn>:KEY::" — the JSON key form of valueFrom. Names only; values never appear here.
  secret_refs = {
    for key in var.secret_keys : key => "${data.aws_secretsmanager_secret.service.arn}:${key}::"
  }
}
