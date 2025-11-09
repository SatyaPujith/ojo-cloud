# PowerShell script to deploy frontend to Google Cloud Run
# Copy this file to deploy-frontend.ps1 and update with your values

Write-Host "Starting frontend deployment to Google Cloud Run..." -ForegroundColor Cyan

$PROJECT_ID = "your-gcp-project-id"  # UPDATE THIS
$SERVICE_NAME = "your-frontend-service-name"  # UPDATE THIS
$REGION = "us-central1"  # UPDATE THIS if needed
$BACKEND_URL = "https://your-backend-url.run.app/api"  # UPDATE THIS

Write-Host "`nStep 1: Building Docker image..." -ForegroundColor Yellow
gcloud builds submit --tag gcr.io/$PROJECT_ID/$SERVICE_NAME ./frontend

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
  --set-env-vars="VITE_API_URL=$BACKEND_URL"

if ($LASTEXITCODE -eq 0) {
    Write-Host "`n✅ Frontend deployed successfully!" -ForegroundColor Green
} else {
    Write-Host "`n❌ Deployment failed!" -ForegroundColor Red
}
