# What other states and pipelines read about this service. Nothing is written into the secret manager.
output "service_name" {
  value = module.service.service_name
}

output "image" {
  value = local.image
}

output "execution_role_arn" {
  value = aws_iam_role.execution.arn
}
