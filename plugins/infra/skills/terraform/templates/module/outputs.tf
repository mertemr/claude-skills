output "name" {
  description = "The log group's name, for task definitions and subscriptions."
  value       = aws_cloudwatch_log_group.this.name
}

output "arn" {
  description = "The log group's ARN, for IAM statements."
  value       = aws_cloudwatch_log_group.this.arn
}

output "encrypted_with_kms" {
  description = "Whether a customer-managed key encrypts the group."
  value       = var.encryption != null
}

output "metric_names" {
  description = "Metric name per filter key."
  value       = { for key, filter in var.metric_filters : key => coalesce(filter.metric_name, key) }
}
