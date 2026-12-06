locals {
  default_tags = {
    ManagedBy   = "Terraform"
    Project     = var.name
    Environment = var.environment
    Service     = "logs"
  }
}

resource "aws_cloudwatch_log_group" "this" {
  name              = var.name
  retention_in_days = var.retention_in_days
  kms_key_id        = var.encryption == null ? null : var.encryption.kms_key_arn

  tags = merge(local.default_tags, { Name = var.name }, var.tags)
}

resource "aws_cloudwatch_log_metric_filter" "this" {
  for_each = var.metric_filters

  name           = each.key
  log_group_name = aws_cloudwatch_log_group.this.name
  pattern        = each.value.pattern

  metric_transformation {
    namespace = each.value.namespace
    name      = coalesce(each.value.metric_name, each.key)
    value     = each.value.value
  }
}
