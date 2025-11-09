# PowerShell script to set environment variables for Cloud Run service
# Copy this file to set-cloud-run-env.ps1 and update with your values

$SERVICE_NAME = "your-backend-service-name"  # UPDATE THIS
$REGION = "us-central1"  # UPDATE THIS if needed

gcloud run services update $SERVICE_NAME `
  --region=$REGION `
  --set-env-vars="GEMINI_API_KEY=your-key,GOOGLE_SEARCH_API_KEY=your-key,GOOGLE_SEARCH_ENGINE_ID=your-id,ELASTICSEARCH_NODE=your-url,ELASTICSEARCH_API_KEY=your-key,FACEBOOK_APP_ID=your-id,FACEBOOK_APP_SECRET=your-secret,LINKEDIN_CLIENT_ID=your-id,LINKEDIN_CLIENT_SECRET=your-secret,YOUTUBE_API_KEY=your-key,DEMO_MODE=true,AWS_MOCK_MODE=true"

Write-Host "Environment variables updated successfully!" -ForegroundColor Green
