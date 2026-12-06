terraform {
  required_version = "~> 1.14"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.20"
    }
  }

  # The backend the stack names. Per folder: key "<repo>/<folder>.tfstate". S3 shown, locking in S3.
  backend "s3" {
    bucket       = "<state bucket>"
    key          = "example-api/production.tfstate"
    region       = "<region>"
    encrypt      = true
    use_lockfile = true
  }
}
