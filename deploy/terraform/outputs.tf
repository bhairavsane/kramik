output "cloud_run_url" {
  description = "Cloud Run service URL."
  value       = google_cloud_run_v2_service.app.uri
}

output "runtime_service_account" {
  description = "Least-privilege runtime service account email."
  value       = google_service_account.runner.email
}

output "artifact_registry_repo" {
  description = "Docker repository path for container images."
  value       = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.app.repository_id}"
}

output "manuals_bucket" {
  description = "Private GCS bucket for archived OEM PDF manuals."
  value       = google_storage_bucket.manuals.name
}

output "load_balancer_ip" {
  description = "Global static IPv4 address (when enable_load_balancer = true)."
  value       = var.enable_load_balancer ? google_compute_global_address.lb_ip[0].address : null
}
