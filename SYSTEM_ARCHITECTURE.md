# 🏗️ Uhambo Complete System Architecture & Implementation Guide

## System Overview

Uhambo is a comprehensive EdTech platform combining Azure backend services with advanced AI features.

```
┌─────────────────────────────────────────────────────────────────┐
│                    Frontend (React + Nginx)                      │
│                     Port 80 / Port 3000                          │
└────┬──────────────────────────┬─────────────────────────────┬───┘
     │                          │                             │
     ▼                          ▼                             ▼
┌──────────────────┐  ┌──────────────────┐    ┌──────────────────┐
│  Azure Functions │  │   FastAPI AI     │    │   Direct Azure   │
│  Backend (Node)  │  │   Engine         │    │   Services       │
│  Port 7071       │  │   Port 8000      │    │                  │
├──────────────────┤  ├──────────────────┤    ├──────────────────┤
│ ✅ uploadLecture │  │ 🎙️ Podcasts     │    │ Azure Storage    │
│ ✅ getLectures   │  │ 🔍 Search       │    │ Azure SQL        │
│ ✅ deleteLecture │  │ 💬 Chat         │    │ Azure Speech     │
│ ✅ processQueue  │  │ 🔧 Transform    │    │ Azure OpenAI     │
└────┬─────────────┘  └──────┬──────────┘    └──────────────────┘
     │                       │                       ▲
     │                       │                       │
     ├───────────┬───────────┴─────────────────┬────┘
     │           │                             │
     ▼           ▼                             ▼
┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐
│   SQL Server     │  │   Azurite        │  │  SurrealDB       │
│   (mssql)        │  │   (Storage)      │  │  (Vector DB)     │
│   Port 1433      │  │   Port 10000-02  │  │  Port 8001       │
├──────────────────┤  ├──────────────────┤  ├──────────────────┤
│ Users            │  │ Blob Container   │  │ Lecture          │
│ Lectures         │  │ "lectures"       │  │ Embeddings       │
│ Lessons          │  │ Queue            │  │ Search Index     │
│ Progress         │  │ "process-lectures"                     │
│ Gamification     │  │ Tables           │  │                  │
└──────────────────┘  └──────────────────┘  └──────────────────┘
```

## 🏛️ Architecture Layers

### 1. Frontend Layer (React + Nginx)

**Location:** `frontend/`  
**Port:** 80/3000  
**Components:**

- Dashboard
- Lecture upload interface
- Lecture viewer with transcript
- Chat interface
- Podcast player
- Search results
- Transformation viewer
- Progress tracking

### 2. Backend Layer - Azure Functions (TypeScript/Node.js)

**Location:** `azure-functions/`  
**Port:** 7071  
**Endpoints:**

#### Upload Lecture

```
POST /api/uploadLecture
- Input: Audio file (base64), title, course, userId
- Processing: Upload to blob → Save metadata → Queue message
- Output: {lectureId, blobUrl, success}
- Status: ✅ Implemented
```

#### Get Lectures

```
GET /api/getLectures?userId=USER_ID
- Output: Array of lecture metadata with summaries
- Status: ✅ Implemented
```

#### Delete Lecture

```
DELETE /api/deleteLecture
- Input: lectureId
- Processing: Remove from blob + database
- Status: ✅ Implemented
```

#### Process Queue (Background Worker)

```
Queue Trigger: process-lectures
- Receives: {lectureId, blobUrl}
- Processing: Download audio → Transcribe → Generate AI materials → Update DB
- Status: ✅ Implemented
```

**Key Technologies:**

- @azure/functions v4.6.0
- @azure/storage-blob v12.17.0
- @azure/storage-queue v12.17.0
- microsoft-cognitiveservices-speech-sdk v1.35.0
- @azure/openai v1.0.0
- mssql v10.0.2 (connection pooling)

### 3. Advanced Features Layer - FastAPI (Python)

**Location:** `ai-engine/`  
**Port:** 8000  
**Status:** 🆕 Newly implemented

#### Podcast Generation

```
POST /api/podcasts/generate
Input: {
  lecture_id: int,
  title: string,
  transcript: string,
  speakers: [{name, voice_id, style, description}],  # 1-4 speakers
  duration_minutes: int,
  style: string  # conversational, educational, etc
}
Processing:
1. Generate podcast script with speaker roles
2. TTS generation per speaker (ElevenLabs)
3. Audio mixing with pydub
4. Upload to blob storage
5. Return podcast_id, audio_url, script
Returns: {podcast_id, lecture_id, title, audio_url, script, duration_minutes}
Status: ✅ Routes & Service framework complete
Details: Supports 1-4 speakers (vs Google Notebook LM's fixed 2 speakers)
```

#### Search (Vector + Full-Text)

```
POST /api/search/query
Input: {query, search_type: "vector|full-text|hybrid", user_id, top_k}
Vector Search:
- Use sentence-transformers for query embedding
- Query SurrealDB for similarity matches
- Return top_k with relevance scores
Full-Text Search:
- SQL FTS across lecture content
Hybrid:
- Combine and deduplicate results
Returns: {query, results: [{lecture_id, title, excerpt, score, timestamp}], total}
Status: ✅ Routes & Service framework complete
```

#### Multi-Model Chat

```
POST /api/chat/send
Input: {
  user_id, lecture_id (optional), message,
  ai_provider: "openai|anthropic|google|groq",
  temperature, context_lectures
}
Processing:
1. Retrieve relevant lecture context via search
2. Build system prompt with context
3. Call chosen AI provider
4. Return response with source citations
Returns: {conversation_id, message, sources, timestamp}
Supported Providers:
- OpenAI: GPT-4, GPT-3.5-Turbo
- Anthropic: Claude 3
- Google: Gemini Pro
- Groq: Mixtral 8x7B
Status: ✅ Routes & Service framework complete
```

#### Content Transformations

```
POST /api/transform/
Input: {lecture_id, transcript, transformation_type, ai_provider}
Types:
- summary: Concise key points
- quiz: Multiple choice questions
- flashcards: Study cards
- key_concepts: Definitions + relationships
- timeline: Historical/chronological events
Returns: {lecture_id, transformation_type, result (varies), timestamp}
Status: ✅ Routes & Service framework complete
```

**Key Technologies:**

- FastAPI (web framework)
- Uvicorn (ASGI server)
- Pydantic (data validation)
- sentence-transformers (embeddings)
- SurrealDB (vector database)
- ElevenLabs (multi-speaker TTS)
- Pydub (audio processing)
- OpenAI, Anthropic, Google, Groq (AI providers)
- SQLAlchemy (ORM)

### 4. Database Layer

#### Azure SQL Database (mssql)

**Port:** 1433  
**Schema:**

```sql
Users (authentication, profiles)
├─ Lectures (primary: lecture metadata + AI content)
│  ├─ transcript (from Speech-to-Text)
│  ├─ summary (from OpenAI)
│  ├─ keyConcepts (from OpenAI)
│  ├─ flashcards (from OpenAI)
│  └─ blobUrl (reference to audio)
├─ Lessons (lesson organization)
├─ UserProgress (tracking completion)
├─ UserPoints (gamification scoring)
├─ Badges (achievement system)
└─ StudyStreaks (habit tracking)
```

#### Blob Storage (Azurite)

**Port:** 10000 (Blob), 10001 (Queue), 10002 (Table)  
**Containers:**

- `lectures/` - Audio files + transcripts
- **Queue:** `process-lectures` - Async processing messages

#### Vector Database (SurrealDB)

**Port:** 8001  
**Collections:**

- lecture_embeddings (lecture text vectors)
- search_index (searchable content)
- user_vectors (user preference embeddings)

## 🔄 Complete Workflow Example

### Scenario: Student Uploads Lecture, Gets Podcast & Chat Support

```
1. FRONTEND (Upload)
   ├─ Student selects MP3 file
   ├─ Convert to base64
   └─ POST /api/uploadLecture

2. AZURE FUNCTIONS Backend
   ├─ Validate input
   ├─ Upload audio → Blob Storage
   ├─ Insert metadata → SQL Database
   ├─ Send message → Storage Queue
   └─ Return {lectureId: "abc123", blobUrl: "https://..."}

3. QUEUE PROCESSOR (Background)
   ├─ Receive queue message
   ├─ Download audio from blob
   ├─ Transcribe → Azure Speech Services
   ├─ Generate AI content → Azure OpenAI
   │  ├─ Summary
   │  ├─ Key Concepts
   │  └─ Flashcards
   └─ Update SQL Database

4. FRONTEND (Lecture View)
   ├─ Display lecture metadata
   ├─ Show transcript + summary
   └─ Display flashcards

5. STUDENT REQUESTS PODCAST
   ├─ POST /api/podcasts/generate
   │  └─ Input: transcript, 2 speakers (professor + assistant)
   ├─ AI ENGINE (FastAPI)
   │  ├─ Generate podcast script
   │  ├─ Split dialogue between speakers
   │  ├─ TTS generation → ElevenLabs
   │  ├─ Mix audio → Pydub
   │  └─ Upload → Blob Storage
   └─ Return podcast_url + script

6. STUDENT ASKS QUESTION
   ├─ Message: "Explain photosynthesis"
   ├─ POST /api/chat/send (FastAPI)
   │  ├─ Search related lectures
   │  │  └─ Vector search via sentence-transformers + SurrealDB
   │  ├─ Retrieve context
   │  └─ Call OpenAI with context + question
   └─ Response with source citations

7. STUDENT GENERATES STUDY MATERIALS
   ├─ POST /api/transform/
   │  └─ Generate summary, quiz, or timeline
   └─ Display transformation results

8. DATABASE STATE
   ├─ SQL: Lectures table updated with all content
   ├─ Blob: Audio file + podcast file stored
   ├─ Vector DB: Lecture embeddings indexed
   └─ Cache: Conversation history in memory
```

## 🔌 Integration Points

### Azure Functions → FastAPI

```
Azure Functions is synchronous HTTP API (REST)
FastAPI can be called from frontend or backend:

Option 1: Frontend directly calls FastAPI
- React → /api/podcasts/generate
- React → /api/search/query
- React → /api/chat/send

Option 2: Azure Functions delegates
- Azure Functions → FastAPI for advanced features
- Useful for complex workflows
```

### Shared Resources

```
Both services access:
- Azure SQL Database (lectures, metadata)
- Blob Storage (audio, podcasts)
- Azure Speech Services (transcription)
- OpenAI (summaries, chat)
- Environment variables (.env)
```

## 📊 Data Flow Diagrams

### Upload & Processing Flow

```
Student
  ├─ Select audio file
  └─ POST /api/uploadLecture (Azure Functions)
       ├─ Upload to Blob
       ├─ Save metadata to SQL
       └─ Queue message
            ├─ (async processing)
            ├─ Download audio
            ├─ Transcribe (Speech Services)
            ├─ Generate AI (OpenAI)
            └─ Update SQL with results
```

### Search Flow

```
Student: "What is X?"
  └─ POST /api/search/query (FastAPI)
       ├─ Embed query (sentence-transformers)
       ├─ Vector search (SurrealDB)
       ├─ Full-text search (SQL)
       ├─ Merge & rank results
       └─ Return top_k with scores
```

### Chat Flow

```
Student: Question
  └─ POST /api/chat/send (FastAPI)
       ├─ Search relevant lectures
       ├─ Retrieve context
       ├─ Build prompt + context
       ├─ Call AI provider
       └─ Return response + sources
```

## 🚀 Deployment Strategy

### Local Development (Docker Compose)

```bash
docker-compose up -d
# Services available:
# - Frontend: http://localhost
# - Backend: http://localhost:7071
# - FastAPI: http://localhost:8000
# - SQL: localhost:1433
# - Storage: http://localhost:10000
# - Vector DB: ws://localhost:8001
```

### Production (Azure)

```
Frontend
├─ Static Web App (Azure)
├─ CDN (Azure)
└─ SSL/TLS

Backend
├─ App Service or Container Instances
├─ API Management
└─ Auto-scaling

FastAPI
├─ Container Instances or App Service
├─ Auto-scaling
└─ Load balancer

Databases
├─ Azure SQL Database (managed)
├─ Cosmos DB (optional vector replacement)
└─ Blob Storage (managed)
```

## 📋 Implementation Checklist

### ✅ Completed

- [x] Azure Functions TypeScript backend (4 HTTP + 1 Queue trigger)
- [x] SQL Database schema (8 tables)
- [x] Blob Storage integration
- [x] Speech-to-Text integration
- [x] OpenAI integration
- [x] Docker Compose setup
- [x] FastAPI service foundation
- [x] Podcast generation routes & services
- [x] Search routes & services
- [x] Chat routes & services
- [x] Transformation routes & services
- [x] Health check endpoints

### 🟡 In Progress

- [ ] ElevenLabs integration (podcast TTS)
- [ ] SurrealDB vector database setup
- [ ] sentence-transformers embedding service
- [ ] Frontend React components for new features

### ⏳ Planned

- [ ] Authentication/authorization (JWT)
- [ ] Rate limiting
- [ ] Caching layer (Redis)
- [ ] Monitoring & logging
- [ ] Analytics dashboard
- [ ] Admin panel
- [ ] Mobile app

## 🔐 Security Considerations

### Current Implementation

- Environment-based API keys (no hardcoding)
- CORS enabled for frontend
- Input validation with Pydantic
- Error handling without exposing internals

### Production Recommendations

- JWT authentication on protected endpoints
- Rate limiting per user
- Database encryption at rest
- API key rotation
- Secrets management (Azure Key Vault)
- DDoS protection
- WAF (Web Application Firewall)
- Audit logging

## 📈 Performance Optimization

### Current

- Connection pooling (mssql)
- Async/await for I/O operations
- Background task processing (queue)

### Planned

- Redis caching for frequently accessed data
- Database query optimization
- Index tuning
- Batch processing for bulk operations
- CDN for static assets

## 🧪 Testing Strategy

### Unit Tests

- Service layer logic
- Data validation
- Error handling

### Integration Tests

- Database operations
- API endpoint responses
- AI provider interactions

### End-to-End Tests

- Complete workflows
- Multi-service interactions
- Docker Compose environment

### Performance Tests

- Load testing
- Stress testing
- Scalability analysis

## 📞 Support & Maintenance

### Monitoring

- Application health checks
- Database performance metrics
- API response times
- Error rates

### Logging

- Structured logging (JSON)
- Log aggregation (Azure Monitor)
- Real-time alerting

### Updates

- Dependency updates
- Security patches
- Feature releases
- Documentation

---

**Last Updated:** January 2025  
**Version:** 1.0.0  
**Status:** MVP Complete with FastAPI Integration
