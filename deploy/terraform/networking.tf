resource "google_compute_global_address" "lb_ip" {
  count      = var.enable_load_balancer ? 1 : 0
  project    = var.project_id
  name       = "${var.service_name}-lb-ip"
  depends_on = [google_project_service.apis]
}

resource "google_compute_region_network_endpoint_group" "serverless_neg" {
  count                 = var.enable_load_balancer ? 1 : 0
  project               = var.project_id
  name                  = "${var.service_name}-neg"
  network_endpoint_type = "SERVERLESS"
  region                = var.region

  cloud_run {
    service = google_cloud_run_v2_service.app.name
  }
}

resource "google_compute_security_policy" "waf" {
  count      = var.enable_load_balancer && var.enable_cloud_armor ? 1 : 0
  project    = var.project_id
  name       = "${var.service_name}-waf"
  depends_on = [google_project_service.apis]

  rule {
    action   = "rate_based_ban"
    priority = 1000
    match {
      versioned_expr = "SRC_IPS_V1"
      config {
        src_ip_ranges = ["*"]
      }
    }
    rate_limit_options {
      conform_action   = "allow"
      exceed_action    = "deny(429)"
      ban_duration_sec = 300
      rate_limit_threshold {
        count        = 300
        interval_sec = 60
      }
    }
    description = "Per-IP rate limiting for API and WebSocket endpoints"
  }

  rule {
    action   = "allow"
    priority = 2147483647
    match {
      versioned_expr = "SRC_IPS_V1"
      config {
        src_ip_ranges = ["*"]
      }
    }
    description = "Default allow rule"
  }
}

resource "google_compute_backend_service" "app" {
  count           = var.enable_load_balancer ? 1 : 0
  project         = var.project_id
  name            = "${var.service_name}-backend"
  protocol        = "HTTPS"
  timeout_sec     = 3600
  security_policy = var.enable_cloud_armor ? google_compute_security_policy.waf[0].id : null

  backend {
    group = google_compute_region_network_endpoint_group.serverless_neg[0].id
  }
}

resource "google_compute_url_map" "https" {
  count           = var.enable_load_balancer ? 1 : 0
  project         = var.project_id
  name            = "${var.service_name}-url-map"
  default_service = google_compute_backend_service.app[0].id
}

resource "google_compute_managed_ssl_certificate" "cert" {
  count   = var.enable_load_balancer ? 1 : 0
  project = var.project_id
  name    = "${var.service_name}-ssl-cert"

  managed {
    domains = [var.domain_name]
  }
}

resource "google_compute_target_https_proxy" "https" {
  count            = var.enable_load_balancer ? 1 : 0
  project          = var.project_id
  name             = "${var.service_name}-https-proxy"
  url_map          = google_compute_url_map.https[0].id
  ssl_certificates = [google_compute_managed_ssl_certificate.cert[0].id]
}

resource "google_compute_global_forwarding_rule" "https" {
  count      = var.enable_load_balancer ? 1 : 0
  project    = var.project_id
  name       = "${var.service_name}-https-rule"
  target     = google_compute_target_https_proxy.https[0].id
  port_range = "443"
  ip_address = google_compute_global_address.lb_ip[0].address
}
