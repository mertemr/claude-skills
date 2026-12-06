# Plan only, provider mocked: runs without credentials and creates nothing.
# Each run checks one decision the module makes, and is named after it.

mock_provider "aws" {}

variables {
  name        = "/ecs/api-production"
  environment = "production"
}

run "keeps_thirty_days_unless_told_otherwise" {
  command = plan

  assert {
    condition     = aws_cloudwatch_log_group.this.retention_in_days == 30
    error_message = "Default retention should be 30 days."
  }
}

run "leaves_encryption_to_the_service_by_default" {
  command = plan

  assert {
    condition     = aws_cloudwatch_log_group.this.kms_key_id == null && !output.encrypted_with_kms
    error_message = "No KMS key should be set when encryption is null."
  }
}

run "uses_the_given_kms_key" {
  command = plan

  variables {
    encryption = { kms_key_arn = "arn:aws:kms:eu-west-1:111122223333:key/example" }
  }

  assert {
    condition     = aws_cloudwatch_log_group.this.kms_key_id == "arn:aws:kms:eu-west-1:111122223333:key/example" && output.encrypted_with_kms
    error_message = "The KMS key passed in should be the one used."
  }
}

run "names_a_metric_after_its_filter_unless_given_one" {
  command = plan

  variables {
    metric_filters = {
      errors = { pattern = "ERROR", namespace = "api" }
      slow   = { pattern = "[..., ms > 1000]", namespace = "api", metric_name = "SlowRequests" }
    }
  }

  assert {
    condition     = length(aws_cloudwatch_log_metric_filter.this) == 2
    error_message = "One metric filter per entry."
  }

  assert {
    condition     = output.metric_names["errors"] == "errors" && output.metric_names["slow"] == "SlowRequests"
    error_message = "A metric is named after its key unless metric_name is set."
  }
}

run "caller_tags_win_over_the_defaults" {
  command = plan

  variables {
    tags = { Environment = "staging-copy", Owner = "me" }
  }

  assert {
    condition     = aws_cloudwatch_log_group.this.tags["ManagedBy"] == "Terraform" && aws_cloudwatch_log_group.this.tags["Owner"] == "me"
    error_message = "Defaults and caller tags should both be present."
  }

  assert {
    condition     = aws_cloudwatch_log_group.this.tags["Environment"] == "staging-copy"
    error_message = "A caller's tag should override the default of the same key."
  }
}

run "adopts_an_existing_group_as_it_is" {
  command = plan

  variables {
    name = "/aws/ecs/legacy-api"
    tags = { Name = "Legacy API logs" }
  }

  assert {
    condition     = aws_cloudwatch_log_group.this.name == "/aws/ecs/legacy-api" && aws_cloudwatch_log_group.this.tags["Name"] == "Legacy API logs"
    error_message = "An existing name and Name tag must come through unchanged, or the import becomes a replace."
  }
}

run "rejects_a_retention_cloudwatch_does_not_offer" {
  command = plan

  variables {
    retention_in_days = 15
  }

  expect_failures = [var.retention_in_days]
}

run "accepts_the_longest_retention" {
  command = plan

  variables {
    retention_in_days = 3653
  }

  assert {
    condition     = aws_cloudwatch_log_group.this.retention_in_days == 3653
    error_message = "3653 days is valid and must stay accepted."
  }
}
