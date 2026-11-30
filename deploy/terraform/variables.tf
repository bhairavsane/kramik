variable "project_id" {
  description = "Target GCP project ID for production deployment."
  type        = string
}

variable "region" {
  description = "Primary GCP region (India lowest latency: asia-south1)."
  type        = string
  default     = "asia-south1"
}

variable "service_name" {
  description = "Cloud Run service name."
  type        = string
  default     = "kramik-ai"
}

variable "container_image" {
  description = "Artifact Registry container image URI with immutable digest or tag."
  type        = string
}

variable "min_instances" {
  description = "Minimum warm Cloud Run instances (>= 1 eliminates cold starts in prod)."
  type        = number
  default     = 1
}

variable "max_instances" {
  description = "Maximum Cloud Run instances for horizontal auto-scaling."
  type        = number
  default     = 10
}

variable "enable_pitr" {
  description = "Enable Firestore Point-in-Time Recovery (7-day continuous backup)."
  type        = bool
  default     = true
}

variable "enable_load_balancer" {
  description = "Provision Global External HTTPS Load Balancer + Managed SSL + Cloud Armor."
  type        = bool
  default     = false
}

variable "domain_name" {
  description = "Custom HTTPS domain (required when enable_load_balancer = true)."
  type        = string
  default     = ""
}

variable "enable_cloud_armor" {
  description = "Attach Cloud Armor WAF + rate limiting policy to the Load Balancer backend."
  type        = bool
  default     = true
}

variable "alert_email" {
  description = "Email address for Cloud Monitoring uptime/error alerts."
  type        = string
  default     = ""
}

variable "billing_account_id" {
  description = "GCP Billing Account ID for monthly budget alerts (optional)."
  type        = string
  default     = ""
}

variable "monthly_budget_amount" {
  description = "Monthly budget alert threshold in account currency."
  type        = string
  default     = "50"
}
