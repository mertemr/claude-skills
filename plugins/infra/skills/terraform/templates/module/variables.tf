variable "name" {
  description = "Log group name, used as given so an existing group can be imported unchanged. Also the Project tag."
  type        = string
  nullable    = false
}

variable "environment" {
  description = "Environment label for the Environment tag. Changes nothing else."
  type        = string
  nullable    = false
}

variable "retention_in_days" {
  description = "How long events are kept. 0 keeps them forever."
  type        = number
  default     = 30

  validation {
    condition     = contains([0, 1, 3, 5, 7, 14, 30, 60, 90, 120, 150, 180, 365, 400, 545, 731, 1096, 1827, 2192, 2557, 2922, 3288, 3653], var.retention_in_days)
    error_message = "retention_in_days must be one of the values CloudWatch Logs accepts (1, 3, 5, 7, 14, 30, 60, 90, ... 3653, or 0)."
  }
}

variable "encryption" {
  description = "Encrypt with a customer-managed KMS key. null leaves the service-managed encryption."
  type = object({
    kms_key_arn = string
  })
  default = null
}

variable "metric_filters" {
  description = "Metric filters on the group, keyed by filter name. The metric name defaults to the key."
  type = map(object({
    pattern     = string
    namespace   = string
    metric_name = optional(string)
    value       = optional(string, "1")
  }))
  default  = {}
  nullable = false
}

variable "tags" {
  description = "Tags merged over the module's defaults; a caller's value, Name included, wins."
  type        = map(string)
  default     = {}
  nullable    = false
}
