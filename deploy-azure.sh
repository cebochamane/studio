#!/bin/bash

# Uhambo - Azure Deployment Script
# This script automates the entire deployment process to Azure

set -e

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
RESOURCE_GROUP="uhambo-prod"
LOCATION="eastus"
REGISTRY_NAME="uhamboregistry"
SQL_SERVER="uhambo-db"
SQL_DB="uhambo"
STORAGE_ACCOUNT="uhamobostorage"
KEY_VAULT="uhambo-vault"
CONTAINER_ENV="uhambo-env"
APP_PLAN="uhambo-plan"
WEBAPP_NAME="uhambo-web"

# Functions
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
    exit 1
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

# Check prerequisites
check_prerequisites() {
    log_info "Checking prerequisites..."
    
    # Check Azure CLI
    if ! command -v az &> /dev/null; then
        log_error "Azure CLI not found. Please install it: https://docs.microsoft.com/en-us/cli/azure/install-azure-cli"
    fi
    
    # Check Docker
    if ! command -v docker &> /dev/null; then
        log_error "Docker not found. Please install it: https://docs.docker.com/get-docker/"
    fi
    
    # Check Git
    if ! command -v git &> /dev/null; then
        log_error "Git not found. Please install it: https://git-scm.com/"
    fi
    
    # Check Azure login
    if ! az account show &> /dev/null; then
        log_warning "Not logged in to Azure. Running 'az login'..."
        az login
    fi
    
    log_success "All prerequisites met"
}

# Get current subscription
get_subscription() {
    log_info "Getting current Azure subscription..."
    SUBSCRIPTION=$(az account show --query id -o tsv)
    log_success "Using subscription: $SUBSCRIPTION"
}

# Create resource group
create_resource_group() {
    log_info "Creating resource group: $RESOURCE_GROUP..."
    
    if az group exists --name "$RESOURCE_GROUP" --query value -o tsv | grep -q true; then
        log_warning "Resource group already exists"
    else
        az group create \
            --name "$RESOURCE_GROUP" \
            --location "$LOCATION"
        log_success "Resource group created"
    fi
}

# Create container registry
create_container_registry() {
    log_info "Creating container registry: $REGISTRY_NAME..."
    
    if az acr show --resource-group "$RESOURCE_GROUP" --name "$REGISTRY_NAME" &> /dev/null; then
        log_warning "Container registry already exists"
    else
        az acr create \
            --resource-group "$RESOURCE_GROUP" \
            --name "$REGISTRY_NAME" \
            --sku Basic
        log_success "Container registry created"
    fi
}

# Build and push Docker images
build_and_push_images() {
    log_info "Building and pushing Docker images..."
    
    # Login to registry
    log_info "Logging in to container registry..."
    az acr login --name "$REGISTRY_NAME"
    
    # Get registry URL
    REGISTRY_URL=$(az acr show --resource-group "$RESOURCE_GROUP" --name "$REGISTRY_NAME" --query loginServer -o tsv)
    
    # Build and push AI Engine
    log_info "Building and pushing AI Engine image..."
    az acr build \
        --registry "$REGISTRY_NAME" \
        --image ai-engine:latest \
        --file Dockerfile.aiengine.prod \
        ./ai-engine
    log_success "AI Engine image pushed"
    
    # Build and push Backend
    log_info "Building and pushing Backend image..."
    az acr build \
        --registry "$REGISTRY_NAME" \
        --image backend:latest \
        --file Dockerfile.backend.prod \
        ./azure-functions
    log_success "Backend image pushed"
    
    # Build and push Frontend
    log_info "Building and pushing Frontend image..."
    az acr build \
        --registry "$REGISTRY_NAME" \
        --image frontend:latest \
        --file Dockerfile.frontend \
        ./frontend
    log_success "Frontend image pushed"
}

# Create SQL Server and Database
create_sql_server() {
    log_info "Creating SQL Server and database..."
    
    # Generate random password
    SQL_PASSWORD="Uhambo$(date +%s | tail -c 4)!@#"
    
    if az sql server show --resource-group "$RESOURCE_GROUP" --name "$SQL_SERVER" &> /dev/null; then
        log_warning "SQL Server already exists"
    else
        az sql server create \
            --resource-group "$RESOURCE_GROUP" \
            --name "$SQL_SERVER" \
            --admin-user sqladmin \
            --admin-password "$SQL_PASSWORD"
        
        # Allow Azure services to access
        az sql server firewall-rule create \
            --resource-group "$RESOURCE_GROUP" \
            --server "$SQL_SERVER" \
            --name AllowAzureServices \
            --start-ip-address 0.0.0.0 \
            --end-ip-address 0.0.0.0
        
        log_success "SQL Server created"
        log_warning "SQL Admin Password: $SQL_PASSWORD (save this!)"
    fi
    
    # Create database
    if az sql db show --resource-group "$RESOURCE_GROUP" --server "$SQL_SERVER" --name "$SQL_DB" &> /dev/null; then
        log_warning "Database already exists"
    else
        az sql db create \
            --resource-group "$RESOURCE_GROUP" \
            --server "$SQL_SERVER" \
            --name "$SQL_DB"
        log_success "Database created"
    fi
}

# Create storage account
create_storage_account() {
    log_info "Creating storage account..."
    
    if az storage account show --resource-group "$RESOURCE_GROUP" --name "$STORAGE_ACCOUNT" &> /dev/null; then
        log_warning "Storage account already exists"
    else
        az storage account create \
            --resource-group "$RESOURCE_GROUP" \
            --name "$STORAGE_ACCOUNT" \
            --sku Standard_LRS
        log_success "Storage account created"
    fi
}

# Create Key Vault
create_key_vault() {
    log_info "Creating Key Vault..."
    
    if az keyvault show --resource-group "$RESOURCE_GROUP" --name "$KEY_VAULT" &> /dev/null; then
        log_warning "Key Vault already exists"
    else
        az keyvault create \
            --resource-group "$RESOURCE_GROUP" \
            --name "$KEY_VAULT" \
            --location "$LOCATION"
        log_success "Key Vault created"
    fi
    
    # Store secrets
    log_info "Storing secrets in Key Vault..."
    
    # Get SQL connection string
    SQL_CONN_STRING=$(az sql db show-connection-string \
        --client sqlcmd \
        --server "$SQL_SERVER" \
        --name "$SQL_DB")
    
    # Replace placeholders with actual values
    SQL_CONN_STRING="${SQL_CONN_STRING/<username>/sqladmin}"
    SQL_CONN_STRING="${SQL_CONN_STRING/<password>/$SQL_PASSWORD}"
    
    # Store in Key Vault
    az keyvault secret set \
        --vault-name "$KEY_VAULT" \
        --name DATABASE-CONNECTION-STRING \
        --value "$SQL_CONN_STRING"
    
    # Generate JWT secret
    JWT_SECRET=$(openssl rand -base64 32)
    az keyvault secret set \
        --vault-name "$KEY_VAULT" \
        --name JWT-SECRET \
        --value "$JWT_SECRET"
    
    log_success "Secrets stored in Key Vault"
}

# Create Container Apps Environment
create_container_apps_env() {
    log_info "Creating Container Apps environment..."
    
    if az containerapp env show --resource-group "$RESOURCE_GROUP" --name "$CONTAINER_ENV" &> /dev/null; then
        log_warning "Container Apps environment already exists"
    else
        az containerapp env create \
            --name "$CONTAINER_ENV" \
            --resource-group "$RESOURCE_GROUP" \
            --location "$LOCATION"
        log_success "Container Apps environment created"
    fi
}

# Deploy AI Engine
deploy_ai_engine() {
    log_info "Deploying AI Engine..."
    
    REGISTRY_URL=$(az acr show --resource-group "$RESOURCE_GROUP" --name "$REGISTRY_NAME" --query loginServer -o tsv)
    REGISTRY_USER=$(az acr credential show --resource-group "$RESOURCE_GROUP" --name "$REGISTRY_NAME" --query username -o tsv)
    REGISTRY_PASS=$(az acr credential show --resource-group "$RESOURCE_GROUP" --name "$REGISTRY_NAME" --query passwords[0].value -o tsv)
    
    if az containerapp show --resource-group "$RESOURCE_GROUP" --name ai-engine &> /dev/null; then
        log_warning "AI Engine already deployed, updating..."
        az containerapp update \
            --name ai-engine \
            --resource-group "$RESOURCE_GROUP" \
            --image "$REGISTRY_URL/ai-engine:latest"
    else
        az containerapp create \
            --name ai-engine \
            --resource-group "$RESOURCE_GROUP" \
            --environment "$CONTAINER_ENV" \
            --image "$REGISTRY_URL/ai-engine:latest" \
            --target-port 8000 \
            --ingress external \
            --cpu 0.5 \
            --memory 1.0Gi \
            --registry-server "$REGISTRY_URL" \
            --registry-username "$REGISTRY_USER" \
            --registry-password "$REGISTRY_PASS"
    fi
    
    log_success "AI Engine deployed"
}

# Deploy Backend
deploy_backend() {
    log_info "Deploying Backend..."
    
    REGISTRY_URL=$(az acr show --resource-group "$RESOURCE_GROUP" --name "$REGISTRY_NAME" --query loginServer -o tsv)
    REGISTRY_USER=$(az acr credential show --resource-group "$RESOURCE_GROUP" --name "$REGISTRY_NAME" --query username -o tsv)
    REGISTRY_PASS=$(az acr credential show --resource-group "$RESOURCE_GROUP" --name "$REGISTRY_NAME" --query passwords[0].value -o tsv)
    
    if az containerapp show --resource-group "$RESOURCE_GROUP" --name backend &> /dev/null; then
        log_warning "Backend already deployed, updating..."
        az containerapp update \
            --name backend \
            --resource-group "$RESOURCE_GROUP" \
            --image "$REGISTRY_URL/backend:latest"
    else
        az containerapp create \
            --name backend \
            --resource-group "$RESOURCE_GROUP" \
            --environment "$CONTAINER_ENV" \
            --image "$REGISTRY_URL/backend:latest" \
            --target-port 7071 \
            --ingress external \
            --cpu 0.5 \
            --memory 1.0Gi \
            --registry-server "$REGISTRY_URL" \
            --registry-username "$REGISTRY_USER" \
            --registry-password "$REGISTRY_PASS"
    fi
    
    log_success "Backend deployed"
}

# Deploy Frontend
deploy_frontend() {
    log_info "Deploying Frontend..."
    
    REGISTRY_URL=$(az acr show --resource-group "$RESOURCE_GROUP" --name "$REGISTRY_NAME" --query loginServer -o tsv)
    
    # Create App Service plan
    if az appservice plan show --resource-group "$RESOURCE_GROUP" --name "$APP_PLAN" &> /dev/null; then
        log_warning "App Service plan already exists"
    else
        az appservice plan create \
            --resource-group "$RESOURCE_GROUP" \
            --name "$APP_PLAN" \
            --sku B1 \
            --is-linux
        log_success "App Service plan created"
    fi
    
    # Create web app
    if az webapp show --resource-group "$RESOURCE_GROUP" --name "$WEBAPP_NAME" &> /dev/null; then
        log_warning "Web app already exists, updating..."
    else
        az webapp create \
            --resource-group "$RESOURCE_GROUP" \
            --plan "$APP_PLAN" \
            --name "$WEBAPP_NAME" \
            --deployment-container-image-name "$REGISTRY_URL/frontend:latest"
    fi
    
    log_success "Frontend deployed"
}

# Configure custom domain
configure_domain() {
    log_info "Configuring custom domain..."
    
    WEBAPP_HOST=$(az webapp show --resource-group "$RESOURCE_GROUP" --name "$WEBAPP_NAME" --query defaultHostName -o tsv)
    
    log_warning "To complete domain setup, add this CNAME record at Hostinger DNS:"
    log_warning "  Name: uhambo.io"
    log_warning "  Type: CNAME"
    log_warning "  Value: $WEBAPP_HOST"
    
    read -p "Have you added the CNAME record? (y/n) " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        az webapp config hostname add \
            --resource-group "$RESOURCE_GROUP" \
            --webapp-name "$WEBAPP_NAME" \
            --hostname uhambo.io
        log_success "Custom domain configured"
    else
        log_warning "Skipping custom domain configuration"
    fi
}

# Verify deployment
verify_deployment() {
    log_info "Verifying deployment..."
    
    log_info "Resource group resources:"
    az resource list --resource-group "$RESOURCE_GROUP" --output table
    
    log_info "Container apps:"
    az containerapp list --resource-group "$RESOURCE_GROUP" --output table
    
    log_info "Web app:"
    az webapp show --resource-group "$RESOURCE_GROUP" --name "$WEBAPP_NAME" --query "{name: name, state: state, defaultHostName: defaultHostName}" -o table
    
    log_success "Deployment verification complete"
}

# Show endpoints
show_endpoints() {
    log_info "Your deployment endpoints:"
    
    AI_ENGINE_URL=$(az containerapp show --resource-group "$RESOURCE_GROUP" --name ai-engine --query properties.configuration.ingress.fqdn -o tsv)
    BACKEND_URL=$(az containerapp show --resource-group "$RESOURCE_GROUP" --name backend --query properties.configuration.ingress.fqdn -o tsv)
    FRONTEND_URL=$(az webapp show --resource-group "$RESOURCE_GROUP" --name "$WEBAPP_NAME" --query defaultHostName -o tsv)
    
    echo ""
    echo -e "${GREEN}AI Engine:${NC} https://$AI_ENGINE_URL"
    echo -e "${GREEN}Backend:${NC} https://$BACKEND_URL"
    echo -e "${GREEN}Frontend:${NC} https://uhambo.io (or https://$FRONTEND_URL)"
    echo ""
}

# Main deployment flow
main() {
    echo ""
    echo -e "${BLUE}========================================${NC}"
    echo -e "${BLUE}    Uhambo - Azure Deployment${NC}"
    echo -e "${BLUE}========================================${NC}"
    echo ""
    
    check_prerequisites
    get_subscription
    create_resource_group
    create_container_registry
    build_and_push_images
    create_sql_server
    create_storage_account
    create_key_vault
    create_container_apps_env
    deploy_ai_engine
    deploy_backend
    deploy_frontend
    configure_domain
    verify_deployment
    show_endpoints
    
    echo ""
    echo -e "${GREEN}========================================${NC}"
    echo -e "${GREEN}  Deployment Complete!${NC}"
    echo -e "${GREEN}========================================${NC}"
    echo ""
    echo "Next steps:"
    echo "1. Wait for DNS propagation (up to 24 hours)"
    echo "2. Visit https://uhambo.io to verify"
    echo "3. Monitor with: az containerapp logs show -n ai-engine -g $RESOURCE_GROUP --follow"
    echo ""
}

# Run main function
main
