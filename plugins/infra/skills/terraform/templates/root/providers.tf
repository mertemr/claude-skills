# Credentials come from where the run happens (CI's OIDC role, a local profile), never from here.
provider "aws" {
  region = var.region

  default_tags {
    tags = merge(
      {
        ManagedBy   = "Terraform"
        Project     = var.service
        Environment = var.environment
      },
      var.extra_tags,
    )
  }
}
