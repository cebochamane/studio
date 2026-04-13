# Lecture Backend - Setup & Deployment Guide

## Quick Start

This guide walks you through setting up the Uhambo Lecture Backend from scratch.

## Prerequisites

1. **Azure Account** with active subscription
2. **Node.js** >= 16.x
3. **Azure Functions Core Tools** - Install from https://docs.microsoft.com/azure/azure-functions/functions-run-local
4. **SQL Server Management Studio** (optional, for database management)
5. **VS Code** with Azure Extensions (recommended)

## Step 1: Create Azure Resources

### 1.1 Create Resource Group

```bash
az group create \
  --name uhambo-rg \
  --location eastus
```

### 1.2 Create Storage Account

```bash
az storage account create \
  --name uhambostore \
  --resource-group uhambo-rg \
  --location eastus \
  --sku Standard_LRS
```

Get connection string:

```bash
az storage account show-connection-string \
  --name uhambostore \
  --resource-group uhambo-rg \
  --query connectionString -o tsv
```

### 1.3 Create SQL Database

```bash
# Create SQL Server
az sql server create \
  --name uhambo-sql-server \
  --resource-group uhambo-rg \
  --location eastus \
  --admin-user sqladmin \
  --admin-password YourP@ssw0rd123!

# Configure firewall (allows Azure services)
az sql server firewall-rule create \
  --server uhambo-sql-server \
  --resource-group uhambo-rg \
  --name AllowAzureServices \
  --start-ip-address 0.0.0.0 \
  --end-ip-address 0.0.0.0

# Create database
az sql db create \
  --server uhambo-sql-server \
  --resource-group uhambo-rg \
  --name uhambo \
  --service-objective Basic
```

Get connection string:

```bash
az sql db show-connection-string \
  --server uhambo-sql-server \
  --name uhambo \
  --client sqlserver
```

### 1.4 Create Speech Service

```bash
az cognitiveservices account create \
  --name uhambo-speech \
  --resource-group uhambo-rg \
  --kind SpeechServices \
  --sku S0 \
  --location eastus \
  --yes
```

Get API key:

```bash
az cognitiveservices account keys list \
  --name uhambo-speech \
  --resource-group uhambo-rg \
  --query key1 -o tsv
```

### 1.5 Create Azure OpenAI (if using)

```bash
az cognitiveservices account create \
  --name uhambo-openai \
  --resource-group uhambo-rg \
  --kind OpenAI \
  --sku S0 \
  --location eastus \
  --yes

# Get API key
az cognitiveservices account keys list \
  --name uhambo-openai \
  --resource-group uhambo-rg \
  --query key1 -o tsv

# Get endpoint
az cognitiveservices account show \
  --name uhambo-openai \
  --resource-group uhambo-rg \
  --query properties.endpoint -o tsv
```

### 1.6 Create Function App

```bash
az functionapp create \
  --resource-group uhambo-rg \
  --consumption-plan-location eastus \
  --runtime node \
  --runtime-version 18 \
  --functions-version 4 \
  --name uhambo-functions \
  --storage-account uhambostore
```

## Step 2: Setup Database Schema

### 2.1 Connect to SQL Database

Using SSMS (SQL Server Management Studio):

1. Open SSMS
2. Server name: `uhambo-sql-server.database.windows.net`
3. Authentication: SQL Server Authentication
4. Login: `sqladmin`
5. Password: Your admin password

### 2.2 Create Lectures Table

Run the SQL script from `src/database/schema.sql`:

```sql
CREATE TABLE Lectures (
    id INT PRIMARY KEY IDENTITY(1,1),
    title NVARCHAR(255) NOT NULL,
    course NVARCHAR(255) NOT NULL,
    userId NVARCHAR(255) NOT NULL,
    blobUrl NVARCHAR(MAX) NOT NULL,
    transcript NVARCHAR(MAX),
    summary NVARCHAR(MAX),
    keyConcepts NVARCHAR(MAX),
    flashcards NVARCHAR(MAX),
    processingStatus NVARCHAR(50) DEFAULT 'pending',
    processingError NVARCHAR(MAX),
    createdAt DATETIME DEFAULT GETDATE(),
    updatedAt DATETIME DEFAULT GETDATE(),
    INDEX idx_userId_createdAt (userId, createdAt DESC),
    INDEX idx_course (course),
    INDEX idx_processingStatus (processingStatus)
);
```

## Step 3: Configure Local Development

### 3.1 Clone or Navigate to Project

```bash
cd azure-functions
```

### 3.2 Install Dependencies

```bash
npm install
```

### 3.3 Update `local.settings.json`

```json
{
  "IsEncrypted": false,
  "Values": {
    "AzureWebJobsStorage": "DefaultEndpointsProtocol=https;AccountName=uhambostore;AccountKey=YOUR_STORAGE_KEY;EndpointSuffix=core.windows.net",
    "FUNCTIONS_WORKER_RUNTIME": "node",
    "AZURE_SQL_CONNECTION_STRING": "Server=tcp:uhambo-sql-server.database.windows.net,1433;Initial Catalog=uhambo;Persist Security Info=False;User ID=sqladmin;Password=YourP@ssw0rd123!;Encrypt=True;Connection Timeout=30;",
    "BLOB_STORAGE_CONNECTION_STRING": "DefaultEndpointsProtocol=https;AccountName=uhambostore;AccountKey=YOUR_STORAGE_KEY;EndpointSuffix=core.windows.net",
    "AZURE_SPEECH_KEY": "YOUR_SPEECH_API_KEY",
    "AZURE_SPEECH_REGION": "eastus",
    "SPEECH_LANGUAGE": "en-US",
    "OPENAI_API_KEY": "YOUR_OPENAI_KEY",
    "USE_AZURE_OPENAI": "false"
  }
}
```

**Replace with actual values from Step 1.**

### 3.4 Create Blob Containers and Queue

Using Azure Storage Explorer or CLI:

```bash
# Create lectures container
az storage container create \
  --name lectures \
  --account-name uhambostore

# Create process queue
az storage queue create \
  --name process-lectures \
  --account-name uhambostore
```

### 3.5 Test Locally

```bash
npm start
```

You should see:

```
Functions runtime started successfully
Listening on http://localhost:7071
Press ENTER to stop the worker process
```

### 3.6 Test API Endpoints

```bash
# Test upload
curl -X POST http://localhost:7071/api/uploadLecture \
  -H "Content-Type: application/json" \
  -d @test-upload.json

# Get lectures
curl "http://localhost:7071/api/getLectures?userId=testuser123"
```

## Step 4: Deploy to Azure

### 4.1 Build TypeScript

```bash
npm run build
```

### 4.2 Deploy Functions

```bash
func azure functionapp publish uhambo-functions
```

### 4.3 Set Production Environment Variables

```bash
az functionapp config appsettings set \
  --name uhambo-functions \
  --resource-group uhambo-rg \
  --settings \
  AZURE_SQL_CONNECTION_STRING="Server=tcp:uhambo-sql-server.database.windows.net,1433;Initial Catalog=uhambo;Persist Security Info=False;User ID=sqladmin;Password=YourP@ssw0rd123!;Encrypt=True;Connection Timeout=30;" \
  BLOB_STORAGE_CONNECTION_STRING="DefaultEndpointsProtocol=https;AccountName=uhambostore;AccountKey=YOUR_STORAGE_KEY;EndpointSuffix=core.windows.net" \
  AZURE_SPEECH_KEY="YOUR_SPEECH_KEY" \
  AZURE_SPEECH_REGION="eastus" \
  OPENAI_API_KEY="YOUR_OPENAI_KEY" \
  USE_AZURE_OPENAI="true"
```

### 4.4 Verify Deployment

```bash
# Get function app URL
az functionapp show \
  --name uhambo-functions \
  --resource-group uhambo-rg \
  --query defaultHostName -o tsv
```

Your API will be available at:

```
https://uhambo-functions.azurewebsites.net/api/uploadLecture
https://uhambo-functions.azurewebsites.net/api/getLectures
https://uhambo-functions.azurewebsites.net/api/deleteLecture
```

## Step 5: Monitor & Troubleshoot

### View Function Logs

```bash
func azure functionapp logstream uhambo-functions
```

### Check Application Insights

1. Go to Azure Portal
2. Navigate to `uhambo-functions`
3. Click "Application Insights"
4. View live metrics and logs

### Check Database

```bash
# Connect with SSMS or Azure CLI
az sql db query \
  --server uhambo-sql-server \
  --database uhambo \
  --query "SELECT * FROM Lectures" \
  --username sqladmin \
  --password YourP@ssw0rd123!
```

### Check Queue

```bash
az storage message peek \
  --queue-name process-lectures \
  --account-name uhambostore
```

## Step 6: Frontend Integration

Update your Next.js frontend with the API base URL:

```env
# .env.local
NEXT_PUBLIC_API_BASE_URL=https://uhambo-functions.azurewebsites.net/api
```

Example API calls:

```javascript
// Upload lecture
async function uploadLecture(file, title, course, userId) {
  const reader = new FileReader();

  return new Promise((resolve) => {
    reader.onload = async (e) => {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/uploadLecture`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            course,
            userId,
            file: e.target.result.split(",")[1],
          }),
        },
      );
      resolve(await response.json());
    };
    reader.readAsDataURL(file);
  });
}

// Get lectures
async function getLectures(userId) {
  const response = await fetch(
    `${process.env.NEXT_PUBLIC_API_BASE_URL}/getLectures?userId=${userId}`,
  );
  return await response.json();
}
```

## Cost Estimation

| Service         | Tier          | Estimated Monthly Cost      |
| --------------- | ------------- | --------------------------- |
| Storage Account | Standard LRS  | ~$0.50                      |
| SQL Database    | Basic (5 DTU) | ~$5                         |
| Function App    | Consumption   | Pay-per-execution (~$10-50) |
| Speech Services | S0            | ~$150                       |
| OpenAI          | GPT-4         | Variable (~$100-500+)       |
| **Total**       |               | **~$265-705**               |

**Optimization Tips:**

- Use Speech Services S0 (1M free requests included)
- Use GPT-3.5 instead of GPT-4 for cost savings
- Implement caching for repeated transcriptions
- Archive old lectures to reduce storage costs

## Cleanup

To delete all resources and stop incurring charges:

```bash
az group delete --name uhambo-rg
```

## Support

For issues see:

- [LECTURE_BACKEND_README.md](./LECTURE_BACKEND_README.md) - Detailed API documentation
- [README.md](./README.md) - General backend overview
- [Azure Functions Documentation](https://docs.microsoft.com/azure/azure-functions/)
