# CI sets service, environment and image_tag as TF_VAR_*; the rest are defaults per folder.

variable "service" {
  description = "Service name: resource names, the secret's name and the state keys derive from it."
  type        = string
}

variable "environment" {
  description = "Environment of this folder."
  type        = string

  validation {
    condition     = contains(["testing", "production"], var.environment)
    error_message = "environment is testing or production."
  }
}

variable "region" {
  description = "Region of this root. No default: each repository sets its own."
  type        = string
}

variable "image_tag" {
  description = "The image tag to run."
  type        = string
}

variable "platform_state_key" {
  description = "State key of the platform root that exports network, cluster and namespace."
  type        = string
}

variable "secret_keys" {
  description = "Names of the keys in the <service>/<environment> secret the container reads. Names only."
  type        = list(string)
  default     = []
}

variable "cpu" {
  type    = number
  default = 256
}

variable "memory" {
  type    = number
  default = 512
}

variable "desired_count" {
  type    = number
  default = 1
}

variable "extra_tags" {
  description = "Tags added to every resource on top of the defaults."
  type        = map(string)
  default     = {}
}
