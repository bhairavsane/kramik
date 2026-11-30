# Kramik AI Production GCP Infrastructure (Terraform)

This directory contains the **enterprise production blueprint** for deploying Kramik AI on GCP:
- **Cloud Run v2 (Gen2):** Warm instances (`min_instances = 1`), startup/liveness probes (`/api/livez`, `/api/readyz`), session affinity, Secret Manager injection.
- **Global HTTPS Load Balancer + Cloud Armor WAF:** Managed TLS certificate, Serverless NEG, and IP rate-limiting policy (toggled via `enable_load_balancer`).
- **Firestore Native + PITR:** 7-day point-in-time recovery + delete protection.
- **Private GCS Bucket:** Versioned OEM PDF archive (`public_access_prevention = "enforced"`).
- **Observability & Budgets:** Cloud Monitoring uptime check, 5xx alert policy, and Billing Budget thresholds.

> **Cost Note:** Your live hackathon demo (`kramik-ai` project) uses `infra/bootstrap-gcp.sh` + `cloudbuild.yaml` (`min_instances = 0`, no Load Balancer) to stay at **\$0/month**. Applying this full production blueprint (`min_instances >= 1` + Load Balancer + Cloud Armor + PITR) incurs standard GCP production charges (typically **\$35–\$60+/month**).

## Local Validation Only (No GCP Changes)

```bash
cd deploy/terraform
terraform init -backend=false
terraform fmt -check -recursive
terraform validate
```

## Future Production Provisioning

1. Copy `prod.tfvars.example` to `prod.tfvars` and fill in your production project/domain.
2. Run:
   ```bash
   terraform init
   terraform plan -var-file=prod.tfvars
   terraform apply -var-file=prod.tfvars
   ```
3. Populate Secret Manager versions (`gemini-key`, `pinecone-key`, `demo-key`) in the new project.
