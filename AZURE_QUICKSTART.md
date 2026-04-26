# Azure Deployment - Quick Start Guide

**Your app is ready to deploy to Azure!** 🚀

With your $1000 in credits, this will run for **~12 months completely free**.

---

## 🎯 In 3 Steps

### Step 1: Prepare (5 minutes)
```powershell
# Make sure all code is committed
cd c:\Uhambo\studio
git add .
git commit -m "Azure deployment ready"
git push origin main
```

### Step 2: Configure Azure CLI (2 minutes)
```powershell
# Install Azure CLI if not done
winget install Microsoft.AzureCLI

# Login to Azure
az login

# Verify login worked
az account show
```

### Step 3: Run Deployment (15-20 minutes)
```powershell
# Make script executable and run it
cd c:\Uhambo\studio
Set-ExecutionPolicy -ExecutionPolicy Bypass -Scope CurrentUser
.\deploy-azure.ps1
```

**That's it!** The script handles everything:
- ✅ Creates resource group
- ✅ Builds Docker images
- ✅ Pushes to Azure Container Registry
- ✅ Creates databases and storage
- ✅ Deploys 3 services
- ✅ Configures SSL (automatic)
- ✅ Sets up custom domain

---

## 📋 What Gets Created

After `deploy-azure.ps1` runs:

| Component | Type | Cost/Month |
|-----------|------|-----------|
| AI Engine | Container App | ~$20 |
| Backend | Container App | ~$20 |
| Frontend | App Service | ~$10 |
| Database | SQL Server | ~$20 |
| Storage | Blob | ~$2 |
| CDN/Front Door | Global | ~$1 |
| **Total** | | **~$73** |

**Your credits cover: ~13 months** 💰

---

## 🌍 Domain Setup

### At Hostinger DNS:

1. Go to your domain DNS settings
2. Add this CNAME record:
   - **Name:** uhambo.io
   - **Type:** CNAME
   - **Value:** [Script tells you after deployment]

3. Wait for DNS propagation (usually ~30 mins, up to 24 hours)

4. Test: `nslookup uhambo.io` (should return Azure IP)

---

## ✅ After Deployment

### Verify everything works:

```powershell
# Check resources created
az resource list --resource-group uhambo-prod --output table

# Check container apps
az containerapp list --resource-group uhambo-prod --output table

# Check frontend
az webapp show --resource-group uhambo-prod --name uhambo-web --query "state"

# View logs
az containerapp logs show -n ai-engine -g uhambo-prod --follow
```

### Test endpoints:

```powershell
# Once DNS propagates:
curl https://uhambo.io                    # Frontend
curl https://uhambo.io/api/health         # Backend health
curl https://uhambo.io/ai/health          # AI Engine health

# Or visit in browser:
# https://uhambo.io
```

---

## 🔄 Making Updates

After deployment, updating your code is simple:

```powershell
# 1. Make changes locally
# 2. Commit and push
git add .
git commit -m "Update feature"
git push origin main

# 3. Run deployment script again (it detects changes)
.\deploy-azure.ps1

# Automatically rebuilds and redeploys new images!
```

---

## 📊 Monitor Your App

### View logs:
```powershell
# AI Engine logs
az containerapp logs show -n ai-engine -g uhambo-prod --follow

# Backend logs
az containerapp logs show -n backend -g uhambo-prod --follow

# Frontend logs
az webapp log tail --resource-group uhambo-prod --name uhambo-web
```

### View resource usage:
```powershell
# Check all resources
az resource list --resource-group uhambo-prod --output table

# Check container app metrics
az monitor metrics list \
  --resource-group uhambo-prod \
  --resource-type "Microsoft.App/containerApps" \
  --resource "ai-engine" \
  --metric "Replicas"
```

---

## 💰 Manage Costs

To keep costs low:

1. **Monitor usage:** `az monitor metrics list --resource-group uhambo-prod`
2. **Set alerts:** Get notified if costs spike
3. **Scale down off-peak:** Container Apps can auto-scale to 0 replicas
4. **Review monthly:** Check Azure Cost Management

### Estimated breakdown:

- **5 users/day:** ~$73/month ✅
- **50 users/day:** ~$150/month ✅ (still within credits)
- **500+ users/day:** ~$200+/month (need to scale)

---

## ⏱️ Timeline

| Phase | Time | What Happens |
|-------|------|--------------|
| **Prepare** | 5 min | Code committed |
| **Configure** | 2 min | Azure CLI ready |
| **Build** | 5-10 min | Docker images built |
| **Deploy** | 5-10 min | Services starting |
| **DNS Propagation** | 30 min - 24 hrs | Domain becomes active |
| **Total** | **15-30 min** | **Your app is LIVE** 🎉 |

---

## 🆘 Troubleshooting

### Deployment script fails
```powershell
# Check if Azure CLI is installed
az version

# Make sure you're logged in
az account show

# Try running again (often just a timeout)
.\deploy-azure.ps1
```

### Images won't push
```powershell
# Make sure Docker is running
docker ps

# Login to registry again
az acr login --name uhamboregistry

# Check registry exists
az acr show --name uhamboregistry --resource-group uhambo-prod
```

### Domain not working
```powershell
# Check DNS is set up
nslookup uhambo.io

# Verify custom domain binding
az webapp config hostname list --resource-group uhambo-prod --webapp-name uhambo-web

# Check frontend app
az webapp show --resource-group uhambo-prod --name uhambo-web --query "state"
```

### Services not responding
```powershell
# Check if containers are running
az containerapp show -n ai-engine -g uhambo-prod --query "properties.runningStatus"

# View recent logs
az containerapp logs show -n ai-engine -g uhambo-prod --tail 50

# Restart service
az containerapp update -n ai-engine -g uhambo-prod --cpu 0.5 --memory 1.0Gi
```

---

## 📚 Files You Have

| File | Purpose |
|------|---------|
| `deploy-azure.ps1` | **RUN THIS** - PowerShell deployment script |
| `deploy-azure.sh` | Bash version (for Linux/Mac) |
| `AZURE_DEPLOYMENT.md` | Full technical documentation |
| `Dockerfile.*.prod` | Production Docker configs |
| `.env.production.template` | Environment variables template |

---

## 🚀 Let's Go!

Ready to deploy?

```powershell
cd c:\Uhambo\studio
Set-ExecutionPolicy -ExecutionPolicy Bypass -Scope CurrentUser
.\deploy-azure.ps1
```

Your Uhambo app will be live at **https://uhambo.io** in ~20 minutes! 🎉

---

## 📞 Quick Help

**Stuck?** The most common issues:

1. **Not logged into Azure:** Run `az login`
2. **Docker not running:** Start Docker Desktop
3. **Script won't execute:** Run `Set-ExecutionPolicy -ExecutionPolicy Bypass -Scope CurrentUser`
4. **DNS not working:** Wait 24 hours or check DNS settings at Hostinger

If all else fails, check logs: `az containerapp logs show -n ai-engine -g uhambo-prod --follow`

---

**You've got this!** Your app is production-ready! 🚀
