# Azure Deployment - Pre-Flight Checklist ✅

Use this checklist to make sure everything is ready before running `deploy-azure.ps1`

---

## 🔧 System Requirements

- [ ] Windows 10 or Windows 11
- [ ] At least 4GB RAM available
- [ ] At least 10GB free disk space
- [ ] Active internet connection
- [ ] Administrator access (for installation)

---

## 📦 Software Installation

### Required Software
- [ ] **Git** - `git --version` shows version
  - Download: https://git-scm.com/download/win
  - Or: `winget install Git.Git`

- [ ] **Docker Desktop** - `docker --version` shows version
  - Download: https://docs.docker.com/desktop/install/windows-install/
  - Must be running (check system tray)

- [ ] **Azure CLI** - `az --version` shows version
  - Download: `winget install Microsoft.AzureCLI`

### Verify Installation
```powershell
git --version
docker --version
az --version
docker ps  # Should show no errors
```

---

## 🌐 Azure Setup

- [ ] **Azure Account**
  - Go to: https://portal.azure.com
  - Sign in with your Microsoft account

- [ ] **Azure Subscription**
  - Should have $1000 in credits
  - Go to: https://portal.azure.com → Subscriptions
  - Verify credit balance

- [ ] **Logged into Azure CLI**
  ```powershell
  az login
  az account show  # Should display your account
  ```

---

## 💻 Code Repository

- [ ] **All code committed to Git**
  ```powershell
  cd c:\Uhambo\studio
  git status  # Should show "working tree clean"
  ```

- [ ] **Latest code pushed to main**
  ```powershell
  git push origin main
  ```

- [ ] **Deployment files exist**
  ```powershell
  ls deploy-azure.ps1
  ls deploy-azure.sh
  ls AZURE_DEPLOYMENT.md
  ```

---

## 🐳 Docker Files

Verify all required Dockerfile.*.prod files exist:

- [ ] `Dockerfile.aiengine.prod` - AI Engine image
- [ ] `Dockerfile.backend.prod` - Backend image
- [ ] `Dockerfile.frontend` - Frontend image (or `.prod` version if exists)

```powershell
ls Dockerfile.*.prod
ls Dockerfile.frontend*
```

---

## 📋 Configuration Files

- [ ] `.env.production` or `.env.production.template` exists
- [ ] At least one Dockerfile can be built locally
  ```powershell
  docker build -f Dockerfile.aiengine.prod -t test-ai-engine:v1 ./ai-engine
  ```

---

## 🌐 Domain Setup (Hostinger)

- [ ] **Domain registered**
  - Domain: `uhambo.io`
  - Registrar: Hostinger
  - Status: Active and DNS editable

- [ ] **Access to Hostinger DNS**
  - Can log into Hostinger control panel
  - Can edit DNS records
  - Know current nameservers

---

## 💾 Network & Ports

- [ ] **Ports available locally**
  ```powershell
  # These ports should NOT be in use
  netstat -ano | findstr ":80 "
  netstat -ano | findstr ":443 "
  netstat -ano | findstr ":8000 "
  netstat -ano | findstr ":7071 "
  ```

- [ ] **Internet connection stable**
  - Can download large files (3-5 GB for Docker images)
  - Can sustain connection for 20-30 minutes

---

## 📝 Pre-Deployment Preparation

- [ ] **PowerShell execution policy set**
  ```powershell
  Set-ExecutionPolicy -ExecutionPolicy Bypass -Scope CurrentUser
  Get-ExecutionPolicy  # Should show "Bypass"
  ```

- [ ] **Docker images can build locally**
  ```powershell
  # Test one build
  cd c:\Uhambo\studio
  docker build -f Dockerfile.aiengine.prod -t test:v1 ./ai-engine
  ```

- [ ] **Have a text editor ready**
  - For copying DNS CNAME record information
  - Recommended: Notepad

---

## 📋 Documentation Review

Read these files BEFORE deployment:

- [ ] **Quick Start** - `AZURE_QUICKSTART.md` (5 min read)
- [ ] **Summary** - `AZURE_DEPLOYMENT_SUMMARY.md` (10 min read)

Skip for now (reference only):
- `AZURE_DEPLOYMENT.md` (detailed guide)

---

## 🔐 Credentials & Secrets

- [ ] **Have access to existing secrets**
  - AZURE_OPENAI_API_KEY
  - AZURE_SPEECH_KEY
  - Any other API keys from `.env.production`

- [ ] **Backup existing .env.production**
  ```powershell
  copy .env.production .env.production.backup
  ```

---

## 🎯 Final Checks (Day of Deployment)

**Morning of deployment:**

- [ ] Docker Desktop is **running**
  - Check system tray → Docker icon
  - Should show green status

- [ ] Internet connection is **stable**
  - Test: `ping 8.8.8.8`

- [ ] Azure account access is **confirmed**
  ```powershell
  az account show
  ```

- [ ] All code is **committed and pushed**
  ```powershell
  cd c:\Uhambo\studio
  git log -1  # Shows latest commit
  ```

- [ ] You have **30-60 minutes available**
  - Don't start if you need to leave soon
  - Deployment takes ~20 minutes + setup time

---

## ⚠️ Common Issues to Avoid

- [ ] **Don't interrupt the script**
  - Once started, let it run to completion
  - Don't close PowerShell window

- [ ] **Don't use sudo** (Windows doesn't need it)
  - Scripts run as regular user
  - Run PowerShell as Admin if needed

- [ ] **Don't forget DNS setup**
  - Script will remind you
  - Add CNAME record immediately after

- [ ] **Don't expect instant DNS**
  - Can take up to 24 hours
  - Check frequently but be patient

- [ ] **Don't lose your SQL password**
  - Script generates it
  - Write it down immediately
  - Store securely (Password manager)

---

## ✅ Ready to Deploy?

If all boxes are checked, you're ready!

### Run this:
```powershell
cd c:\Uhambo\studio
.\deploy-azure.ps1
```

### Expected output:
```
✓ Checking prerequisites...
✓ Azure CLI version ... found
✓ Docker ... found
✓ Git ... found
✓ Logged in to Azure as user@example.com

[i] Creating resource group: uhambo-prod...
✓ Resource group created

[i] Creating container registry: uhamboregistry...
✓ Container registry created

... [continues with deployments]

✓ AI Engine deployed
✓ Backend deployed
✓ Frontend deployed

[Your deployment endpoints:]
AI Engine:  https://ai-engine.xxx.azurecontainerapps.io
Backend:    https://backend.xxx.azurecontainerapps.io
Frontend:   https://uhambo.io

========================================
  Deployment Complete!
========================================
```

---

## 🆘 If Something Goes Wrong

1. **Read the error message** - Usually tells you what's wrong
2. **Check logs** - `az containerapp logs show -n ai-engine -g uhambo-prod`
3. **Run again** - Many errors are temporary (network timeouts)
4. **Check checklist** - Did you miss a prerequisite?

---

## 📞 Quick Troubleshooting

| Problem | Check |
|---------|-------|
| **Docker not found** | Is Docker Desktop installed and running? |
| **Azure not found** | Did you run `winget install Microsoft.AzureCLI`? |
| **Not logged into Azure** | Run `az login` in PowerShell |
| **Script won't run** | Run `Set-ExecutionPolicy -ExecutionPolicy Bypass -Scope CurrentUser` |
| **Build fails** | Make sure Docker Desktop is running |
| **Push fails** | Run `az acr login --name uhamboregistry` |

---

## ✨ You're Ready!

If everything is checked, start deployment:

```powershell
cd c:\Uhambo\studio
.\deploy-azure.ps1
```

**Estimated time: 15-30 minutes**  
**Your app will be live at: https://uhambo.io** 🚀

---

**Good luck! Let's deploy!** 🎉
