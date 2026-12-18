variable "project_id" {
  description = "GCP project ID"
  type        = string
}

variable "region" {
  description = "GCP region"
  type        = string
  default     = "asia-southeast1" # Singapore — closest to Penang, lowest latency
}

variable "environment" {
  description = "Environment name"
  type        = string
  default     = "dev"
}

variable "github_repository" {
  description = "The GitHub repository (owner/name) whose workflows may deploy."
  type        = string
  default     = "ammarzaki1608/malaysia-inflation-intel"
}

variable "alert_email" {
  description = "Email address notified when the monthly pipeline job fails. Leave empty to skip creating alerts."
  type        = string
  default     = ""
}

variable "web_origins" {
  description = "Web sites allowed to read the public forecast file from a browser (CORS)"
  type        = list(string)
  default     = ["https://ammarzaki1608.github.io", "http://localhost:5173"]
}
