# Read, never re-created and never copied as literals: the platform's network, cluster and namespace,
# and this service's own cross-environment state (its image repository).
data "terraform_remote_state" "platform" {
  backend = "s3"
  config = {
    bucket = "<state bucket>"
    region = var.region
    key    = var.platform_state_key
  }
}

data "terraform_remote_state" "shared" {
  backend = "s3"
  config = {
    bucket = "<state bucket>"
    region = var.region
    key    = "${var.service}/shared.tfstate"
  }
}

locals {
  platform = data.terraform_remote_state.platform.outputs
}
