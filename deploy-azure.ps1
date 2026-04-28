# Uhambo - Azure Deployment Script (PowerShell)
# Run this on your Windows machine before deployment

param(
    [string]$Action = "full"
)

# Configuration
$ResourceGroup = "uhambo-prod"
$Location = "eastus"
$RegistryName = "uhamboregistry"
$SqlServer = "uhambo-db"
$SqlDatabase = "uhambo"
$StorageAccount = "uhamobostorage"
$KeyVault = "uhambo-vault"
$ContainerEnv = "uhambo-env"
$AppPlan = "uhambo-plan"
$WebAppName = "uhambo-web"

# Color functions
function Write-Success {
    Write-Host "[OK] $args" -ForegroundColor Green
}

function Write-Error-Custom {
    Write-Host "[ERROR] $args" -ForegroundColor Red
    exit 1
}

function Write-Warning {
    Write-Host "[!] $args" -ForegroundColor Yellow
}

function Write-Info {
    Write-Host "[i] $args" -ForegroundColor Cyan
}

# Check prerequisites
function Check-Prerequisites {
    Write-Info "Checking prerequisites..."
    
    # Check Azure CLI
    try {
        $azVersion = az version --output json | ConvertFrom-Json
        Write-Success "Azure CLI version $($azVersion.'azure-cli') found"
    }
    catch {
        Write-Error-Custom "Azure CLI not found. Install from: https://docs.microsoft.com/en-us/cli/azure/install-azure-cli"
    }
    
    # Check Docker
    try {
        $dockerVersion = docker --version
        Write-Success "$dockerVersion found"
    }
    catch {
        Write-Error-Custom "Docker not found. Install from: https://docs.docker.com/desktop/install/windows-install/"
    }
    
    # Check Git
    try {
        $gitVersion = git --version
        Write-Success "$gitVersion found"
    }
    catch {
        Write-Error-Custom "Git not found. Install from: https://git-scm.com/download/win"
    }
    
    # Check Azure login
    try {
        $account = az account show | ConvertFrom-Json
        Write-Success "Logged in to Azure as $($account.user.name)"
    }
    catch {
        Write-Warning "Not logged in to Azure. Running 'az login'..."
        az login
    }
}

# Get subscription
function Get-Subscription {
    Write-Info "Getting current Azure subscription..."
    $subscription = az account show --query id -o tsv
    Write-Success "Using subscription: $subscription"
    return $subscription
}

# Create resource group
function New-ResourceGroup {
    Write-Info "Creating resource group: $ResourceGroup..."
    
    $exists = az group exists --name $ResourceGroup --query value -o tsv
    if ($exists -eq "true") {
        Write-Warning "Resource group already exists"
    }
    else {
        az group create --name $ResourceGroup --location $Location | Out-Null
        Write-Success "Resource group created"
    }
}

# Create container registry
function New-ContainerRegistry {
    Write-Info "Creating container registry: $RegistryName..."
    
    try {
        $exists = az acr show --resource-group $ResourceGroup --name $RegistryName --query name -o tsv 2>$null
        if ($exists) {
            Write-Warning "Container registry already exists"
        } else {
            throw "Registry does not exist, creating..."
        }
    }
    catch {
        Write-Info "Registry not found, creating new registry..."
        az acr create --resource-group $ResourceGroup --name $RegistryName --sku Basic --location $Location 2>&1 | Out-Null
        $created = az acr show --resource-group $ResourceGroup --name $RegistryName --query name -o tsv 2>$null
        if ($created) {
            Write-Success "Container registry created"
        } else {
            Write-Error-Custom "Failed to create container registry"
        }
    }
}

# Build and push Docker images
function Build-PushImages {
    Write-Info "Building and pushing Docker images..."
    
    # Login to registry
    Write-Info "Logging in to container registry..."
    az acr login --name $RegistryName | Out-Null
    
    # Build AI Engine
    Write-Info "Building and pushing AI Engine image..."
    az acr build --registry $RegistryName --image ai-engine:latest --file Dockerfile.aiengine.prod ./ai-engine | Out-Null
    Write-Success "AI Engine image pushed"
    
    # Build Backend
    Write-Info "Building and pushing Backend image..."
    az acr build --registry $RegistryName --image backend:latest --file Dockerfile.backend.prod ./azure-functions | Out-Null
    Write-Success "Backend image pushed"
    
    # Build Frontend
    Write-Info "Building and pushing Frontend image..."
    az acr build --registry $RegistryName --image frontend:latest --file Dockerfile.frontend ./frontend | Out-Null
    Write-Success "Frontend image pushed"
}

# Create SQL Server and Database
function New-SqlServer {
    Write-Info "Creating SQL Server and database..."
    
    # Generate random password
    $timestamp = (Get-Date).Ticks.ToString().Substring((Get-Date).Ticks.ToString().Length - 4)
    $SqlPassword = "Uhambo$timestamp!@#"
    
    try {
        $exists = az sql server show --resource-group $ResourceGroup --name $SqlServer --query name -o tsv
        Write-Warning "SQL Server already exists"
    }
    catch {
        az sql server create `
            --resource-group $ResourceGroup `
            --name $SqlServer `
            --admin-user sqladmin `
            --admin-password $SqlPassword | Out-Null
        
        # Allow Azure services
        az sql server firewall-rule create `
            --resource-group $ResourceGroup `
            --server $SqlServer `
            --name AllowAzureServices `
            --start-ip-address 0.0.0.0 `
            --end-ip-address 0.0.0.0 | Out-Null
        
        Write-Success "SQL Server created"
        Write-Warning "SQL Admin Password: $SqlPassword (SAVE THIS!)"
    }
    
    # Create database
    try {
        $exists = az sql db show --resource-group $ResourceGroup --server $SqlServer --name $SqlDatabase --query name -o tsv
        Write-Warning "Database already exists"
    }
    catch {
        az sql db create --resource-group $ResourceGroup --server $SqlServer --name $SqlDatabase | Out-Null
        Write-Success "Database created"
    }
}

# Create storage account
function New-StorageAccount {
    Write-Info "Creating storage account..."
    
    try {
        $exists = az storage account show --resource-group $ResourceGroup --name $StorageAccount --query name -o tsv
        Write-Warning "Storage account already exists"
    }
    catch {
        az storage account create `
            --resource-group $ResourceGroup `
            --name $StorageAccount `
            --sku Standard_LRS | Out-Null
        Write-Success "Storage account created"
    }
}

# Create Key Vault
function New-KeyVault {
    Write-Info "Creating Key Vault..."
    
    try {
        $exists = az keyvault show --resource-group $ResourceGroup --name $KeyVault --query name -o tsv
        Write-Warning "Key Vault already exists"
    }
    catch {
        az keyvault create `
            --resource-group $ResourceGroup `
            --name $KeyVault `
            --location $Location | Out-Null
        Write-Success "Key Vault created"
    }
    
    # Store secrets
    Write-Info "Storing secrets in Key Vault..."
    
    # Generate JWT secret
    Add-Type -AssemblyName System.Security
    $RandomBytes = New-Object Byte[] 32
    $RNG = [System.Security.Cryptography.RNGCryptoServiceProvider]::new()
    $RNG.GetBytes($RandomBytes)
    $JwtSecret = [Convert]::ToBase64String($RandomBytes)
    
    az keyvault secret set --vault-name $KeyVault --name JWT-SECRET --value $JwtSecret | Out-Null
    
    Write-Success "Secrets stored in Key Vault"
}

# Create Container Apps Environment
function New-ContainerAppsEnv {
    Write-Info "Creating Container Apps environment..."
    
    try {
        $exists = az containerapp env show --resource-group $ResourceGroup --name $ContainerEnv --query name -o tsv
        Write-Warning "Container Apps environment already exists"
    }
    catch {
        az containerapp env create `
            --name $ContainerEnv `
            --resource-group $ResourceGroup `
            --location $Location | Out-Null
        Write-Success "Container Apps environment created"
    }
}

# Deploy AI Engine
function Deploy-AiEngine {
    Write-Info "Deploying AI Engine..."
    
    $RegistryUrl = az acr show --resource-group $ResourceGroup --name $RegistryName --query loginServer -o tsv
    $RegistryUser = az acr credential show --resource-group $ResourceGroup --name $RegistryName --query username -o tsv
    $RegistryPass = az acr credential show --resource-group $ResourceGroup --name $RegistryName --query "passwords[0].value" -o tsv
    
    try {
        $exists = az containerapp show --resource-group $ResourceGroup --name ai-engine --query name -o tsv
        Write-Warning "AI Engine already deployed, updating..."
        az containerapp update `
            --name ai-engine `
            --resource-group $ResourceGroup `
            --image "$RegistryUrl/ai-engine:latest" | Out-Null
    }
    catch {
        az containerapp create `
            --name ai-engine `
            --resource-group $ResourceGroup `
            --environment $ContainerEnv `
            --image "$RegistryUrl/ai-engine:latest" `
            --target-port 8000 `
            --ingress external `
            --cpu 0.5 `
            --memory 1.0Gi `
            --registry-server $RegistryUrl `
            --registry-username $RegistryUser `
            --registry-password $RegistryPass | Out-Null
    }
    
    Write-Success "AI Engine deployed"
}

# Deploy Backend
function Deploy-Backend {
    Write-Info "Deploying Backend..."
    
    $RegistryUrl = az acr show --resource-group $ResourceGroup --name $RegistryName --query loginServer -o tsv
    $RegistryUser = az acr credential show --resource-group $ResourceGroup --name $RegistryName --query username -o tsv
    $RegistryPass = az acr credential show --resource-group $ResourceGroup --name $RegistryName --query "passwords[0].value" -o tsv
    
    try {
        $exists = az containerapp show --resource-group $ResourceGroup --name backend --query name -o tsv
        Write-Warning "Backend already deployed, updating..."
        az containerapp update `
            --name backend `
            --resource-group $ResourceGroup `
            --image "$RegistryUrl/backend:latest" | Out-Null
    }
    catch {
        az containerapp create `
            --name backend `
            --resource-group $ResourceGroup `
            --environment $ContainerEnv `
            --image "$RegistryUrl/backend:latest" `
            --target-port 7071 `
            --ingress external `
            --cpu 0.5 `
            --memory 1.0Gi `
            --registry-server $RegistryUrl `
            --registry-username $RegistryUser `
            --registry-password $RegistryPass | Out-Null
    }
    
    Write-Success "Backend deployed"
}

# Deploy Frontend
function Deploy-Frontend {
    Write-Info "Deploying Frontend..."
    
    $RegistryUrl = az acr show --resource-group $ResourceGroup --name $RegistryName --query loginServer -o tsv
    
    # Create App Service plan
    try {
        $exists = az appservice plan show --resource-group $ResourceGroup --name $AppPlan --query name -o tsv
        Write-Warning "App Service plan already exists"
    }
    catch {
        az appservice plan create `
            --resource-group $ResourceGroup `
            --name $AppPlan `
            --sku B1 `
            --is-linux | Out-Null
        Write-Success "App Service plan created"
    }
    
    # Create web app
    try {
        $exists = az webapp show --resource-group $ResourceGroup --name $WebAppName --query name -o tsv
        Write-Warning "Web app already exists, updating..."
    }
    catch {
        az webapp create `
            --resource-group $ResourceGroup `
            --plan $AppPlan `
            --name $WebAppName `
            --deployment-container-image-name "$RegistryUrl/frontend:latest" | Out-Null
    }
    
    Write-Success "Frontend deployed"
}

# Configure domain
function Configure-Domain {
    Write-Info "Configuring custom domain..."
    
    $WebAppHost = az webapp show --resource-group $ResourceGroup --name $WebAppName --query defaultHostName -o tsv
    
    Write-Warning "To complete domain setup, add this CNAME record at Hostinger DNS:"
    Write-Host "  Name: uhambo.io"
    Write-Host "  Type: CNAME"
    Write-Host "  Value: $WebAppHost"
    Write-Host ""
    
    $response = Read-Host "Have you added the CNAME record? (y/n)"
    if ($response -eq "y" -or $response -eq "Y") {
        az webapp config hostname add `
            --resource-group $ResourceGroup `
            --webapp-name $WebAppName `
            --hostname uhambo.io | Out-Null
        Write-Success "Custom domain configured"
    }
    else {
        Write-Warning "Skipping custom domain configuration"
    }
}

# Verify deployment
function Verify-Deployment {
    Write-Info "Verifying deployment..."
    
    Write-Info "Resource group resources:"
    az resource list --resource-group $ResourceGroup --output table
    
    Write-Info "Container apps:"
    az containerapp list --resource-group $ResourceGroup --output table
    
    Write-Info "Web app:"
    az webapp show --resource-group $ResourceGroup --name $WebAppName --query "{name: name, state: state, defaultHostName: defaultHostName}" -o table
    
    Write-Success "Deployment verification complete"
}

# Show endpoints
function Show-Endpoints {
    Write-Info "Your deployment endpoints:"
    
    $AiEngineUrl = az containerapp show --resource-group $ResourceGroup --name ai-engine --query "properties.configuration.ingress.fqdn" -o tsv
    $BackendUrl = az containerapp show --resource-group $ResourceGroup --name backend --query "properties.configuration.ingress.fqdn" -o tsv
    $FrontendUrl = az webapp show --resource-group $ResourceGroup --name $WebAppName --query defaultHostName -o tsv
    
    Write-Host ""
    Write-Host "AI Engine:  https://$AiEngineUrl" -ForegroundColor Green
    Write-Host "Backend:    https://$BackendUrl" -ForegroundColor Green
    Write-Host "Frontend:   https://uhambo.io (or https://$FrontendUrl)" -ForegroundColor Green
    Write-Host ""
}

# Main deployment flow
function Main {
    Clear-Host
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Blue
    Write-Host "    Uhambo - Azure Deployment" -ForegroundColor Blue
    Write-Host "========================================" -ForegroundColor Blue
    Write-Host ""
    
    Check-Prerequisites
    Get-Subscription
    New-ResourceGroup
    New-ContainerRegistry
    Build-PushImages
    New-SqlServer
    New-StorageAccount
    New-KeyVault
    New-ContainerAppsEnv
    Deploy-AiEngine
    Deploy-Backend
    Deploy-Frontend
    Configure-Domain
    Verify-Deployment
    Show-Endpoints
    
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Green
    Write-Host "  Deployment Complete!" -ForegroundColor Green
    Write-Host "========================================" -ForegroundColor Green
    Write-Host ""
    Write-Host "Next steps:"
    Write-Host "1. Wait for DNS propagation (up to 24 hours)"
    Write-Host "2. Visit https://uhambo.io to verify"
    Write-Host "3. Monitor with: az containerapp logs show -n ai-engine -g $ResourceGroup --follow"
    Write-Host ""
}

# Run deployment
Main
