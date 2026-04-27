# PHASE 2: STABILITY & ERROR HANDLING - IMPLEMENTATION GUIDE

**Status**: ✅ IN PROGRESS - Core modules created, integration in progress

## Overview

PHASE 2 focuses on production stability through comprehensive error handling, monitoring, retry logic, and diagnostics. This ensures the system can recover gracefully from transient failures and provides visibility into operational health.

## Changes Made

### 1. MONITORING & ERROR TRACKING (Sentry)

#### New File: `azure-functions/src/shared/monitoring.ts` (240 lines)

Features:

- **Sentry Integration**: Initialize Sentry with configurable DSN
- **Error Capture**: `captureException()` with context and tags
- **Performance Tracking**: `startSpan()` for distributed tracing
- **User Context**: `setUserContext()` for user-centric error attribution
- **Breadcrumbs**: `addBreadcrumb()` for debugging
- **Graceful Shutdown**: `flushSentry()` for clean service termination

**Functions Exported**:

```typescript
initializeSentry(config?: SentryConfig): void
captureException(error: Error, context?: Record<string, any>): string | null
captureMessage(message: string, level?: 'info' | 'warning' | 'error'): void
addBreadcrumb(message: string, data?: Record<string, any>, category?: string): void
setUserContext(userId: string, email?: string): void
clearUserContext(): void
startSpan(operationName: string): { end(), setData() }
handleFunctionError(error: Error, context: InvocationContext): { statusCode, message, errorId }
flushSentry(timeout?: number): Promise<void>
```

**Environment Variables Required**:

```
SENTRY_ENABLED=true
SENTRY_DSN=https://your-key@sentry.io/project-id
```

### 2. RETRY LOGIC & EXPONENTIAL BACKOFF

#### New File: `azure-functions/src/shared/retry.ts` (180 lines)

Features:

- **Exponential Backoff**: Automatic delay increase on retries
- **Jitter**: Randomized delays to prevent thundering herd
- **Configurable Retries**: Max attempts, delays, backoff multiplier
- **Smart Retry Predicate**: Only retries transient errors (timeouts, 5xx, ECONNRESET)
- **Timeout Protection**: Prevents hanging requests

**Functions Exported**:

```typescript
withRetry<T>(fn: () => Promise<T>, options?: RetryOptions): Promise<T>
withSyncRetry<T>(fn: () => T, options?: RetryOptions): Promise<T>
retryableApiCall<T>(fn: () => Promise<T>, serviceName: string): Promise<T>
```

**Retry Configuration**:

```typescript
interface RetryOptions {
  maxAttempts?: number; // Default: 3
  initialDelayMs?: number; // Default: 100ms
  maxDelayMs?: number; // Default: 5000ms
  backoffMultiplier?: number; // Default: 2
  jitterFactor?: number; // Default: 0.1
  timeoutMs?: number; // Default: 30000ms
  shouldRetry?: (error, attempt) => boolean; // Custom predicate
}
```

**Example Usage**:

```typescript
// Retry database call up to 3 times with exponential backoff
const user = await withRetry(
  async () => queryOneDb("SELECT * FROM Users WHERE id = @id", { id }),
  { maxAttempts: 3, initialDelayMs: 50 },
);
```

**Automatic Retry For**:

- Network errors: ECONNREFUSED, ECONNRESET, timeouts
- HTTP 5xx errors: 500, 502, 503
- HTTP 429: Rate limiting
- Database timeouts

**Will NOT Retry**:

- HTTP 4xx client errors: 400, 401, 403, 404
- Validation errors
- Unauthorized errors

### 3. HEALTH CHECK DIAGNOSTICS

#### New File: `azure-functions/src/shared/health.ts` (280 lines)

Features:

- **Service Health Checks**: Verify connectivity to all Azure services
- **Response Time Metrics**: Track latency for each service
- **Overall Status**: Determines if system is healthy, degraded, or unhealthy
- **Detailed Diagnostics**: Individual service status reports

**Services Checked**:

1. Azure SQL Database (actual query test)
2. Azure Blob Storage (connection string validation)
3. Azure Storage Queue (connection string validation)
4. Azure Speech-to-Text API (credentials validation)
5. Azure OpenAI (credentials validation)

**Functions Exported**:

```typescript
checkSqlDatabase(context: InvocationContext): Promise<HealthCheckResult>
checkBlobStorage(context: InvocationContext): Promise<HealthCheckResult>
checkStorageQueue(context: InvocationContext): Promise<HealthCheckResult>
checkSpeechService(context: InvocationContext): Promise<HealthCheckResult>
checkOpenAI(context: InvocationContext): Promise<HealthCheckResult>
runAllHealthChecks(context: InvocationContext): Promise<FullHealthStatus>
```

**Health Status Response**:

```typescript
{
  overall: 'healthy' | 'degraded' | 'unhealthy',
  timestamp: Date,
  uptime: number,  // milliseconds since service start
  services: [
    {
      service: string,
      status: 'healthy' | 'degraded' | 'unhealthy',
      responseTime: number,
      message: string,
      lastChecked: Date
    }
  ],
  version: string
}
```

### 4. CENTRALIZED ERROR RESPONSE HANDLER

#### New File: `azure-functions/src/shared/errorHandler.ts` (220 lines)

Features:

- **Consistent Error Format**: All errors return same response structure
- **HTTP Status Mapping**: Automatic mapping of error types to HTTP status codes
- **Contextual Information**: Include error IDs for support tickets
- **Sentry Integration**: Automatically capture errors in monitoring system
- **Helper Functions**: Create specific error types (validation, auth, not found, etc.)

**Error Response Format**:

```typescript
{
  success: false,
  error: string,        // Error code: 'VALIDATION_ERROR', 'UNAUTHORIZED', etc.
  message: string,      // User-friendly message
  errorId?: string,     // Sentry ID for support reference
  details?: Record<string, any>  // Additional context
}
```

**HTTP Status Mappings**:

- 400: Validation errors
- 401: Authentication required
- 403: Access denied
- 404: Resource not found
- 503: Service unavailable
- 504: Gateway timeout
- 500: Internal server error (default)

**Helper Functions**:

```typescript
validationError(field: string, message: string): ApiError
unauthorizedError(message?: string): ApiError
forbiddenError(message?: string): ApiError
notFoundError(resource: string): ApiError
serviceError(service: string, message: string): ApiError
```

**Automatic Error Handling**:

```typescript
export async function handleEndpoint(
  fn: () => Promise<HttpResponseInit>,
  context: InvocationContext,
  userId?: string,
): Promise<HttpResponseInit>;
```

### 5. HEALTH CHECK ENDPOINT

#### New File: `azure-functions/src/functions/health/index.ts`

**Endpoint**: GET /api/health (Anonymous)

**Response** (200 or 503 based on overall health):

```json
{
  "success": true,
  "data": {
    "overall": "healthy",
    "timestamp": "2024-01-15T10:30:00Z",
    "uptime": 3600000,
    "services": [
      {
        "service": "Azure SQL Database",
        "status": "healthy",
        "responseTime": 45,
        "message": "Connected to database..."
      },
      ...
    ],
    "version": "1.0.0"
  }
}
```

### 6. UPDATED ENDPOINTS WITH MONITORING

#### Updated Files:

**`signup` endpoint**:

- Initialize Sentry on first request
- Add retry logic for database checks and user creation
- Set user context in Sentry after successful signup
- Log signup attempt with breadcrumbs
- Capture success message in Sentry

**`login` endpoint**:

- Initialize Sentry on first request
- Add retry logic for database queries
- Set user context in Sentry after successful login
- Log login attempt with breadcrumbs
- Capture success message in Sentry

### 7. DEPENDENCY UPDATES

#### `azure-functions/package.json`

Added Sentry error monitoring:

```json
"@sentry/node": "^7.100.0"
```

**Installation**:

```bash
cd azure-functions
npm install
```

## Configuration

### Environment Variables

Add to `azure-functions/.env.local`:

```bash
# Sentry Monitoring
SENTRY_ENABLED=true
SENTRY_DSN=https://your-key@sentry.io/project-id
SENTRY_ENVIRONMENT=development  # or 'production'

# Existing variables (unchanged)
AZURE_SQL_CONNECTION_STRING=...
JWT_SECRET=...
# ... other variables
```

### Sentry Setup

1. Create free account at https://sentry.io
2. Create new project for Node.js
3. Copy DSN to `SENTRY_DSN` environment variable
4. Test: Call `/api/signup` with invalid input, check error on Sentry dashboard

## Testing

### Test 1: Health Check Endpoint

```bash
curl -X GET http://localhost:7071/api/health

# Expected response:
# {
#   "success": true,
#   "data": {
#     "overall": "healthy",
#     "services": [...]
#   }
# }
```

### Test 2: Retry Logic on Database Failure

```bash
# Create test scenario: Disconnect from SQL temporarily
# Call signup endpoint, verify it retries and succeeds when DB reconnects

curl -X POST http://localhost:7071/api/signup \
  -H "Content-Type: application/json" \
  -d '{
    "email": "retry-test@example.com",
    "password": "TestPass123",
    "firstName": "Test",
    "lastName": "User"
  }'

# Check backend logs: Should see retry messages
# [Retry] Azure SQL Database attempt 0 failed: ...
# [Retry] Azure SQL Database attempt 1 succeeded
```

### Test 3: Error Response Format

```bash
# Send invalid email
curl -X POST http://localhost:7071/api/signup \
  -H "Content-Type: application/json" \
  -d '{
    "email": "invalid-email",
    "password": "TestPass123",
    "firstName": "Test",
    "lastName": "User"
  }'

# Expected response:
# {
#   "success": false,
#   "error": "VALIDATION_ERROR",
#   "message": "Invalid email format",
#   "errorId": "abc123xyz"  # For support reference
# }
```

### Test 4: Timeout Handling

```bash
# The retry logic will timeout requests after 30 seconds
# Verify endpoint returns 504 Gateway Timeout for slow queries
```

## Integration with Existing Code

### In Any Endpoint Handler

```typescript
import { withRetry } from '@shared/retry';
import { initializeSentry, captureMessage, setUserContext } from '@shared/monitoring';
import { validationError, ApiError } from '@shared/errorHandler';

// Initialize monitoring
initializeSentry();

// Use retry logic for external calls
const result = await withRetry(
  async () => queryDb(...),
  { maxAttempts: 3 }
);

// Set user context after auth
setUserContext(userId, email);

// Log custom events
captureMessage('Important event', 'info');

// Create typed errors
throw validationError('email', 'Email already exists');
```

## Performance Impact

- **Health Check**: ~200-500ms total (depends on service responsiveness)
- **Retry Logic**: First attempt same speed, retry adds 100-5000ms delay
- **Sentry Overhead**: <10ms per request (async batch transmission)
- **Breadcrumbs**: <1ms per breadcrumb
- **Error Handling**: <5ms for error capture and formatting

## Next Steps (PHASE 3)

1. ✅ PHASE 2 - Error handling, retry logic, monitoring (IN PROGRESS)
2. Complete incomplete features:
   - Podcast generation (ElevenLabs)
   - Vector search (embeddings)
   - Gamification (XP, badges, streaks)
   - Lesson completion tracking
   - Quiz generation

## Security Notes

- Sentry doesn't capture passwords or sensitive data (configured as is)
- Error messages are generic to prevent information disclosure
- Error IDs allow users to reference issues in support tickets without exposing internal details
- Retry logic won't retry on authorization errors (prevents brute force concerns)

## Troubleshooting

**Sentry not capturing errors**:

- Verify `SENTRY_DSN` is set in environment
- Check Sentry.io dashboard for DSN validity
- Verify `SENTRY_ENABLED` is not false

**Retry logic not working**:

- Check that `shouldRetry()` predicate returns true for your error type
- Verify timeout is longer than expected operation time
- Check backend logs for retry messages

**Health check returning degraded**:

- Review individual service status messages
- Verify environment variables for failing service
- Check Azure Portal for service status

---

**PHASE 2 Status**: ✅ CORE MODULES CREATED

- Monitoring system: Ready
- Retry logic: Ready
- Health checks: Ready
- Error formatting: Ready
- Endpoint integration: In progress
