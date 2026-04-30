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

function Write-Warning-Custom {
    Write-Host "[!] $args" -ForegroundColor Yellow
}

function Write-Info {
    Write-Host "[i] $args" -ForegroundColor Cyan
}
