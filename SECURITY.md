# Security Policy

## Sensitive Information

This repository does NOT contain:
- API keys or credentials
- Environment variables with secrets
- Deployment scripts with actual credentials
- Service account keys

## What's Included

- Example configuration files (`.env.example`)
- Example deployment scripts (`.example.ps1`)
- Documentation for setup

## Setting Up Securely

1. **Never commit actual credentials**
   - Copy `.env.example` to `.env` and add your keys
   - Copy deployment example scripts and add your values
   - These files are gitignored

2. **Use Google Cloud Secret Manager**
   - For production, store secrets in Secret Manager
   - Reference secrets in Cloud Run configuration

3. **API Key Security**
   - Restrict API keys to specific services
   - Use IP restrictions where possible
   - Rotate keys regularly

## Reporting Security Issues

If you discover a security vulnerability, please email [your-email] instead of using the issue tracker.

## Best Practices

- Keep dependencies updated
- Use environment variables for all secrets
- Enable Cloud Run authentication for production
- Use HTTPS only
- Implement rate limiting
- Monitor API usage
