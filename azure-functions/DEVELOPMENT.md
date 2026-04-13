# Uhambo Backend - Development Guide

This guide helps developers understand and extend the Uhambo backend.

## Architecture Overview

```
┌─────────────────────────────────────┐
│     Azure Functions (Entry Point)   │
│  - HTTP Triggers (REST APIs)        │
│  - Queue Triggers (Background Jobs) │
└──────────────┬──────────────────────┘
               │
       ┌───────┴────────┐
       │                │
   ┌───▼────────┐    ┌──▼──────────┐
   │   Shared   │    │  Database   │
   │  Modules   │    │   Schema    │
   └────────────┘    └─────────────┘
       │
    ┌──┴──────────────────────┐
    │                         │
┌───▼────┐  ┌────────┐  ┌────▼────┐
│   DB   │  │ Blob   │  │ Queue   │
│        │  │Storage │  │  &AI    │
└────────┘  └────────┘  └─────────┘
```

## Code Organization

### 1. Azure Functions (`src/functions/`)

Each function is a separate folder with:

- `function.json` - Function configuration and bindings
- `index.ts` - Function implementation

**Example Structure:**

```
uploadLecture/
├── function.json      // Defines triggers and bindings
└── index.ts           // Business logic
```

**Function Patterns:**

HTTP Trigger (REST API):

```typescript
import { AzureFunction, Context, HttpRequest } from "@azure/functions";

const httpTrigger: AzureFunction = async (
  context: Context,
  req: HttpRequest,
) => {
  // 1. Validate input
  // 2. Call business logic
  // 3. Return response
  context.res = { status: 200, body: { success: true } };
};

export default httpTrigger;
```

Queue Trigger (Background Job):

```typescript
import { AzureFunction, Context } from "@azure/functions";

const queueTrigger: AzureFunction = async (
  context: Context,
  myQueueItem: any,
) => {
  // 1. Parse queue message
  // 2. Process work
  // 3. Update database
};

export default queueTrigger;
```

### 2. Shared Modules (`src/shared/`)

Reusable utilities used by multiple functions:

#### `db.ts` - Database Access Layer

```typescript
// Pattern: Connection pool + parameterized queries
export async function query<T>(
  sqlQuery: string,
  parameters?: Record<string, any>,
): Promise<QueryResult<T>>;

// Common methods:
-insertLecture() -
  getLecturesByUserId() -
  updateLectureWithResults() -
  deleteLecture();
```

**Key Practices:**

- Connection pooling for performance
- Parameterized queries (prevent SQL injection)
- Type safety with generics
- Error logging

#### `blob.ts` - Azure Blob Storage

```typescript
// Pattern: File operations abstraction
export async function uploadAudioFile(
  fileBuffer: Buffer,
  fileName: string,
  metadata?: Record<string, string>,
): Promise<{ blobUrl: string; blobName: string }>;

// Common methods:
-downloadBlobAsBuffer() -
  deleteBlob() -
  getBlobNameFromUrl() -
  cleanupTempFile();
```

#### `queue.ts` - Azure Queue Storage

```typescript
// Pattern: Message serialization + delivery
export async function sendLectureProcessingMessage(
  message: LectureQueueMessage,
): Promise<void>;

// Common methods:
-receiveMessages() -
  deleteMessage() -
  parseMessage() -
  updateMessageVisibility();
```

#### `speech.ts` - Speech-to-Text Transcription

```typescript
// Pattern: Cognitive Services SDK wrapper
export async function transcribeAudio(
  audioFilePath: string
): Promise<TranscriptionResult>

// Features:
- Language support
- Error handling with fallbacks
- Configurable transcription settings
```

#### `ai.ts` - AI Analysis

```typescript
// Pattern: OpenAI API abstraction
export async function generateStudyMaterials(
  transcript: string,
  title?: string
): Promise<SummaryResult>

// Support for:
- Azure OpenAI
- Standard OpenAI API
- JSON response parsing
```

### 3. Database Schema (`src/database/`)

- `schema.sql` - Complete database structure
- All CREATE TABLE statements

## Development Workflow

### Adding a New Lecture Endpoint

**Step 1:** Create function folder

```bash
mkdir -p src/functions/myNewFunction
```

**Step 2:** Create `function.json`

```json
{
  "bindings": [
    {
      "authLevel": "anonymous",
      "type": "httpTrigger",
      "direction": "in",
      "name": "req",
      "methods": ["get"],
      "route": "myNewFunction"
    },
    {
      "type": "http",
      "direction": "out",
      "name": "$return"
    }
  ]
}
```

**Step 3:** Create `index.ts`

```typescript
import { AzureFunction, Context, HttpRequest } from "@azure/functions";
import db from "../../shared/db";

const httpTrigger: AzureFunction = async (
  context: Context,
  req: HttpRequest,
) => {
  try {
    // Validate input
    const lectureId = req.query.lectureId;
    if (!lectureId) {
      context.res = { status: 400, body: { error: "Missing lectureId" } };
      return;
    }

    // Call database
    const lecture = await db.getLectureById(parseInt(lectureId));

    // Return response
    context.res = {
      status: 200,
      body: { success: true, lecture },
    };
  } catch (err: any) {
    context.res = {
      status: 500,
      body: { error: err.message },
    };
  }
};

export default httpTrigger;
```

**Step 4:** Test

```bash
npm start
curl http://localhost:7071/api/myNewFunction?lectureId=1
```

### Extending Database Functionality

To add a new database operation:

**Step 1:** Add function to `src/shared/db.ts`

```typescript
export async function getCompletedLectures(userId: string): Promise<any[]> {
  const result = await query(
    `
    SELECT * FROM Lectures
    WHERE userId = @userId 
    AND processingStatus = 'completed'
    ORDER BY createdAt DESC
    `,
    { userId },
  );

  return result.recordset;
}
```

**Step 2:** Use in function

```typescript
import db from "../../shared/db";

const lectures = await db.getCompletedLectures(userId);
```

### Error Handling Best Practices

```typescript
// Good error handling pattern
try {
  // 1. Validate
  if (!input) {
    context.res = { status: 400, body: { error: "Missing input" } };
    return;
  }

  // 2. Execute
  const result = await someOperation();

  // 3. Respond
  context.res = { status: 200, body: { success: true, result } };
} catch (err: any) {
  // 4. Log error
  console.error("[functionName] Error:", err);

  // 5. Return error response
  context.res = {
    status: 500,
    body: {
      error: "Operation failed",
      details: err.message,
    },
  };
}
```

## Type Safety

The codebase uses TypeScript for type safety:

```typescript
// Define interface for request
interface UploadRequest {
  title: string;
  course: string;
  userId: string;
  file: string;
}

// Use in function
function validateRequest(body: any): {
  value?: UploadRequest;
  error?: any;
} {
  const schema = Joi.object({
    title: Joi.string().required(),
    course: Joi.string().required(),
    userId: Joi.string().required(),
    file: Joi.string().required(),
  });

  return schema.validate(body);
}

// Usage
const { value: request, error } = validateRequest(req.body);
if (error) {
  // Handle validation error
}
```

## Logging Strategy

All functions log their actions for debugging:

```typescript
// Pattern: [FunctionName] operation
console.log("[uploadLecture] Validating request");
console.log("[uploadLecture] Uploading to blob");
console.log("[uploadLecture] Error occurred:", err);

// Output:
// [uploadLecture] Validating request
// [uploadLecture] Uploading to blob storage: 2.5MB
// [uploadLecture] Successfully created lecture: id=42
```

## Testing

### Local Testing

```bash
# Terminal 1: Start functions
npm start

# Terminal 2: Run tests
npx ts-node test-lectures.ts
```

### Integration Testing

```typescript
// test-lectures.ts includes:
- Upload lecture
- Get lectures
- Verify transcription
- Delete lecture
- Error handling
```

## Configuration Management

### Environment Variables

```env
# Use for secrets
AZURE_SQL_CONNECTION_STRING
BLOB_STORAGE_CONNECTION_STRING
AZURE_SPEECH_KEY
OPENAI_API_KEY
```

### Settings

```json
// local.settings.json
{
  "Values": {
    "AzureWebJobsStorage": "...",
    "AZURE_SQL_CONNECTION_STRING": "..."
  }
}
```

## Performance Optimization

### 1. Connection Pooling

```typescript
// db.ts uses a persistent connection pool
let connectionPool: sql.ConnectionPool | null = null;

// Reused across requests
const pool = await getPool();
```

### 2. Caching

Could be added for:

- Frequently accessed lectures
- Processing status checks

### 3. Async/Await

```typescript
// Good: Non-blocking
await Promise.all([uploadBlob(), insertDatabase(), sendQueue()]);

// Bad: Sequential (slow)
await uploadBlob();
await insertDatabase();
await sendQueue();
```

## Common Patterns

### Pattern: Validation

```typescript
import * as Joi from "joi";

const schema = Joi.object({
  email: Joi.string().email().required(),
  age: Joi.number().integer().min(0).max(150),
});

const { value, error } = schema.validate(data);
```

### Pattern: Async Queue Processing

```typescript
// Function receives queue message
const message = queue.parseMessage(myQueueItem);

// Process asynchronously without blocking
await processLecture(message);
```

### Pattern: Error Recovery

```typescript
// Try operation
try {
  await operation();
} catch (err) {
  // Log error
  console.error("Operation failed:", err);

  // Update status
  await db.updateLectureWithResults(id, {
    processingStatus: "failed",
    processingError: err.message,
  });

  // Continue (don't crash)
}
```

## Debugging

### VS Code Debug Configuration

Create `.vscode/launch.json`:

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Attach to Node Functions",
      "type": "node",
      "request": "attach",
      "port": 9229,
      "preLaunchTask": "npm: start"
    }
  ]
}
```

### View Logs

```bash
# Real-time logs
func azure functionapp logstream <app-name>

# Historical logs
az monitor app-insights query \
  --resource-group <rg> \
  --app <app-name> \
  --query "traces | [0:5]"
```

## Production Checklist

- [ ] All environment variables configured
- [ ] Database backups enabled
- [ ] Error logging monitored
- [ ] Rate limiting implemented
- [ ] CORS configured
- [ ] Secrets in Key Vault
- [ ] Load testing completed
- [ ] Disaster recovery plan
- [ ] Documentation updated
- [ ] Security audit passed

## Future Improvements

1. **Caching Layer** - Redis for fast lookups
2. **GraphQL API** - Alternative to REST
3. **Webhooks** - Client notifications
4. **Batch Processing** - Multiple lectures at once
5. **ML Models** - Custom transcription models
6. **Search** - Full-text search over transcripts
7. **Analytics** - Usage statistics
8. **A/B Testing** - Feature flags

## Resources

- [Azure Functions TypeScript Guide](https://docs.microsoft.com/en-us/azure/azure-functions/functions-reference-node)
- [SQL Server Connection Pooling](https://docs.microsoft.com/en-us/sql/connect/nodejs/step-3-proof-of-concept-connecting-to-sql-using-nodejs)
- [Azure Storage Blob SDK](https://github.com/Azure/azure-sdk-for-js/tree/main/sdk/storage/storage-blob)
- [Joi Validation](https://joi.dev/)
- [TypeScript Best Practices](https://www.typescriptlang.org/docs/handbook/declaration-files/do-s-and-don-ts.html)

## Getting Help

1. Check [LECTURE_BACKEND_README.md](./LECTURE_BACKEND_README.md)
2. Review existing function implementations
3. Check Azure logs in Portal
4. Run integration tests
5. Review TypeScript error messages
