# GitHub Push Checklist

## ✅ Pre-Push Checklist

Before pushing to GitHub, ensure:

### 1. Sensitive Files are Gitignored
- [ ] `backend/.env` is gitignored
- [ ] `frontend/.env` is gitignored
- [ ] `deploy-backend.ps1` is gitignored
- [ ] `deploy-frontend.ps1` is gitignored
- [ ] `set-cloud-run-env.ps1` is gitignored
- [ ] `set-cloud-run-env.sh` is gitignored

### 2. Example Files Exist
- [ ] `backend/.env.example` exists
- [ ] `frontend/.env.example` exists
- [ ] `deploy-backend.example.ps1` exists
- [ ] `deploy-frontend.example.ps1` exists
- [ ] `set-cloud-run-env.example.ps1` exists

### 3. Documentation
- [ ] `README.md` is complete
- [ ] `SECURITY.md` exists
- [ ] `.gitignore` is configured

### 4. Run Verification Script
```powershell
.\prepare-for-github.ps1
```

This script will check for sensitive files and confirm the repository is safe to push.

## 🚀 Pushing to GitHub

### First Time Setup

```bash
# Initialize git (if not already done)
git init

# Add all files
git add .

# Commit
git commit -m "Initial commit: OJO People Insights Platform"

# Add remote (replace with your repo URL)
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPO.git

# Push
git push -u origin main
```

### Subsequent Pushes

```bash
git add .
git commit -m "Your commit message"
git push
```

## 🔒 Security Reminders

1. **Never commit actual API keys or credentials**
2. **Always use .env.example files for documentation**
3. **Keep deployment scripts with credentials local only**
4. **Use Google Cloud Secret Manager for production secrets**
5. **Review changes before committing**: `git diff`
6. **Check what will be committed**: `git status`

## 📝 After Pushing

1. Update repository description on GitHub
2. Add topics/tags for discoverability
3. Set up branch protection rules (optional)
4. Add collaborators if needed
5. Consider adding a LICENSE file

## 🆘 If You Accidentally Committed Secrets

1. **Immediately rotate all exposed credentials**
2. Remove the sensitive data from git history:
   ```bash
   git filter-branch --force --index-filter \
   "git rm --cached --ignore-unmatch PATH-TO-FILE" \
   --prune-empty --tag-name-filter cat -- --all
   ```
3. Force push: `git push origin --force --all`
4. Notify your team
5. Update all services with new credentials

## ✨ Repository is Ready!

Once all checks pass, your repository is safe to push to GitHub!
