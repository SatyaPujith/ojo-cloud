# Script to prepare repository for GitHub
Write-Host "Checking repository for sensitive information..." -ForegroundColor Cyan

$sensitiveFiles = @(
    "backend/.env",
    "frontend/.env",
    "deploy-backend.ps1",
    "deploy-frontend.ps1",
    "set-cloud-run-env.ps1",
    "set-cloud-run-env.sh"
)

$foundSensitive = $false

Write-Host "`nChecking for sensitive files..." -ForegroundColor Yellow
foreach ($file in $sensitiveFiles) {
    if (Test-Path $file) {
        Write-Host "  WARNING: Found $file" -ForegroundColor Red
        $foundSensitive = $true
    } else {
        Write-Host "  OK: Not found $file" -ForegroundColor Green
    }
}

Write-Host "`nChecking .gitignore..." -ForegroundColor Yellow
if (Test-Path .gitignore) {
    Write-Host "  OK: .gitignore exists" -ForegroundColor Green
} else {
    Write-Host "  ERROR: .gitignore missing!" -ForegroundColor Red
    $foundSensitive = $true
}

Write-Host "`nChecking example files..." -ForegroundColor Yellow
$exampleFiles = @(
    "backend/.env.example",
    "frontend/.env.example",
    "deploy-backend.example.ps1"
)

foreach ($file in $exampleFiles) {
    if (Test-Path $file) {
        Write-Host "  OK: Found $file" -ForegroundColor Green
    } else {
        Write-Host "  WARNING: Missing $file" -ForegroundColor Yellow
    }
}

if ($foundSensitive) {
    Write-Host "`nSTOP! Sensitive files detected!" -ForegroundColor Red
    Write-Host "Please remove or ensure these files are in .gitignore" -ForegroundColor Red
    exit 1
} else {
    Write-Host "`nRepository looks clean!" -ForegroundColor Green
    Write-Host "You can safely push to GitHub" -ForegroundColor Green
}
