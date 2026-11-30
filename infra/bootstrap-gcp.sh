#!/usr/bin/env bash
# One-time idempotent GCP bootstrap for Kramik AI ($0/month Always Free setup)
set -euo pipefail

PROJECT_ID="${GCP_PROJECT_ID:-$(gcloud config get-value project 2>/dev/null)}"
REGION="${GCP_REGION:-asia-south1}"
REPO="kramik"
SERVICE="kramik-ai"
RUNNER_SA="kramik-runner"

if [ -z "$PROJECT_ID" ]; then
  echo "Error: set GCP_PROJECT_ID or run 'gcloud config set project YOUR_PROJECT_ID'"
  exit 1
fi

echo "==> [1/6] Enabling required GCP APIs in project: $PROJECT_ID"
gcloud services enable \
  run.googleapis.com \
  cloudbuild.googleapis.com \
  artifactregistry.googleapis.com \
  firestore.googleapis.com \
  secretmanager.googleapis.com \
  --project="$PROJECT_ID"

echo "==> [2/6] Creating Artifact Registry '$REPO' in $REGION with 2-image cleanup policy (<512 MB free tier)"
gcloud artifacts repositories describe "$REPO" --location="$REGION" --project="$PROJECT_ID" >/dev/null 2>&1 || \
  gcloud artifacts repositories create "$REPO" \
    --repository-format=docker \
    --location="$REGION" \
    --description="Kramik AI container images" \
    --project="$PROJECT_ID"

POLICY_FILE="$(mktemp)"
cat > "$POLICY_FILE" <<EOF
[
  {
    "name": "delete-untagged",
    "action": {"type": "Delete"},
    "condition": {"tagState": "UNTAGGED", "olderThan": "86400s"}
  },
  {
    "name": "keep-latest-2",
    "action": {"type": "Keep"},
    "mostRecentVersions": {"keepCount": 2}
  }
]
EOF
gcloud artifacts repositories set-cleanup-policies "$REPO" \
  --location="$REGION" \
  --policy="$POLICY_FILE" \
  --project="$PROJECT_ID" || true
rm -f "$POLICY_FILE"

echo "==> [3/6] Ensuring Firestore Native database in $REGION (1 GiB + 50k reads/day free)"
gcloud firestore databases describe --database="(default)" --project="$PROJECT_ID" >/dev/null 2>&1 || \
  gcloud firestore databases create --location="$REGION" --type=firestore-native --project="$PROJECT_ID"

echo "==> [4/6] Creating runtime service account '$RUNNER_SA' with least-privilege IAM"
gcloud iam service-accounts describe "${RUNNER_SA}@${PROJECT_ID}.iam.gserviceaccount.com" --project="$PROJECT_ID" >/dev/null 2>&1 || \
  gcloud iam service-accounts create "$RUNNER_SA" \
    --display-name="Kramik AI Cloud Run Runtime" \
    --project="$PROJECT_ID"

gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:${RUNNER_SA}@${PROJECT_ID}.iam.gserviceaccount.com" \
  --role="roles/datastore.user" >/dev/null

echo "==> [5/6] Provisioning Secret Manager secrets (<= 6 active versions free)"
upsert_secret() {
  local name="$1"
  local val="$2"
  if [ -z "$val" ]; then
    val="placeholder-change-me"
  fi
  gcloud secrets describe "$name" --project="$PROJECT_ID" >/dev/null 2>&1 || \
    gcloud secrets create "$name" --replication-policy="automatic" --project="$PROJECT_ID"
  printf '%s' "$val" | gcloud secrets versions add "$name" --data-file=- --project="$PROJECT_ID" >/dev/null
  gcloud secrets add-iam-policy-binding "$name" \
    --member="serviceAccount:${RUNNER_SA}@${PROJECT_ID}.iam.gserviceaccount.com" \
    --role="roles/secretmanager.secretAccessor" \
    --project="$PROJECT_ID" >/dev/null
}

if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  . ./.env
  set +a
fi

DEMO_KEY="${DEMO_ACCESS_KEY:-kramik-eval-2026}"
upsert_secret "gemini-key" "${GEMINI_API_KEY:-}"
upsert_secret "pinecone-key" "${PINECONE_API_KEY:-}"
upsert_secret "demo-key" "$DEMO_KEY"

echo "==> [6/6] Granting Cloud Build deploy permissions"
PROJECT_NUM="$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')"
for CB_SA in "${PROJECT_NUM}@cloudbuild.gserviceaccount.com" "${PROJECT_NUM}-compute@developer.gserviceaccount.com"; do
  for ROLE in "roles/run.admin" "roles/artifactregistry.writer" "roles/iam.serviceAccountUser" "roles/logging.logWriter"; do
    gcloud projects add-iam-policy-binding "$PROJECT_ID" \
      --member="serviceAccount:${CB_SA}" \
      --role="$ROLE" >/dev/null 2>&1 || true
  done
done

echo ""
echo "Bootstrap complete!"
echo "Evaluator Demo Access Key: $DEMO_KEY"
echo "Next: Connect your GitHub repo in GCP Console -> Cloud Build -> Triggers (point to /cloudbuild.yaml on branch ^main$)"
echo "Or deploy immediately right now with: gcloud builds submit --config=cloudbuild.yaml --project=$PROJECT_ID"
