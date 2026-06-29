#!/bin/bash
# ─────────────────────────────────────────────────────────────────────────────
# NexusAgent – Google Cloud Run Deployment Script
# Usage: ./deploy.sh [PROJECT_ID] [REGION]
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

# ── Configuration ─────────────────────────────────────────────────────────────
PROJECT_ID="${1:-your-google-cloud-project-id}"
REGION="${2:-us-central1}"
SERVICE_NAME="nexus-agent-service"
IMAGE_TAG="gcr.io/$PROJECT_ID/$SERVICE_NAME:latest"
GEMINI_API_KEY="${GEMINI_API_KEY:-your_actual_ai_studio_api_key}"

echo ""
echo "╔══════════════════════════════════════════════════════════════╗"
echo "║           NexusAgent – Cloud Run Deployment                 ║"
echo "╠══════════════════════════════════════════════════════════════╣"
echo "║  Project:  $PROJECT_ID"
echo "║  Region:   $REGION"
echo "║  Service:  $SERVICE_NAME"
echo "║  Image:    $IMAGE_TAG"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""

# ── Step 1: Set active project ────────────────────────────────────────────────
echo "► Step 1: Setting default working project context..."
gcloud config set project "$PROJECT_ID"

# ── Step 2: Enable required APIs ──────────────────────────────────────────────
echo "► Step 2: Enabling required Google Cloud APIs..."
gcloud services enable \
    cloudbuild.googleapis.com \
    run.googleapis.com \
    containerregistry.googleapis.com \
    --project "$PROJECT_ID"

# ── Step 3: Build container image via Cloud Build ─────────────────────────────
echo "► Step 3: Triggering remote container build via Google Cloud Build..."
gcloud builds submit \
    --tag "$IMAGE_TAG" \
    --project "$PROJECT_ID" \
    --timeout=1200s

# ── Step 4: Deploy to Cloud Run ───────────────────────────────────────────────
echo "► Step 4: Deploying container to Google Cloud Run..."
gcloud run deploy "$SERVICE_NAME" \
    --image "$IMAGE_TAG" \
    --platform managed \
    --region "$REGION" \
    --allow-unauthenticated \
    --port 8080 \
    --memory 2Gi \
    --cpu 2 \
    --timeout 300 \
    --concurrency 10 \
    --min-instances 0 \
    --max-instances 5 \
    --set-env-vars "GEMINI_API_KEY=${GEMINI_API_KEY}" \
    --set-env-vars "PYTHONUNBUFFERED=1" \
    --set-env-vars "CHROMA_PERSIST_PATH=/tmp/chroma_db" \
    --project "$PROJECT_ID"

# ── Step 5: Retrieve service URL ──────────────────────────────────────────────
echo ""
echo "► Step 5: Retrieving deployed service URL..."
SERVICE_URL=$(gcloud run services describe "$SERVICE_NAME" \
    --platform managed \
    --region "$REGION" \
    --format "value(status.url)" \
    --project "$PROJECT_ID")

echo ""
echo "╔══════════════════════════════════════════════════════════════╗"
echo "║          Deployment Completed Successfully! 🎉               ║"
echo "╠══════════════════════════════════════════════════════════════╣"
echo "║  🌐 Streamlit UI:   $SERVICE_URL"
echo "║  🔌 FastAPI Docs:   (internal port 8081 — not public)"
echo "║  ❤️  Health Check:   curl $SERVICE_URL/..."
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""
echo "  To verify deployment:"
echo "  curl \$SERVICE_URL/... for health (note: health is on internal API)"
echo "  Open \$SERVICE_URL in your browser for the Streamlit dashboard"
echo ""
