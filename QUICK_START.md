# 🚀 Quick Start Guide - Running Uhambo Complete Stack

## Prerequisites

- Docker Desktop installed and running
- Python 3.11+ (for local FastAPI development)
- Node.js 20+ (for local Azure Functions development)
- Git

## 📦 Installation Steps

### 1. Clone/Open Workspace

```bash
cd c:\Uhambo\studio
# All files are already in place
```

### 2. Configure Environment Variables

**For Docker Compose:**

```bash
# Copy the docker environment template
cp .env.docker .env.docker

# Edit .env.docker with your API keys:
# - OPENAI_API_KEY=sk-...
# - ANTHROPIC_API_KEY=sk-ant-...
# - GOOGLE_API_KEY=...
# - etc.
```

**For Local FastAPI Development:**

```bash
cd ai-engine
cp .env.example .env
# Fill in your API keys in .env
```

### 3. Start Complete Stack with Docker Compose

```bash
# From workspace root
docker-compose up -d

# Wait 30-40 seconds for services to start
docker-compose ps
```

**Expected Output:**

```
NAME                 COMMAND                  SERVICE      STATUS           PORTS
uhambo-backend       "func start --port..."   backend      Up (healthy)     0.0.0.0:7071->7071/tcp
uhambo-frontend      "nginx -g daemon of..."  frontend     Up (healthy)     0.0.0.0:80->80/tcp, 0.0.0.0:3000->3000/tcp
uhambo-ai-engine     "uvicorn main:app ..." ai-engine     Up (healthy)     0.0.0.0:8000->8000/tcp
uhambo-db            "/opt/mssql/bin/sql..." mssql        Up (healthy)     0.0.0.0:1433->1433/tcp
uhambo-storage       "azurite --blobHost..." azure-storage Up              0.0.0.0:10000->10000/tcp, 10001->10001/tcp, 10002->10002/tcp
uhambo-surrealdb     "surreal start --bin..." surrealdb    Up              0.0.0.0:8001->8000/tcp
```

### 4. Verify Services Are Running

```bash
# Check each service
curl http://localhost:7071/api/uploadLecture  # Backend health
curl http://localhost:80/                      # Frontend
curl http://localhost:8000/api/health         # FastAPI AI Engine
curl http://localhost:1433                    # SQL DB
```

## 🎯 Access Points

### Development URLs

| Service      | URL                         | Purpose               |
| ------------ | --------------------------- | --------------------- |
| Frontend     | http://localhost            | React app             |
| Backend API  | http://localhost:7071       | Azure Functions       |
| FastAPI Docs | http://localhost:8000/docs  | Swagger UI            |
| ReDoc        | http://localhost:8000/redoc | API documentation     |
| Database     | localhost:1433              | SQL Server connection |
| Vector DB    | ws://localhost:8001         | SurrealDB             |

### API Endpoints

**Backend (Azure Functions):**

```
POST   /api/uploadLecture    - Upload lecture audio
GET    /api/getLectures      - Get user's lectures
DELETE /api/deleteLecture    - Remove lecture
```

**FastAPI AI Engine:**

```
GET    /api/health                    - Service health
POST   /api/podcasts/generate         - Generate podcast
GET    /api/podcasts/{podcast_id}     - Get podcast
POST   /api/search/query              - Search lectures
GET    /api/search/trending           - Trending topics
POST   /api/chat/send                 - Chat message
GET    /api/chat/conversations/{uid}  - User conversations
POST   /api/transform/                - Transform content
```

## 🧪 Test Everything

### Quick Health Check

```bash
# Test all services
docker-compose exec backend curl http://localhost:7071/api/health || echo "Backend down"
docker-compose exec ai-engine curl http://localhost:8000/api/health || echo "AI Engine down"
docker-compose exec mssql /opt/mssql-tools/bin/sqlcmd -S localhost -U sa -P "Uhambo@2024Secure" -Q "SELECT 1" || echo "Database down"
```

### Run API Tests

```bash
cd ai-engine

# Option 1: In Docker
docker-compose exec ai-engine python test_api.py

# Option 2: Local
python test_api.py
```

### Manual Testing with Curl

**Upload a Lecture:**

```bash
curl -X POST http://localhost:7071/api/uploadLecture \
  -H "Content-Type: application/json" \
  -d '{
    "audioBase64": "SUQzBAAAAAAAI1NUUzEAAABHAAACUmluZm8AAAAKAAAADQAAAFhIExQVFB4eHx8iIiMlJSUoKCkrKywsLy8wMDIyNDQ1NTc3ODo6PT0/Pz9AQUYAAAAA",
    "title": "Python Basics",
    "course": "CS101",
    "userId": "user123"
  }'
```

**Generate Podcast:**

```bash
curl -X POST http://localhost:8000/api/podcasts/generate \
  -H "Content-Type: application/json" \
  -d '{
    "lecture_id": 1,
    "title": "Machine Learning 101",
    "transcript": "Machine learning is a subset of AI that enables systems to learn from data without explicit programming.",
    "speakers": [
      {"name": "Professor", "voice_id": "21m00Tcm4TlvDq8ikWAM", "style": "professional", "description": "Lecturer"},
      {"name": "Student", "voice_id": "EXAVITQu4vr4xnSDxMaL", "style": "casual", "description": "Clarification"}
    ],
    "duration_minutes": 15,
    "style": "conversational"
  }'
```

**Search Lectures:**

```bash
curl -X POST http://localhost:8000/api/search/query \
  -H "Content-Type: application/json" \
  -d '{
    "query": "machine learning",
    "search_type": "hybrid",
    "user_id": "user123",
    "top_k": 5
  }'
```

**Chat with AI:**

```bash
curl -X POST http://localhost:8000/api/chat/send \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": "user123",
    "lecture_id": 1,
    "message": "Explain this concept in simpler terms",
    "ai_provider": "openai",
    "temperature": 0.7
  }'
```

## 📊 View Logs

```bash
# Watch specific service logs
docker-compose logs ai-engine -f
docker-compose logs backend -f
docker-compose logs mssql -f
docker-compose logs frontend -f

# View all logs
docker-compose logs -f

# Search logs for errors
docker-compose logs | grep -i error
docker-compose logs | grep -i failed
```

## 🔧 Troubleshooting

### Port Conflicts

```bash
# If port 8000 is already in use:
lsof -i :8000
kill -9 <PID>

# Or use docker-compose to change ports
# Edit docker-compose.yml and change "8000:8000" to "8001:8000"
```

### Database Connection Failed

```bash
# Check SQL Server health
docker-compose exec mssql /opt/mssql-tools/bin/sqlcmd -S localhost -U sa -P "Uhambo@2024Secure" -Q "SELECT @@VERSION"

# Reset database
docker-compose down
docker volume rm studio_mssql_data  # WARNING: Deletes data
docker-compose up -d mssql
```

### FastAPI Not Starting

```bash
# Check if all dependencies are installed
docker-compose logs ai-engine

# Rebuild the image
docker-compose build --no-cache ai-engine
docker-compose up -d ai-engine
```

### Frontend Not Loading

```bash
# Check frontend logs
docker-compose logs frontend

# Verify environment variables
docker-compose exec frontend env | grep VITE_API_URL
```

## 🛠️ Development Workflow

### Running FastAPI Locally (for development)

```bash
cd ai-engine

# Install dependencies
pip install -r requirements.txt

# Start development server with auto-reload
uvicorn main:app --reload --host 0.0.0.0 --port 8000

# In browser: http://localhost:8000/docs
```

### Running Azure Functions Locally

```bash
cd azure-functions

# Install dependencies
npm install

# Start functions
npm start

# Functions will be available at http://localhost:7071
```

### Running Frontend Locally

```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev

# App will be available at http://localhost:5173
```

## 📋 Environment Configuration Reference

### Docker Compose Variables (.env.docker)

```env
# Database
MSSQL_SA_PASSWORD=Uhambo@2024Secure

# AI Providers
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-ant-...
GOOGLE_API_KEY=...
GROQ_API_KEY=...

# Speech & TTS
AZURE_SPEECH_KEY=...
AZURE_SPEECH_REGION=eastus
ELEVENLABS_API_KEY=...

# Frontend
VITE_API_URL=http://localhost:7071/api
```

### FastAPI Variables (.env)

```env
ENV=development
FASTAPI_HOST=0.0.0.0
FASTAPI_PORT=8000

# Database connections
AZURE_SQL_CONNECTION_STRING=...
SURREALDB_URL=ws://localhost:8001

# API Keys (same as docker)
OPENAI_API_KEY=...
ANTHROPIC_API_KEY=...
GOOGLE_API_KEY=...
GROQ_API_KEY=...
```

## 🚦 Startup Checklist

- [ ] Docker Desktop is running
- [ ] Environment variables configured (.env.docker)
- [ ] Run `docker-compose up -d`
- [ ] Wait 40 seconds for services to start
- [ ] Run `docker-compose ps` - all should show "Up"
- [ ] Test health endpoints
- [ ] Open http://localhost in browser
- [ ] Test API endpoints with curl or Swagger

## 📈 Performance Tips

### Optimize Docker Performance

```bash
# Allocate more resources to Docker
# In Docker Desktop settings:
# - CPUs: 4-8
# - Memory: 8-16GB
# - Disk: 50GB+

# Clear Docker cache if needed
docker system prune -a
```

### Database Optimization

```bash
# Connect to SQL Server and check queries
docker-compose exec mssql /opt/mssql-tools/bin/sqlcmd -S localhost -U sa -P "Uhambo@2024Secure"

# Example queries:
SELECT * FROM Lectures;
SELECT * FROM Users;
```

## 🎓 Next Steps

1. **Verify all services are running**
   - Check URLs above
   - Run test_api.py

2. **Test core workflow**
   - Upload a lecture
   - Generate podcast
   - Search content
   - Chat with AI

3. **Implement service integrations**
   - Podcast generation with ElevenLabs
   - Vector search with sentence-transformers
   - AI chat with real providers

4. **Build frontend components**
   - Podcast generator UI
   - Search interface
   - Chat widget
   - Transformation viewer

5. **Deploy to production**
   - Configure Azure resources
   - Set up CI/CD
   - Enable monitoring

## 📞 Quick Help

| Problem              | Solution                                   |
| -------------------- | ------------------------------------------ |
| Port in use          | Change port in docker-compose.yml          |
| API not responding   | Check `docker-compose logs`                |
| DB connection failed | Restart mssql service                      |
| Frontend blank       | Check browser console, verify VITE_API_URL |
| Out of memory        | Increase Docker memory allocation          |

## 🎉 You're Ready!

```
Backend  ✅
FastAPI  ✅
Database ✅
Storage  ✅
Vector DB ✅
All Connected ✅

Start building! 🚀
```

---

**Need Help?**

- Frontend URL: http://localhost
- API Docs: http://localhost:8000/docs
- Logs: `docker-compose logs -f`
- Rebuild: `docker-compose up -d --build`

**Happy Coding! 🎓**
