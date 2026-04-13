# Uhambo Azure Functions Backend

## Overview

Complete serverless backend for the Uhambo study platform, built with Azure Functions, Azure SQL Database, Azure Storage, and AI services.

## 🎓 Features

### Core Features

- ✅ User authentication (signup/login)
- ✅ Lesson management and progress tracking
- ✅ Gamification (points, badges, leaderboards)
- ✅ AI-powered study tips (Azure OpenAI)
- ✅ RESTful API endpoints
- ✅ JWT-based authentication
- ✅ Input validation and error handling

### **NEW: Lecture Recording & AI Analysis**

- ✅ **Upload lecture audio** to Blob Storage
- ✅ **Automatic transcription** using Azure Speech-to-Text
- ✅ **AI-generated summaries** using Azure OpenAI
- ✅ **Extract key concepts** automatically
- ✅ **Generate flashcards** for study
- ✅ **Asynchronous processing** via message queues
- ✅ **Track processing status** in real-time

## Architecture

```
┌──────────────────────────────────────────────────────────┐
│                    Frontend (Next.js)                    │
└──────────────────────────────────────────────────────────┘
         │                                      │
         ├──────────────────────────────────────┤
         │                                      │
    ┌────▼─────────────────┐    ┌──────────────▼────────┐
    │  Lesson Management   │    │  Lecture System       │
    │  - getLessons        │    │  - uploadLecture      │
    │  - submitProgress    │    │  - getLectures        │
    │  - leaderboard       │    │  - deleteLecture      │
    └────┬─────────────────┘    └──────────────┬────────┘
         │                                      │
         └──────────────────────┬───────────────┘
                                │
                    ┌───────────▼───────────┐
                    │   Azure Functions     │
                    │   (Serverless)        │
                    └───────────┬───────────┘
                                │
         ┌──────────────────────┼──────────────────────┐
         │                      │                      │
    ┌────▼──────┐         ┌─────▼────┐         ┌──────▼─────┐
    │ SQL DB    │         │ Blob      │         │ Queue      │
    │ (Lectures)│         │ Storage   │         │ (Lectures) │
    └───────────┘         │ (Audio)   │         │ Processing │
                          └───────────┘         └──────┬─────┘
                                                       │
                    ┌──────────────────────────────────┤
                    │                                  │
            ┌───────▼──────┐               ┌──────────▼────────┐
            │ Speech-to-   │               │ Azure OpenAI      │
            │ Text API     │               │ (AI Analysis)     │
            │ (Transcribe) │               │ (Summaries, etc)  │
            └──────────────┘               └───────────────────┘
```

## Database Schema

See `src/database/schema.sql` for complete database structure.

### Key Tables

- **Users** - User profiles and authentication
- **Lessons** - Educational content
- **UserProgress** - Progress tracking
- **UserPoints** - Gamification points
- **Badges** - Achievement badges
- **UserBadges** - User earned badges
- **StudyStreaks** - Learning streaks
- **Lectures** - **(NEW)** Recorded lectures with transcripts and AI-generated materials

## 📚 API Endpoints

### Authentication

- `POST /signup` - User registration
- `POST /login` - User login

### Lessons & Progress

- `GET /getLessons` - Fetch lessons with pagination
- `POST /submitProgress` - Update lesson progress

### Gamification

- `GET /leaderboard` - Get leaderboard rankings

### AI Features

- `GET /getStudyTip` - Get AI-generated study tip

### **NEW: Lecture Management**

- `POST /uploadLecture` - Upload and queue lecture for processing
- `GET /getLectures` - Retrieve user's lectures with transcripts and study materials
- `DELETE /deleteLecture` - Delete lecture and associated files

## Environment Variables

### **Lecture System (NEW)**

```bash
# Azure Blob Storage (for audio files)
BLOB_STORAGE_CONNECTION_STRING=DefaultEndpointsProtocol=...

# Azure SQL Database
AZURE_SQL_CONNECTION_STRING=Server=tcp:...

# Speech-to-Text (Cognitive Services)
AZURE_SPEECH_KEY=your_speech_api_key
AZURE_SPEECH_REGION=eastus
SPEECH_LANGUAGE=en-US

# AI Generation (OpenAI or Azure OpenAI)
USE_AZURE_OPENAI=true
AZURE_OPENAI_ENDPOINT=https://your-resource.openai.azure.com/
AZURE_OPENAI_KEY=your_key
AZURE_OPENAI_DEPLOYMENT_NAME=gpt-4
# OR
OPENAI_API_KEY=sk-your_openai_api_key
```

### Existing Environment Variables

```bash
# Required
AZURE_SQL_CONNECTION_STRING=your_sql_connection_string
JWT_SECRET=your_super_secret_jwt_key
AZURE_CLIENT_ID=your_b2c_client_id
AZURE_CLIENT_SECRET=your_b2c_client_secret
AZURE_TENANT_ID=your_b2c_tenant_id

# Optional (AI Features)
AZURE_OPENAI_ENDPOINT=https://your-resource.openai.azure.com/
AZURE_OPENAI_DEPLOYMENT_NAME=gpt-4
OPENAI_API_KEY=your_openai_api_key

# Storage
BLOB_STORAGE_CONNECTION_STRING=your_blob_storage_connection
COSMOSDB_CONNECTION_STRING=your_cosmosdb_connection
```

## 📖 Documentation

### For Lecture System

- **[LECTURE_BACKEND_README.md](./LECTURE_BACKEND_README.md)** - Complete API documentation
- **[LECTURE_SETUP_GUIDE.md](./LECTURE_SETUP_GUIDE.md)** - Step-by-step Azure setup and deployment

### For General Backend

- **[src/database/schema.sql](./src/database/schema.sql)** - Database schema

## Local Development

### 1. Install dependencies:

```bash
cd azure-functions
npm install
```

### 2. Configure local settings:

```bash
cp local.settings.json.example local.settings.json
# Edit local.settings.json with your values
```

### 3. Run locally:

```bash
npm start
```

API will be available at `http://localhost:7071/api/`

### 4. Test Lecture Endpoints

```bash
# Run integration tests
npx ts-node test-lectures.ts

# Or test manually
curl -X POST http://localhost:7071/api/uploadLecture \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Test Lecture",
    "course": "TEST101",
    "userId": "user123",
    "file": "base64_audio_data"
  }'
```

## Deployment to Azure

### Quick Start

```bash
# 1. Build
npm run build

# 2. Deploy
func azure functionapp publish <your-function-app-name>

# 3. Set environment variables
az functionapp config appsettings set \
  --name <your-function-app-name> \
  --resource-group <your-resource-group> \
  --settings AZURE_SQL_CONNECTION_STRING="..." \
  BLOB_STORAGE_CONNECTION_STRING="..." \
  AZURE_SPEECH_KEY="..." \
  OPENAI_API_KEY="..."
```

### Full Setup

See **[LECTURE_SETUP_GUIDE.md](./LECTURE_SETUP_GUIDE.md)** for complete Azure resource creation and deployment steps.

## Project Structure

```
src/
├── functions/
│   ├── uploadLecture/
│   │   ├── function.json
│   │   └── index.ts
│   ├── getLectures/
│   │   ├── function.json
│   │   └── index.ts
│   ├── deleteLecture/
│   │   ├── function.json
│   │   └── index.ts
│   ├── processLectureQueue/
│   │   ├── function.json
│   │   └── index.ts
│   ├── login/
│   ├── signup/
│   ├── getLessons/
│   ├── submitProgress/
│   ├── leaderboard/
│   ├── getStudyTip/
│   └── ...other endpoints
├── shared/
│   ├── db.ts          ← Database connection & queries
│   ├── blob.ts        ← Blob Storage operations
│   ├── queue.ts       ← Message queue operations
│   ├── speech.ts      ← Speech-to-Text transcription
│   ├── ai.ts          ← AI analysis (summaries, concepts, flashcards)
│   └── ...more utilities
└── database/
    └── schema.sql     ← Database schema
```

## API Response Format

All API responses follow this format:

**Success:**

```json
{
  "success": true,
  "data": {...}
}
```

**Error:**

```json
{
  "error": "Error message",
  "details": "Additional context"
}
```

## Error Handling

All functions include:

- ✅ Input validation (Joi)
- ✅ Error logging
- ✅ Graceful degradation
- ✅ Proper HTTP status codes
- ✅ User-friendly error messages

## Key Features Explanation

### Lecture Upload Flow

1. **Frontend** uploads audio file (base64 encoded)
2. **uploadLecture** function validates and stores in Blob Storage
3. **Database** records lecture metadata (status: 'pending')
4. **Message queue** receives processing job
5. **processLectureQueue** asynchronously:
   - Downloads audio file
   - Transcribes using Speech-to-Text
   - Generates AI summary and study materials
   - Updates database with results
6. **Frontend** polls getLectures to check status

### Async Processing Advantage

- User can immediately return to the app
- Processing happens in the background
- No timeout issues with large files
- Scalable: multiple queue processors can run in parallel

## Monitoring

### View Logs

```bash
func azure functionapp logstream <your-function-app-name>
```

### Check Application Insights

- Azure Portal → Function App → Monitoring
- Real-time metrics and error tracking

### Database Queries

```sql
-- Check pending lectures
SELECT * FROM Lectures WHERE processingStatus = 'pending'

-- Check failed lectures
SELECT * FROM Lectures WHERE processingStatus = 'failed'

-- User's lectures
SELECT * FROM Lectures WHERE userId = 'user123' ORDER BY createdAt DESC
```

## Performance Metrics

| Operation        | Time    | Notes                         |
| ---------------- | ------- | ----------------------------- |
| Audio Upload     | 1-5s    | Depends on file size          |
| Transcription    | 30-120s | Depends on audio length       |
| AI Generation    | 10-30s  | Depends on transcript length  |
| Total Processing | 40-150s | All async, doesn't block user |

## Security Best Practices

1. ✅ Never commit secrets - use Azure Key Vault
2. ✅ All inputs validated with Joi
3. ✅ SQL injection prevention (parameterized queries)
4. ✅ CORS configured for frontend domain
5. ✅ Rate limiting recommended for production
6. ✅ JWT validation on protected endpoints
7. ✅ Blob storage access restricted to authorized users

## Troubleshooting

### Lecture stuck in "processing"

- Check Application Insights for errors
- Verify Speech-to-Text credentials
- Check OpenAI API key and rate limits
- See [LECTURE_BACKEND_README.md](./LECTURE_BACKEND_README.md#troubleshooting)

### Database connection errors

- Verify SQL Server firewall rules
- Check connection string format
- Ensure database exists and user has permissions

### Upload fails

- Verify file is valid audio (WAV/MP3)
- Check file size limits
- Examine error response

For more troubleshooting, see **[LECTURE_BACKEND_README.md](./LECTURE_BACKEND_README.md#troubleshooting)**

## Next Steps

1. **[Setup Azure Resources](./LECTURE_SETUP_GUIDE.md)** - Create storage, database, services
2. **[Deploy Backend](./LECTURE_SETUP_GUIDE.md#step-4-deploy-to-azure)** - Push to Azure
3. **[Integrate with Frontend](./LECTURE_BACKEND_README.md#frontend-integration-example)** - Connect React/Next.js app
4. **[Run Tests](./test-lectures.ts)** - Verify everything works
5. **[Monitor Production](#monitoring)** - Track errors and performance

## Support & Resources

- **[LECTURE_BACKEND_README.md](./LECTURE_BACKEND_README.md)** - Detailed API reference
- **[LECTURE_SETUP_GUIDE.md](./LECTURE_SETUP_GUIDE.md)** - Azure deployment guide
- **[test-lectures.ts](./test-lectures.ts)** - Integration tests
- [Azure Functions Documentation](https://docs.microsoft.com/azure/azure-functions/)
- [Azure Speech Services](https://docs.microsoft.com/azure/cognitive-services/speech-service/)
- [Azure OpenAI](https://docs.microsoft.com/azure/cognitive-services/openai/)

### Using Azure Functions Core Tools

```bash
# Login to Azure
func azure login

# Deploy to Azure
func azure functionapp publish <APP_NAME>
```

### Using GitHub Actions

1. Configure secrets in repository settings
2. Push to main branch
3. GitHub Actions will deploy automatically

## Security Features

- ✅ Password hashing with bcrypt
- ✅ JWT token authentication
- ✅ Input validation with Joi
- ✅ SQL injection protection
- ✅ CORS configuration
- ✅ Error handling and logging

## Monitoring

- Application Insights integration
- Structured logging
- Error tracking
- Performance monitoring

## Cost Optimization

- Serverless architecture (pay-per-use)
- Efficient database queries
- Connection pooling
- Minimal cold start times

## Support

For issues or questions:

1. Check Azure logs in Application Insights
2. Review function logs
3. Verify database connection
4. Test API endpoints locally
