# Uhambo Backend - Complete Implementation

This is the complete backend implementation for the Uhambo EdTech platform using Azure Functions, Azure SQL Database, Blob Storage, and AI services.

## 📋 Architecture Overview

```
Lecture Upload → Blob Storage → Database → Queue → Processing
                                            ↓
                                    Speech-to-Text
                                    ↓
                                    AI Generation
                                    ↓
                                    Database Update
```

## 📁 Project Structure

```
azure-functions/
├── src/
│   ├── functions/
│   │   ├── uploadLecture/          # POST /api/uploadLecture
│   │   ├── getLectures/            # GET /api/getLectures
│   │   ├── deleteLecture/          # DELETE /api/deleteLecture
│   │   ├── processLectureQueue/    # Queue trigger for processing
│   │   ├── signup/                 # User registration
│   │   ├── login/                  # User authentication
│   │   ├── getLessons/             # Get educational lessons
│   │   ├── getStudyTip/            # Get study tips
│   │   ├── leaderboard/            # Get leaderboard
│   │   └── submitProgress/         # Submit user progress
│   ├── shared/
│   │   ├── types.ts               # TypeScript interfaces
│   │   ├── env.ts                 # Environment configuration
│   │   ├── errors.ts              # Custom errors & logging
│   │   ├── db.ts                  # SQL connection pool
│   │   ├── blob.ts                # Blob Storage operations
│   │   ├── queue.ts               # Queue operations
│   │   ├── speech.ts              # Speech-to-Text service
│   │   └── ai.ts                  # AI content generation
│   └── database/
│       └── schema.sql             # Database schema
├── host.json                      # Azure Functions host config
├── local.settings.json            # Local development settings
├── package.json                   # Dependencies
├── tsconfig.json                  # TypeScript config
└── README.md                      # This file
```

## 🛠️ Technology Stack

- **Runtime**: Node.js with Azure Functions
- **Language**: TypeScript
- **Database**: Azure SQL Database
- **Storage**: Azure Blob Storage
- **Queuing**: Azure Storage Queues
- **AI Services**:
  - Azure Speech-to-Text
  - Azure OpenAI (GPT-4)
- **Key Libraries**:
  - `mssql`: SQL Server connection pooling
  - `@azure/storage-blob`: Blob operations
  - `@azure/storage-queue`: Queue operations
  - `microsoft-cognitiveservices-speech-sdk`: Speech recognition
  - `@azure/openai`: OpenAI API access
  - `joi`: Input validation
  - `uuid`: Unique ID generation

## 🔧 Setup Instructions

### Prerequisites

1. **Node.js 20.x**

   ```bash
   node --version  # Should be v20.x
   ```

2. **Azure CLI**

   ```bash
   az --version
   az login
   ```

3. **Azure Functions Core Tools**

   ```bash
   npm install -g azure-functions-core-tools@4
   ```

4. **Azure SDK Tools**
   ```bash
   npm install -g @azure/cli
   ```

### Local Development Setup

1. **Install Dependencies**

   ```bash
   cd azure-functions
   npm install
   ```

2. **Configure Environment Variables**

   Update `local.settings.json` with your Azure resources:

   ```json
   {
     "Values": {
       "AZURE_SQL_CONNECTION_STRING": "Server=tcp:your-server.database.windows.net,1433;Initial Catalog=your-db;User ID=your-user;Password=your-password;",
       "AZURE_STORAGE_CONNECTION_STRING": "DefaultEndpointsProtocol=https;AccountName=your-storage;AccountKey=your-key;...",
       "AZURE_STORAGE_QUEUE_NAME": "process-lectures",
       "BLOB_CONTAINER_NAME": "lectures",
       "AZURE_SPEECH_KEY": "your-speech-key",
       "AZURE_SPEECH_REGION": "eastus",
       "AZURE_OPENAI_API_KEY": "your-openai-key",
       "AZURE_OPENAI_ENDPOINT": "https://your-resource.openai.azure.com/",
       "AZURE_OPENAI_DEPLOYMENT_NAME": "gpt-4"
     }
   }
   ```

3. **Create Database Schema**

   Connect to your Azure SQL Database and run:

   ```sql
   -- Execute all statements in: azure-functions/src/database/schema.sql
   ```

4. **Build Project**

   ```bash
   npm run build
   ```

5. **Start Local Runtime**

   ```bash
   npm start
   ```

   The functions will be available at:
   - `http://localhost:7071/api/uploadLecture`
   - `http://localhost:7071/api/getLectures`
   - `http://localhost:7071/api/deleteLecture`

## 📊 API Reference

### Upload Lecture

```http
POST /api/uploadLecture
Content-Type: application/json

{
  "title": "Calculus 101",
  "course": "Mathematics",
  "userId": "user123",
  "file": "base64_encoded_audio_or_binary"
}

Response (201):
{
  "success": true,
  "data": {
    "lectureId": "uuid-v4",
    "blobUrl": "https://storage.blob.core.windows.net/lectures/..."
  }
}
```

### Get Lectures

```http
GET /api/getLectures?userId=user123&limit=20&offset=0

Response (200):
{
  "success": true,
  "data": [
    {
      "id": "uuid-v4",
      "title": "Calculus 101",
      "course": "Mathematics",
      "userId": "user123",
      "blobUrl": "https://...",
      "transcript": "...",
      "summary": "...",
      "keyConcepts": ["concept1", "concept2"],
      "flashcards": [
        {"question": "Q?", "answer": "A."}
      ],
      "createdAt": "2026-04-12T10:30:00Z"
    }
  ]
}
```

### Delete Lecture

```http
DELETE /api/deleteLecture
Content-Type: application/json

{
  "lectureId": "uuid-v4",
  "userId": "user123"
}

Response (200):
{
  "success": true,
  "data": {
    "message": "Lecture deleted successfully",
    "lectureId": "uuid-v4"
  }
}
```

## 📈 Processing Flow

### Upload Phase (Synchronous)

1. Validate input (title, course, userId, file)
2. Upload audio file to Blob Storage
3. Store metadata in SQL Database
4. Queue message for processing
5. Return immediately with lectureId and blobUrl

### Processing Phase (Asynchronous via Queue)

1. Receive queue message
2. Download audio from Blob Storage
3. Transcribe using Azure Speech-to-Text
4. Generate study materials using Azure OpenAI:
   - Summary (2-3 paragraphs)
   - Key Concepts (5-10 items)
   - Flashcards (8-12 cards)
5. Update database with all generated content

## 🔐 Error Handling

All API endpoints return consistent error responses:

```json
{
  "success": false,
  "error": "Error message",
  "details": {}
}
```

Error codes:

- `400`: Validation error
- `401`: Unauthorized
- `404`: Not found
- `409`: Conflict
- `500`: Server error
- `503`: Service unavailable

## 📝 Database Schema

### Lectures Table

```sql
CREATE TABLE Lectures (
    id NVARCHAR(36) PRIMARY KEY,
    title NVARCHAR(255) NOT NULL,
    course NVARCHAR(255) NOT NULL,
    userId NVARCHAR(255) NOT NULL,
    blobUrl NVARCHAR(MAX) NOT NULL,
    transcript NVARCHAR(MAX),
    summary NVARCHAR(MAX),
    keyConcepts NVARCHAR(MAX),          -- JSON array
    flashcards NVARCHAR(MAX),           -- JSON array
    createdAt DATETIME2 DEFAULT GETDATE(),
    updatedAt DATETIME2 DEFAULT GETDATE()
);

-- Indexes
CREATE INDEX IX_Lectures_UserId ON Lectures(userId);
CREATE INDEX IX_Lectures_Course ON Lectures(course);
CREATE INDEX IX_Lectures_CreatedAt ON Lectures(createdAt);
```

## 🚀 Deployment to Azure

### 1. Create Azure Resources

```bash
# Resource Group
az group create -n uhambo-rg -l eastus

# Storage Account
az storage account create -g uhambo-rg -n uhambo-storage --sku Standard_LRS

# SQL Server & Database
az sql server create -g uhambo-rg --name uhambo-sql --admin-user sqladmin --admin-password YourPassword123!

az sql db create -g uhambo-rg -s uhambo-sql -n uhambo-db --edition Standard

# Azure Functions
az functionapp create -g uhambo-rg -c eastus -n uhambo-functions -s uhambo-storage --runtime node --runtime-version 20 --functions-version 4

# Cognitive Services (Speech)
az cognitiveservices account create -g uhambo-rg -n uhambo-speech -l eastus --kind SpeechServices --sku S0

# Azure OpenAI
az cognitiveservices account create -g uhambo-rg -n uhambo-openai -l eastus --kind OpenAI --sku S0
```

### 2. Configure Function App

```bash
# Update connection strings
az functionapp config appsettings set -g uhambo-rg -n uhambo-functions \
  --settings \
  AZURE_SQL_CONNECTION_STRING="..." \
  AZURE_STORAGE_CONNECTION_STRING="..." \
  AZURE_SPEECH_KEY="..." \
  AZURE_OPENAI_API_KEY="..."
```

### 3. Deploy Code

```bash
# Login to Azure
az login

# Deploy using Azure Functions Core Tools
func azure functionapp publish uhambo-functions --build remote
```

## 🧪 Testing

### Test Upload

```bash
curl -X POST http://localhost:7071/api/uploadLecture \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Test Lecture",
    "course": "Test Course",
    "userId": "test-user",
    "file": "base64_audio_content"
  }'
```

### Test Get Lectures

```bash
curl -X GET "http://localhost:7071/api/getLectures?userId=test-user&limit=10"
```

### Test Delete

```bash
curl -X DELETE http://localhost:7071/api/deleteLecture \
  -H "Content-Type: application/json" \
  -d '{
    "lectureId": "lecture-uuid",
    "userId": "test-user"
  }'
```

## 📝 Logging & Monitoring

All functions include comprehensive logging:

```typescript
Logger.info(context, "Message", { data });
Logger.warn(context, "Message", { data });
Logger.error(context, "Message", error);
```

Enable Application Insights for production monitoring:

```bash
az functionapp config appsettings set -g uhambo-rg -n uhambo-functions \
  --settings APPINSIGHTS_INSTRUMENTATIONKEY="your-key"
```

## 🔄 Queue Configuration

The system uses Azure Storage Queues for async processing:

- **Queue Name**: `process-lectures`
- **Visibility Timeout**: 5 minutes
- **Message Format**:
  ```json
  {
    "lectureId": "uuid",
    "blobUrl": "https://...",
    "userId": "user-id",
    "title": "Lecture Title",
    "course": "Course Name"
  }
  ```

## ⚙️ Environment Variables Reference

| Variable                          | Description                 | Example                         |
| --------------------------------- | --------------------------- | ------------------------------- |
| `AZURE_SQL_CONNECTION_STRING`     | SQL Database connection     | `Server=tcp:...;`               |
| `AZURE_STORAGE_CONNECTION_STRING` | Blob Storage connection     | `DefaultEndpoints...`           |
| `AZURE_STORAGE_QUEUE_NAME`        | Queue name for processing   | `process-lectures`              |
| `BLOB_CONTAINER_NAME`             | Container for lecture files | `lectures`                      |
| `AZURE_SPEECH_KEY`                | Speech service API key      | `abc123...`                     |
| `AZURE_SPEECH_REGION`             | Speech service region       | `eastus`                        |
| `AZURE_OPENAI_API_KEY`            | OpenAI API key              | `sk-...`                        |
| `AZURE_OPENAI_ENDPOINT`           | OpenAI endpoint URL         | `https://....openai.azure.com/` |
| `AZURE_OPENAI_DEPLOYMENT_NAME`    | OpenAI model deployment     | `gpt-4`                         |

## 📚 Shared Modules Documentation

### `types.ts`

Centralized TypeScript interfaces for type safety across all functions.

### `env.ts`

Environment configuration management with validation. Throws errors for missing critical variables.

### `errors.ts`

Custom error classes and logging utility. Provides consistent error handling across the application.

### `db.ts`

SQL connection pool with query execution methods. Implements connection pooling for performance.

### `blob.ts`

Azure Blob Storage operations (upload, download, delete). Handles file management.

### `queue.ts`

Azure Storage Queue operations. Manages message queuing for async processing.

### `speech.ts`

Azure Speech-to-Text transcription service. Converts audio to text.

### `ai.ts`

Azure OpenAI integration for generating summaries, concepts, and flashcards.

## 🐛 Troubleshooting

### "Database connection failed"

- Check `AZURE_SQL_CONNECTION_STRING` in local.settings.json
- Ensure SQL firewall allows your IP
- Verify username and password

### "Blob storage error"

- Check `AZURE_STORAGE_CONNECTION_STRING`
- Ensure storage account exists and is accessible
- Verify `BLOB_CONTAINER_NAME` exists

### "Speech recognition failed"

- Check `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION`
- Ensure audio file is in WAV format and not corrupted
- Verify Speech service resource isn't out of quota

### "AI generation timeout"

- OpenAI calls can be slow; adjust timeout settings
- Check OpenAI deployment is active
- Monitor OpenAI usage and quota

## 📖 Additional Resources

- [Azure Functions Documentation](https://learn.microsoft.com/azure/azure-functions/)
- [Azure SQL Database](https://learn.microsoft.com/azure/azure-sql/)
- [Azure Blob Storage](https://learn.microsoft.com/azure/storage/blobs/)
- [Speech Services](https://learn.microsoft.com/azure/ai-services/speech-service/)
- [Azure OpenAI](https://learn.microsoft.com/azure/ai-services/openai/)

## 📄 License

Proprietary - Uhambo Platform

## 🤝 Support

For issues and support, contact the Uhambo development team.
