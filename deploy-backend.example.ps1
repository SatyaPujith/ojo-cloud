# PowerShell script to deploy backend to Google Cloud Run
# Copy this file to deploy-backend.ps1 and update with your values

Write-Host "Starting backend deployment to Google Cloud Run..." -ForegroundColor Cyan

$PROJECT_ID = "your-gcp-project-id"  # UPDATE THIS
$SERVICE_NAME = "your-backend-service-name"  # UPDATE THIS
$REGION = "us-central1"  # UPDATE THIS if needed

Write-Host "`nStep 1: Building Docker image..." -ForegroundColor Yellow
gcloud builds submit --tag gcr.io/$PROJECT_ID/$SERVICE_NAME ./backend

if ($LASTEXITCODE -ne 0) {
    Write-Host "Build failed!" -ForegroundColor Red
    exit 1
}

Write-Host "`nStep 2: Deploying to Cloud Run..." -ForegroundColor Yellow
gcloud run deploy $SERVICE_NAME `
  --image gcr.io/$PROJECT_ID/$SERVICE_NAME `
  --platform managed `
  --region $REGION `
  --allow-unauthenticated `
  --port 8080 `
  --set-env-vars="GEMINI_API_KEY=your-key,GOOGLE_SEARCH_API_KEY=your-key,GOOGLE_SEARCH_ENGINE_ID=your-id,ELASTICSEARCH_NODE=your-url,ELASTICSEARCH_API_KEY=your-key,DEMO_MODE=true,AWS_MOCK_MODE=true"

if ($LASTEXITCODE -eq 0) {
    Write-Host "`n✅ Backend deployed successfully!" -ForegroundColor Green
} else {
    Write-Host "`n❌ Deployment failed!" -ForegroundColor Red
}
