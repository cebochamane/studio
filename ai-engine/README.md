# 🎓 Uhambo AI Engine - FastAPI Service

Advanced AI features for the Uhambo EdTech platform. Provides podcast generation, vector search, multi-model chat, and content transformations.

## 🎯 Features

### 1. 🎙️ Podcast Generation (Multi-Speaker)

- Convert lecture transcripts to engaging podcasts
- Support for 1-4 speakers with custom profiles
- Voice customization (voice ID, speaking style, description)
- ElevenLabs integration for natural TTS
- Pydub for audio mixing and processing
- Returns podcast audio URL + script

**Endpoint:** `POST /api/podcasts/generate`

```json
{
  "lecture_id": 1,
  "title": "Machine Learning Fundamentals",
  "transcript": "Full lecture transcript...",
  "speakers": [
    {
      "name": "Professor",
      "voice_id": "21m00Tcm4TlvDq8ikWAM",
      "style": "professional",
      "description": "Primary lecturer"
    },
    {
      "name": "Student",
      "voice_id": "EXAVITQu4vr4xnSDxMaL",
      "style": "casual",
      "description": "Asking clarifying questions"
    }
  ],
  "duration_minutes": 15,
  "style": "conversational"
}
```

### 2. 🔍 Vector & Full-Text Search

- Semantic search using sentence-transformers embeddings
- Full-text search across lecture content
- Hybrid search combining both methods
- SurrealDB for vector storage and retrieval
- Trending topics extraction

**Endpoints:**

- `POST /api/search/query` - Search lectures
- `GET /api/search/trending` - Get trending topics

```json
{
  "query": "What is machine learning?",
  "search_type": "hybrid",
  "user_id": "user123",
  "top_k": 5
}
```

### 3. 💬 Multi-Model AI Chat

- Context-aware chat with lecture material
- Support for multiple AI providers:
  - OpenAI (GPT-4, GPT-3.5-Turbo)
  - Anthropic (Claude)
  - Google (Gemini)
  - Groq (Mixtral)
- Source citations from retrieved lectures
- Conversation history and management
- Custom temperature settings

**Endpoints:**

- `POST /api/chat/send` - Send message
- `GET /api/chat/conversations/{user_id}` - Get user conversations
- `GET /api/chat/conversation/{conversation_id}` - Get conversation history

```json
{
  "user_id": "user123",
  "lecture_id": 1,
  "message": "Explain this concept in simpler terms",
  "ai_provider": "openai",
  "temperature": 0.7,
  "context_lectures": [2, 3, 4]
}
```

### 4. 🔧 Content Transformations

- **Summary** - Concise lecture summaries
- **Quiz** - Multiple choice questions with explanations
- **Flashcards** - Study flashcards
- **Key Concepts** - Extract important concepts with definitions
- **Timeline** - Create timeline of events/developments

**Endpoint:** `POST /api/transform/`

```json
{
  "lecture_id": 1,
  "transcript": "Full lecture transcript...",
  "transformation_type": "summary",
  "ai_provider": "openai"
}
```

## 🚀 Quick Start

### Local Development

1. **Install dependencies:**

```bash
cd ai-engine
pip install -r requirements.txt
```

2. **Set up environment:**

```bash
cp .env.example .env
# Edit .env with your API keys
```

3. **Run FastAPI server:**

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

4. **Access API documentation:**

- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

### Docker Compose

**Start all services:**

```bash
docker-compose up -d
```

**Services:**

- **Backend (Azure Functions):** http://localhost:7071
- **Frontend (React):** http://localhost
- **AI Engine (FastAPI):** http://localhost:8000
- **SQL Database:** localhost:1433
- **Blob Storage (Azurite):** http://localhost:10000
- **Vector DB (SurrealDB):** ws://localhost:8001

**Check logs:**

```bash
docker-compose logs ai-engine -f
docker-compose logs backend -f
docker-compose logs mssql -f
```

## 📋 Environment Configuration

Copy `.env.example` to `.env` and configure:

```env
# AI Providers
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-ant-...
GOOGLE_API_KEY=...
GROQ_API_KEY=...

# Text-to-Speech
ELEVENLABS_API_KEY=...

# Speech Recognition
AZURE_SPEECH_KEY=...
AZURE_SPEECH_REGION=eastus

# Database
AZURE_SQL_CONNECTION_STRING=...
SURREALDB_URL=ws://surrealdb:8000
```

## 🏗️ Architecture

```
FastAPI Service
│
├── app/
│   ├── api/
│   │   ├── health.py         # Health check endpoint
│   │   ├── podcasts.py       # Podcast generation API
│   │   ├── search.py         # Search API
│   │   ├── chat.py           # Chat API
│   │   └── transformations.py # Content transformation API
│   │
│   ├── services/
│   │   ├── podcast_service.py      # Podcast generation logic
│   │   ├── search_service.py       # Search implementation
│   │   ├── chat_service.py         # Chat logic
│   │   └── transform_service.py    # Transformation logic
│   │
│   ├── config.py             # Pydantic settings
│   ├── models.py             # Request/response schemas
│   ├── database.py           # DB initialization
│   └── __init__.py
│
├── main.py                   # FastAPI app entry point
├── requirements.txt          # Python dependencies
├── Dockerfile               # Container image
└── .env.example             # Environment template
```

## 🔌 Integration with Azure Functions

The FastAPI service integrates with the Azure Functions backend:

- **Lecture Upload:** `POST /api/uploadLecture` (Azure Functions)
  - Returns: `lectureId`, `blobUrl`
- **Get Lectures:** `GET /api/getLectures` (Azure Functions)
  - Returns: Array of lecture metadata

- **Enhanced Features:** FastAPI service accesses:
  - Transcripts from `Lectures.transcript`
  - User ID from JWT token
  - Stored summaries/concepts from database

## 📊 API Responses

All endpoints follow consistent response format:

```json
{
  "status": "success|error",
  "data": {},
  "timestamp": "2024-01-15T10:30:00Z"
}
```

## 🔐 Security

- JWT authentication on protected endpoints
- Environment-based API key management
- CORS enabled for frontend integration
- No hardcoded secrets (use .env)
- Rate limiting (can be added)
- Input validation with Pydantic

## 📦 Dependencies

Key packages installed via `requirements.txt`:

```
FastAPI & Uvicorn          # Web framework
Pydantic                   # Data validation
OpenAI & Anthropic         # AI providers
Google Generative AI       # Gemini
Groq                       # Mixtral
Pydub                      # Audio processing
ElevenLabs                 # Text-to-speech
Sentence Transformers      # Embeddings
SurrealDB                  # Vector database
SQLAlchemy                 # ORM
python-dotenv              # Environment management
```

## 🧪 Testing

Test endpoints using curl, Postman, or the Swagger UI:

```bash
# Health check
curl http://localhost:8000/api/health

# Generate podcast
curl -X POST http://localhost:8000/api/podcasts/generate \
  -H "Content-Type: application/json" \
  -d @podcast_request.json

# Search lectures
curl -X POST http://localhost:8000/api/search/query \
  -H "Content-Type: application/json" \
  -d '{"query": "machine learning", "search_type": "hybrid"}'

# Chat
curl -X POST http://localhost:8000/api/chat/send \
  -H "Content-Type: application/json" \
  -d '{"message": "Explain this", "ai_provider": "openai"}'
```

## 📈 Performance Optimization

- **Caching:** Implement Redis for frequently accessed data
- **Batch Processing:** Queue long-running tasks (podcasts)
- **Vector Indexing:** SurrealDB handles semantic search optimization
- **Connection Pooling:** SQLAlchemy for efficient DB connections
- **Async/Await:** All I/O operations are non-blocking

## 🐛 Troubleshooting

### Port 8000 already in use

```bash
lsof -i :8000
kill -9 <PID>
```

### Database connection errors

- Verify `AZURE_SQL_CONNECTION_STRING` in `.env`
- Check `docker-compose logs mssql`
- Ensure SQL Server container is healthy

### API key errors

- Verify API keys in `.env`
- Check provider account credentials
- Verify key permissions and usage limits

### SurrealDB connection errors

- Check `SURREALDB_URL` is correct
- Verify SurrealDB container is running
- Check firewall/network settings

## 📚 Documentation

- **Swagger UI:** http://localhost:8000/docs
- **ReDoc:** http://localhost:8000/redoc
- **API Reference:** See endpoint descriptions in `main.py`
- **Data Models:** Check `app/models.py` for request/response schemas

## 🚀 Deployment

### Production Checklist

- [ ] Set `ENV=production` in environment
- [ ] Disable API reload: `FASTAPI_RELOAD=false`
- [ ] Use strong JWT secret
- [ ] Configure CORS for production domain
- [ ] Enable rate limiting
- [ ] Set up monitoring/logging
- [ ] Configure database backups
- [ ] Use managed AI services

### Azure Container Instances

```bash
az container create \
  --resource-group mygroup \
  --name uhambo-ai-engine \
  --image uhambo/ai-engine:latest \
  --environment-variables ENV=production \
  --ports 8000
```

## 📞 Support

For issues or questions:

1. Check logs: `docker-compose logs ai-engine`
2. Review `.env` configuration
3. Test endpoints with Swagger UI
4. Check provider API documentation

## 📄 License

Part of Uhambo EdTech Platform
