# Uhambo - Azure Deployment Strategy

**Deployment Target:** Azure with $1000 credits  
**Estimated Monthly Cost:** ~$150-200 (well within credits)  
**Deployment Time:** 20-30 minutes

---

## 📊 Azure Architecture

```
Domain: uhambo.io (Hostinger DNS)
         ↓
    Azure Front Door / CDN (FREE tier)
         ↓
    ┌────────────────────────────────┐
    │   Azure Container Registry     │
    │  (stores Docker images)        │
    └────────────────────────────────┘
         ↓
    ┌────────────────────────────────┐
    │   Azure Container Apps         │
    ├────────────────────────────────┤
    │ • frontend (React, App Service)│
    │ • backend (Node.js, CA)        │
    │ • ai-engine (Python, CA)       │
    └────────────────────────────────┘
         ↓
    ┌────────────────────────────────┐
    │   Supporting Services          │
    ├────────────────────────────────┤
    │ • Azure SQL Server (Database) │
    │ • Azure Storage (Blobs)       │
    │ • Azure Key Vault (Secrets)   │
    │ • Application Insights (Logs) │
    └────────────────────────────────┘
```

---

## 💾 Azure Services Breakdown

### 1. **Azure Container Apps** (Backend + AI Engine)
- **What:** Managed container hosting (simpler than ACI)
- **Cost:** ~$35-50/month
- **Includes:** Auto-scaling, built-in monitoring, HTTPS
- **Count:** 2 (backend + ai-engine)

### 2. **Azure App Service** (Frontend)
- **What:** Managed hosting for static/Node.js apps
- **Tier:** Free tier or B1 ($10/month)
- **Cost:** FREE or ~$10/month
- **Includes:** Custom domains, automatic HTTPS

### 3. **Azure SQL Server**
- **What:** Managed SQL database
- **Cost:** ~$15-30/month (Basic tier)
- **Includes:** Daily backups, auto-scaling

### 4. **Azure Storage Account** (File storage for lectures)
- **Cost:** ~$1-2/month
- **Includes:** Blob storage for uploads

### 5. **Azure Key Vault** (Secrets management)
- **Cost:** FREE (first 200K operations free)
- **Stores:** API keys, database passwords, JWT secrets

### 6. **Azure Container Registry** (Docker images)
- **Cost:** FREE tier (FREE)
- **Stores:** Your 3 Docker images

### 7. **Application Insights** (Monitoring & Logging)
- **Cost:** FREE for first 5GB/month
- **Includes:** Error tracking, performance monitoring

### 8. **Azure Front Door** (CDN + SSL)
- **Cost:** ~$0.02/day = ~$0.60/month
- **Includes:** Global CDN, automatic HTTPS, DDoS protection

---

## 📈 Total Monthly Cost

| Service | Cost |
|---------|------|
| Container Apps (2x) | $50 |
| App Service | $10 |
| SQL Server | $20 |
| Storage | $2 |
| Front Door/CDN | $1 |
| Key Vault | FREE |
| Container Registry | FREE |
| App Insights | FREE |
| **TOTAL** | **~$83/month** |

**With $1000 credits = ~12 months FREE** ✅

---

## 🚀 Deployment Steps

### Step 1: Set Up Azure CLI
```powershell
# Install Azure CLI
winget install Microsoft.AzureCLI

# Login to Azure
az login

# Verify login
az account show
```

### Step 2: Create Resource Group
```bash
az group create \
  --name uhambo-prod \
  --location eastus
```

### Step 3: Create Container Registry
```bash
az acr create \
  --resource-group uhambo-prod \
  --name uhamboregistry \
  --sku Basic
```

### Step 4: Push Docker Images
```bash
# Login to registry
az acr login --name uhamboregistry

# Build and push ai-engine
az acr build \
  --registry uhamboregistry \
  --image ai-engine:latest \
  --file Dockerfile.aiengine.prod \
  .

# Build and push backend
az acr build \
  --registry uhamboregistry \
  --image backend:latest \
  --file Dockerfile.backend.prod \
  .

# Build and push frontend
az acr build \
  --registry uhamboregistry \
  --image frontend:latest \
  --file Dockerfile.frontend \
  .
```

### Step 5: Create Azure SQL Server
```bash
az sql server create \
  --resource-group uhambo-prod \
  --name uhambo-sql-server \
  --admin-user sqladmin \
  --admin-password YourSecurePassword123!

az sql db create \
  --resource-group uhambo-prod \
  --server uhambo-sql-server \
  --name uhambo_db
```

### Step 6: Create Storage Account
```bash
az storage account create \
  --resource-group uhambo-prod \
  --name uhamobostorage \
  --sku Standard_LRS
```

### Step 7: Create Key Vault
```bash
az keyvault create \
  --resource-group uhambo-prod \
  --name uhambo-vault \
  --location eastus

# Add secrets
az keyvault secret set \
  --vault-name uhambo-vault \
  --name DATABASE-CONNECTION-STRING \
  --value "your-connection-string"

az keyvault secret set \
  --vault-name uhambo-vault \
  --name JWT-SECRET \
  --value "your-jwt-secret"
```

### Step 8: Create Container Apps Environment
```bash
az containerapp env create \
  --name uhambo-environment \
  --resource-group uhambo-prod \
  --location eastus
```

### Step 9: Deploy AI Engine (Container App)
```bash
az containerapp create \
  --name ai-engine \
  --resource-group uhambo-prod \
  --environment uhambo-environment \
  --image uhamboregistry.azurecr.io/ai-engine:latest \
  --target-port 8000 \
  --ingress external \
  --cpu 0.5 \
  --memory 1Gi \
  --env-vars \
    AZURE_SQL_CONNECTION_STRING="@Microsoft.KeyVault(VaultName=uhambo-vault,SecretName=DATABASE-CONNECTION-STRING)" \
  --registry-server uhamboregistry.azurecr.io \
  --registry-username <registry-username> \
  --registry-password <registry-password>
```

### Step 10: Deploy Backend (Container App)
```bash
az containerapp create \
  --name backend \
  --resource-group uhambo-prod \
  --environment uhambo-environment \
  --image uhamboregistry.azurecr.io/backend:latest \
  --target-port 7071 \
  --ingress external \
  --cpu 0.5 \
  --memory 1Gi \
  --env-vars \
    AZURE_SQL_CONNECTION_STRING="@Microsoft.KeyVault(VaultName=uhambo-vault,SecretName=DATABASE-CONNECTION-STRING)" \
    JWT_SECRET="@Microsoft.KeyVault(VaultName=uhambo-vault,SecretName=JWT-SECRET)" \
  --registry-server uhamboregistry.azurecr.io
```

### Step 11: Deploy Frontend (App Service)
```bash
az appservice plan create \
  --name uhambo-plan \
  --resource-group uhambo-prod \
  --sku B1 \
  --is-linux

az webapp create \
  --resource-group uhambo-prod \
  --plan uhambo-plan \
  --name uhambo-frontend \
  --deployment-container-image-name uhamboregistry.azurecr.io/frontend:latest
```

### Step 12: Configure Custom Domain
```bash
# At Hostinger DNS, add CNAME record:
# Name: uhambo.io
# Type: CNAME
# Value: uhambo-frontend.azurewebsites.net

# Then bind to App Service
az webapp config hostname add \
  --resource-group uhambo-prod \
  --webapp-name uhambo-frontend \
  --hostname uhambo.io
```

### Step 13: Enable HTTPS (Auto-managed by Azure)
```bash
# Azure automatically manages SSL certificates
# You just need to wait a few minutes for it to provision
```

---

## 🔄 CI/CD Pipeline (GitHub Actions)

Create `.github/workflows/deploy-azure.yml`:

```yaml
name: Deploy to Azure

on:
  push:
    branches: [main]

env:
  REGISTRY_NAME: uhamboregistry
  IMAGE_AI_ENGINE: ai-engine
  IMAGE_BACKEND: backend
  IMAGE_FRONTEND: frontend

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Log in to Azure
        uses: azure/login@v1
        with:
          creds: ${{ secrets.AZURE_CREDENTIALS }}
      
      - name: Build & push AI Engine
        run: |
          az acr build \
            --registry ${{ env.REGISTRY_NAME }} \
            --image ${{ env.IMAGE_AI_ENGINE }}:${{ github.sha }} \
            --file Dockerfile.aiengine.prod \
            ./ai-engine
      
      - name: Build & push Backend
        run: |
          az acr build \
            --registry ${{ env.REGISTRY_NAME }} \
            --image ${{ env.IMAGE_BACKEND }}:${{ github.sha }} \
            --file Dockerfile.backend.prod \
            ./azure-functions
      
      - name: Build & push Frontend
        run: |
          az acr build \
            --registry ${{ env.REGISTRY_NAME }} \
            --image ${{ env.IMAGE_FRONTEND }}:${{ github.sha }} \
            --file Dockerfile.frontend \
            ./frontend
      
      - name: Deploy to Container Apps
        run: |
          az containerapp update \
            --name ai-engine \
            --resource-group uhambo-prod \
            --image ${{ env.REGISTRY_NAME }}.azurecr.io/${{ env.IMAGE_AI_ENGINE }}:${{ github.sha }}
          
          az containerapp update \
            --name backend \
            --resource-group uhambo-prod \
            --image ${{ env.REGISTRY_NAME }}.azurecr.io/${{ env.IMAGE_BACKEND }}:${{ github.sha }}
          
          az webapp deployment container config \
            --name uhambo-frontend \
            --resource-group uhambo-prod \
            --enable-cd true
```

---

## 📝 Detailed Deployment Steps

### Step A: Local Preparation
```powershell
# 1. Make sure all code is committed
cd c:\Uhambo\studio
git add .
git commit -m "Ready for Azure deployment"
git push origin main

# 2. Verify Docker files exist
ls Dockerfile.*.prod
```

### Step B: Azure Setup
```bash
# 1. Install Azure CLI (if not done)
# 2. Login
az login

# 3. Create resource group
az group create --name uhambo-prod --location eastus

# 4. Create container registry
az acr create --resource-group uhambo-prod --name uhamboregistry --sku Basic
```

### Step C: Push Images to Azure
```bash
# Login to registry
az acr login --name uhamboregistry

# Push all 3 images (from workspace root)
az acr build --registry uhamboregistry --image ai-engine:v1 --file Dockerfile.aiengine.prod ./ai-engine
az acr build --registry uhamboregistry --image backend:v1 --file Dockerfile.backend.prod ./azure-functions
az acr build --registry uhamboregistry --image frontend:v1 --file Dockerfile.frontend ./frontend

# View images
az acr repository list --name uhamboregistry --output table
```

### Step D: Create Database & Storage
```bash
# SQL Server
az sql server create \
  --resource-group uhambo-prod \
  --name uhambo-db \
  --admin-user sqladmin \
  --admin-password "ChangeMe123!@#"

az sql db create \
  --resource-group uhambo-prod \
  --server uhambo-db \
  --name uhambo

# Storage
az storage account create \
  --resource-group uhambo-prod \
  --name uhamobostorage123 \
  --sku Standard_LRS

# Key Vault
az keyvault create \
  --resource-group uhambo-prod \
  --name uhambo-vault \
  --location eastus
```

### Step E: Deploy Services
```bash
# Create Container Apps environment
az containerapp env create \
  --name uhambo-env \
  --resource-group uhambo-prod \
  --location eastus

# Deploy AI Engine
az containerapp create \
  --name ai-engine \
  --resource-group uhambo-prod \
  --environment uhambo-env \
  --image uhamboregistry.azurecr.io/ai-engine:v1 \
  --target-port 8000 \
  --ingress external \
  --cpu 0.5 \
  --memory 1.0Gi

# Deploy Backend
az containerapp create \
  --name backend \
  --resource-group uhambo-prod \
  --environment uhambo-env \
  --image uhamboregistry.azurecr.io/backend:v1 \
  --target-port 7071 \
  --ingress external \
  --cpu 0.5 \
  --memory 1.0Gi

# Deploy Frontend
az appservice plan create \
  --name uhambo-plan \
  --resource-group uhambo-prod \
  --sku B1 \
  --is-linux

az webapp create \
  --resource-group uhambo-prod \
  --plan uhambo-plan \
  --name uhambo-web \
  --deployment-container-image-name uhamboregistry.azurecr.io/frontend:v1
```

### Step F: Configure DNS & Domain
```bash
# Get the frontend app URL
az webapp show \
  --resource-group uhambo-prod \
  --name uhambo-web \
  --query "defaultHostName" --output tsv

# At Hostinger DNS, add:
# Type: CNAME
# Name: uhambo.io
# Value: [value from above]

# Configure custom domain
az webapp config hostname add \
  --resource-group uhambo-prod \
  --webapp-name uhambo-web \
  --hostname uhambo.io
```

---

## ✅ Post-Deployment Verification

```bash
# 1. Check resource group
az group show --name uhambo-prod

# 2. List all resources
az resource list --resource-group uhambo-prod --output table

# 3. Check container apps
az containerapp list --resource-group uhambo-prod --output table

# 4. Check frontend app
az webapp show --resource-group uhambo-prod --name uhambo-web --query "state"

# 5. Get logs
az containerapp logs show \
  --name ai-engine \
  --resource-group uhambo-prod \
  --follow

# 6. Test endpoints
curl https://uhambo.io
curl https://uhambo.io/api/health
curl https://uhambo.io/ai/health
```

---

## 💰 Cost Optimization

To keep costs LOW:

1. **Use B1 App Service** (~$10/month) instead of B2 or higher
2. **Use 0.5 CPU, 1GB RAM** for Container Apps (scale up if needed)
3. **Use Basic SQL Tier** (~$15/month)
4. **Use Free App Insights tier** (first 5GB free/month)
5. **Enable auto-scale** rules to shut down at off-peak

---

## 🆘 Troubleshooting

### Deployment fails
```bash
# Check logs
az containerapp logs show --name ai-engine --resource-group uhambo-prod --follow

# Restart
az containerapp revision activate --resource-group uhambo-prod --name ai-engine --revision <revision-id>
```

### Domain not working
```bash
# Check DNS propagation
nslookup uhambo.io

# Verify custom domain binding
az webapp config hostname list --resource-group uhambo-prod --webapp-name uhambo-web
```

### Database connection fails
```bash
# Get connection string
az sql db show-connection-string \
  --client sqlcmd \
  --server uhambo-db \
  --name uhambo

# Test connection (from container)
az containerapp exec -n backend -g uhambo-prod --command "npm run test:db"
```

---

## 📚 Next Steps

1. ✅ Follow "Deployment Steps" section above
2. ✅ Verify with "Post-Deployment Verification"
3. ✅ Test all endpoints
4. ✅ Monitor with Application Insights
5. ✅ Set up Azure Alerts for errors/slowness

---

**Ready? Let's deploy to Azure!** 🚀
