# Raw data lake — parquet files land here from ingestion
resource "google_storage_bucket" "raw" {
  name          = "${var.project_id}-raw"
  location      = var.region
  force_destroy = false

  versioning {
    enabled = true
  }

  lifecycle_rule {
    condition { age = 90 }
    action { type = "Delete" }
  }
}

# Processed data — dbt outputs, feature tables exported here
resource "google_storage_bucket" "processed" {
  name     = "${var.project_id}-processed"
  location = var.region
}

# ML artifacts — trained models, SHAP outputs, MLflow artifacts
resource "google_storage_bucket" "ml_artifacts" {
  name     = "${var.project_id}-ml-artifacts"
  location = var.region
}

# Terraform state — stores tfstate remotely so it's not on your laptop
resource "google_storage_bucket" "tf_state" {
  name          = "${var.project_id}-tf-state"
  location      = var.region
  force_destroy = false

  versioning {
    enabled = true
  }
}

# Public forecasts — read directly by the web site (web/, GitHub Pages).
# Holds only forecasts made from public DOSM statistics: forecasts/latest.json
# and forecasts/scorecard.json, overwritten by the pipeline on the 3rd.
# See docs/adr/0001-static-site-reads-a-public-forecast-file.md.
resource "google_storage_bucket" "public" {
  name                        = "${var.project_id}-public"
  location                    = var.region
  force_destroy               = false
  uniform_bucket_level_access = true
  public_access_prevention    = "inherited"

  cors {
    origin          = var.web_origins
    method          = ["GET", "HEAD"]
    response_header = ["Content-Type"]
    max_age_seconds = 3600
  }
}

resource "google_storage_bucket_iam_member" "public_read" {
  bucket = google_storage_bucket.public.name
  role   = "roles/storage.objectViewer"
  member = "allUsers"
}
