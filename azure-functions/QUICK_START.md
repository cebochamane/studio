# Quick Start Guide - Uhambo Lecture Backend

Get up and running in 5 minutes.

## Option 1: Local Development (5 minutes)

### Prerequisites

- Node.js 16+
- Azure Functions Core Tools (optional, for testing)

### Steps

1. **Navigate to project**

   ```bash
   cd azure-functions
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Update local.settings.json**

   ```bash
   # Copy template
   cp local.settings.json local.settings.json.backup
   ```

   Edit `local.settings.json` and add:

   ```json
   {
     "Values": {
       "AZURE_SQL_CONNECTION_STRING": "your_connection_string",
       "BLOB_STORAGE_CONNECTION_STRING": "your_blob_connection",
       "AZURE_SPEECH_KEY": "your_speech_key",
       "AZURE_SPEECH_REGION": "eastus",
       "OPENAI_API_KEY": "your_openai_key"
     }
   }
   ```

4. **Start functions**

   ```bash
   npm start
   ```

5. **Test endpoints**
   ```bash
   # In another terminal
   curl http://localhost:7071/api/getLectures?userId=testuser
   ```

✅ You're running locally!

---

## Option 2: Deploy to Azure (30 minutes)

See [LECTURE_SETUP_GUIDE.md](./LECTURE_SETUP_GUIDE.md) for complete setup.

Quick version:

```bash
# 1. Create resource group
az group create --name uhambo-rg --location eastus

# 2. Create storage account
az storage account create --name uhambostore --resource-group uhambo-rg --sku Standard_LRS

# 3. Create SQL database
az sql server create --name uhambo-sql --resource-group uhambo-rg --admin-user sqladmin --admin-password P@ssword123

# 4. Create function app
az functionapp create --name uhambo-functions --resource-group uhambo-rg --runtime node

# 5. Deploy
npm run build
func azure functionapp publish uhambo-functions

# 6. Set environment variables
az functionapp config appsettings set --name uhambo-functions --resource-group uhambo-rg --settings AZURE_SQL_CONNECTION_STRING="..."
```

---

## API Examples

### Upload Lecture

```bash
curl -X POST http://localhost:7071/api/uploadLecture \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Linear Algebra 101",
    "course": "MATH101",
    "userId": "student123",
    "file": "base64_audio_content_here"
  }'
```

Response:

```json
{
  "success": true,
  "lectureId": 1,
  "blobUrl": "https://...",
  "message": "Queued for processing"
}
```

### Get Lectures

```bash
curl "http://localhost:7071/api/getLectures?userId=student123"
```

Response:

```json
{
  "success": true,
  "count": 1,
  "lectures": [
    {
      "id": 1,
      "title": "Linear Algebra 101",
      "course": "MATH101",
      "processingStatus": "completed",
      "transcript": "Today we discuss matrices...",
      "summary": "This lecture covers...",
      "keyConcepts": ["matrix", "vector", "eigenvalue"],
      "flashcards": [...]
    }
  ]
}
```

### Delete Lecture

```bash
curl -X DELETE http://localhost:7071/api/deleteLecture \
  -H "Content-Type: application/json" \
  -d '{"lectureId": 1}'
```

---

## File Structure

```
src/
├── functions/           # API endpoints
│   ├── uploadLecture/
│   ├── getLectures/
│   ├── deleteLecture/
│   └── processLectureQueue/
├── shared/             # Reusable modules
│   ├── db.ts           # Database
│   ├── blob.ts         # File storage
│   ├── queue.ts        # Message queue
│   ├── speech.ts       # Transcription
│   └── ai.ts           # AI analysis
└── database/
    └── schema.sql      # Database tables
```

---

## Key Files to Know

| File                        | Purpose           |
| --------------------------- | ----------------- |
| `README.md`                 | Project overview  |
| `LECTURE_BACKEND_README.md` | Complete API docs |
| `LECTURE_SETUP_GUIDE.md`    | Azure setup       |
| `DEVELOPMENT.md`            | Developer guide   |
| `test-lectures.ts`          | Integration tests |

---

## Troubleshooting

### "Can't connect to database"

- Check `AZURE_SQL_CONNECTION_STRING` is set
- Verify SQL Server firewall allows your IP
- Test connection string format

### "Blob upload fails"

- Check `BLOB_STORAGE_CONNECTION_STRING` is set
- Verify storage account exists
- Check file is valid base64

### "Transcription not working"

- Check `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION`
- Verify speech service is provisioned
- Check audio file format (WAV/MP3)

### "Still need help?"

See [LECTURE_BACKEND_README.md#troubleshooting](./LECTURE_BACKEND_README.md#troubleshooting)

---

## Next Steps

1. ✅ Functions running locally
2. **Set up Azure resources** - [LECTURE_SETUP_GUIDE.md](./LECTURE_SETUP_GUIDE.md)
3. **Integrate with frontend** - [LECTURE_BACKEND_README.md#frontend-integration](./LECTURE_BACKEND_README.md#frontend-integration-example)
4. **Deploy to production** - [LECTURE_SETUP_GUIDE.md#step-4-deploy-to-azure](./LECTURE_SETUP_GUIDE.md#step-4-deploy-to-azure)
5. **Monitor and scale** - Azure Portal

---

## Common Commands

```bash
# Install dependencies
npm install

# Start locally
npm start

# Build TypeScript
npm run build

# Deploy to Azure
func azure functionapp publish <app-name>

# View logs
func azure functionapp logstream <app-name>

# Run tests
npx ts-node test-lectures.ts
```

---

## Configuration Quick Reference

**local.settings.json template:**

```json
{
  "IsEncrypted": false,
  "Values": {
    "AzureWebJobsStorage": "DefaultEndpointsProtocol=https;AccountName=uhambostore;AccountKey=YOUR_KEY;EndpointSuffix=core.windows.net",
    "FUNCTIONS_WORKER_RUNTIME": "node",
    "AZURE_SQL_CONNECTION_STRING": "Server=tcp:uhambo-sql-server.database.windows.net,1433;Initial Catalog=uhambo;User ID=sqladmin;Password=YOUR_PASSWORD;Encrypt=True;",
    "BLOB_STORAGE_CONNECTION_STRING": "DefaultEndpointsProtocol=https;AccountName=uhambostore;AccountKey=YOUR_KEY;EndpointSuffix=core.windows.net",
    "AZURE_SPEECH_KEY": "YOUR_SPEECH_KEY",
    "AZURE_SPEECH_REGION": "eastus",
    "SPEECH_LANGUAGE": "en-US",
    "OPENAI_API_KEY": "sk-YOUR_KEY",
    "USE_AZURE_OPENAI": "false"
  }
}
```

---

## In 60 Seconds

```bash
# 1. Setup
cd azure-functions && npm install

# 2. Configure
# Edit local.settings.json with your credentials

# 3. Run
npm start

# 4. Test (in new terminal)
curl "http://localhost:7071/api/getLectures?userId=test"

# Done! 🎉
```

For full setup and troubleshooting, see the complete documentation files.
