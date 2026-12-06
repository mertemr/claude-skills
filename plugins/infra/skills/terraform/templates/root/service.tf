locals {
  # Keep the repository's existing rule about a leading "v": changing it changes every image tag.
  image = "${data.terraform_remote_state.shared.outputs.repository_url}:${trimprefix(var.image_tag, "v")}"

  # Plain settings Terraform knows. Anything secret is a name in var.secret_keys instead.
  settings = {
    APP_ENV    = var.environment
    AWS_REGION = var.region
  }
}

# Your ECS service module, pinned to a release tag.
module "service" {
  source = "git::https://github.com/<owner>/<modules>.git//ecs-service?ref=ecs-service-v1.0.0"

  name        = var.service
  environment = var.environment

  cluster_arn        = local.platform.cluster_arn
  subnet_ids         = local.platform.private_subnet_ids
  security_group_ids = [local.platform.internal_security_group_id]
  execution_role_arn = aws_iam_role.execution.arn

  image            = local.image
  cpu              = var.cpu
  memory           = var.memory
  cpu_architecture = "ARM64"
  desired_count    = var.desired_count
  container_port   = 8000
  environment_vars = local.settings
  secrets          = local.secret_refs

  capacity = {
    on_demand_base = 1
    spot_weight    = 3
  }

  service_discovery = {
    namespace_id = local.platform.service_discovery_namespace_id
    dns_name     = var.service
  }
}
