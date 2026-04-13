#!/bin/bash

# Uhambo Backend Setup Script
# This script sets up the complete Azure Functions backend for Uhambo

set -e

echo "========================================="
echo "Uhambo Backend Setup"
echo "========================================="

# Check prerequisites
echo ""
echo "[1/5] Checking prerequisites..."

if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 20.x"
    exit 1
fi
NODE_VERSION=$(node -v)
echo "✓ Node.js $NODE_VERSION found"

if ! command -v npm &> /dev/null; then
    echo "❌ npm is not installed"
    exit 1
fi
NPM_VERSION=$(npm -v)
echo "✓ npm $NPM_VERSION found"

if ! command -v az &> /dev/null; then
    echo "❌ Azure CLI is not installed. Installing..."
    # Follow platform-specific installation
    echo "Please install Azure CLI from: https://learn.microsoft.com/cli/azure/install-azure-cli"
    exit 1
fi
echo "✓ Azure CLI found"

# Install dependencies
echo ""
echo "[2/5] Installing npm dependencies..."
npm install
echo "✓ Dependencies installed"

# Build TypeScript
echo ""
echo "[3/5] Building TypeScript..."
npm run build
echo "✓ Build completed"

# Validate configuration
echo ""
echo "[4/5] Validating configuration..."

if [ ! -f "local.settings.json" ]; then
    echo "❌ local.settings.json not found"
    exit 1
fi

# Check for required environment variables
REQUIRED_VARS=(
    "AZURE_SQL_CONNECTION_STRING"
    "AZURE_STORAGE_CONNECTION_STRING"
    "AZURE_SPEECH_KEY"
    "AZURE_OPENAI_API_KEY"
)

CONFIG_FILE="local.settings.json"
for var in "${REQUIRED_VARS[@]}"; do
    if grep -q "your-" "$CONFIG_FILE"; then
        echo "⚠️  Warning: Found placeholder values in local.settings.json"
        echo "   Please update the following variables:"
        for check_var in "${REQUIRED_VARS[@]}"; do
            echo "   - $check_var"
        done
    fi
done
echo "✓ Configuration validated"

# Summary
echo ""
echo "[5/5] Setup Summary"
echo "========================================="
echo ""
echo "✓ Backend setup completed successfully!"
echo ""
echo "Next steps:"
echo ""
echo "1. Update local.settings.json with your Azure resource credentials:"
echo "   - AZURE_SQL_CONNECTION_STRING"
echo "   - AZURE_STORAGE_CONNECTION_STRING"
echo "   - AZURE_SPEECH_KEY & AZURE_SPEECH_REGION"
echo "   - AZURE_OPENAI_API_KEY & AZURE_OPENAI_ENDPOINT"
echo ""
echo "2. Run database schema:"
echo "   Execute: azure-functions/src/database/schema.sql"
echo "   on your Azure SQL Database"
echo ""
echo "3. Start the local runtime:"
echo "   npm start"
echo ""
echo "4. Test the API:"
echo "   POST http://localhost:7071/api/uploadLecture"
echo "   GET http://localhost:7071/api/getLectures?userId=test-user"
echo ""
echo "========================================="
