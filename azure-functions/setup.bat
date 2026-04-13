@echo off
REM Uhambo Backend Setup Script for Windows
REM This script sets up the complete Azure Functions backend for Uhambo

setlocal enabledelayedexpansion

echo.
echo =========================================
echo Uhambo Backend Setup
echo =========================================
echo.

REM Check prerequisites
echo [1/5] Checking prerequisites...

where /q node
if errorlevel 1 (
    echo ❌ Node.js is not installed. Please install Node.js 20.x
    exit /b 1
)
for /f "tokens=*" %%i in ('node -v') do set NODE_VERSION=%%i
echo ✓ Node.js %NODE_VERSION% found

where /q npm
if errorlevel 1 (
    echo ❌ npm is not installed
    exit /b 1
)
for /f "tokens=*" %%i in ('npm -v') do set NPM_VERSION=%%i
echo ✓ npm %NPM_VERSION% found

where /q az
if errorlevel 1 (
    echo ❌ Azure CLI is not installed
    echo   Please install from: https://learn.microsoft.com/cli/azure/install-azure-cli
    exit /b 1
)
echo ✓ Azure CLI found

REM Install dependencies
echo.
echo [2/5] Installing npm dependencies...
call npm install
if errorlevel 1 (
    echo ❌ Failed to install dependencies
    exit /b 1
)
echo ✓ Dependencies installed

REM Build TypeScript
echo.
echo [3/5] Building TypeScript...
call npm run build
if errorlevel 1 (
    echo ❌ Build failed
    exit /b 1
)
echo ✓ Build completed

REM Validate configuration
echo.
echo [4/5] Validating configuration...

if not exist "local.settings.json" (
    echo ❌ local.settings.json not found
    exit /b 1
)

findstr /m "your-" local.settings.json >nul
if errorlevel 0 (
    echo ⚠️  Warning: Found placeholder values in local.settings.json
    echo    Please update the configuration values before running
)
echo ✓ Configuration validated

REM Summary
echo.
echo [5/5] Setup Summary
echo =========================================
echo.
echo ✓ Backend setup completed successfully!
echo.
echo Next steps:
echo.
echo 1. Update local.settings.json with your Azure credentials:
echo    - AZURE_SQL_CONNECTION_STRING
echo    - AZURE_STORAGE_CONNECTION_STRING
echo    - AZURE_SPEECH_KEY ^& AZURE_SPEECH_REGION
echo    - AZURE_OPENAI_API_KEY ^& AZURE_OPENAI_ENDPOINT
echo.
echo 2. Run database schema:
echo    Execute: azure-functions\src\database\schema.sql
echo    on your Azure SQL Database
echo.
echo 3. Start the local runtime:
echo    npm start
echo.
echo 4. Test the API:
echo    POST http://localhost:7071/api/uploadLecture
echo    GET http://localhost:7071/api/getLectures?userId=test-user
echo.
echo =========================================
echo.

endlocal
