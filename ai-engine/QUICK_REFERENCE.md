# Quick Reference Guide

## Local Development Commands

### Starting the Service

```bash
# Basic start (auto-reload on file changes)
python -m uvicorn main:app --reload

# With logging output
python -m uvicorn main:app --reload --log-level debug

# Production-like (no reload, 4 workers)
python -m uvicorn main:app --workers 4 --log-level info
```

### Testing Endpoints

```bash
# Health checks
curl http://localhost:8000/api/health/live
curl http://localhost:8000/api/health/ready
curl http://localhost:8000/api/health/detailed | jq '.'

# Service info
curl http://localhost:8000/ | jq '.'
curl http://localhost:8000/api/status | jq '.'

# Test error handling
curl -X POST http://localhost:8000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"invalid": "payload"}'
```

### Checking Logs

```bash
# View logs (JSON format)
tail -f logs/ai_engine.log | jq '.'

# Filter by level
tail logs/ai_engine.log | jq 'select(.level=="ERROR")'

# Filter by module
tail logs/ai_engine.log | jq 'select(.module=="podcast_service")'

# Filter by request_id (for tracing)
REQUEST_ID="550e8400-e29b-41d4-a716-446655440000"
tail logs/ai_engine.log | jq "select(.request_id==\"$REQUEST_ID\")"

# View error file
tail logs/ai_engine_errors.log | jq '.'
```

### Configuration

```bash
# Generate secure secret key
python -c "from app.core.security import SecretsManager; print(SecretsManager.generate_secure_secret())"

# Test configuration loading
python -c "from app.config import settings; print(f'Environment: {settings.environment}'); print(f'Debug: {settings.debug}')"

# List all settings
python -c "from app.config import settings; import json; print(json.dumps(settings.dict(), indent=2, default=str))"
```

### Testing

```bash
# Install test dependencies
pip install pytest pytest-asyncio

# Run all tests
pytest tests/

# Run specific test file
pytest tests/test_health.py -v

# Run with coverage
pytest --cov=app tests/
```

## Docker Commands

### Building

```bash
# Build image
docker build -f Dockerfile -t uhambo-ai-engine:1.0.0 .

# Build with custom tag
docker build -f Dockerfile -t myregistry/uhambo-ai-engine:1.0.0 .

# Build with build cache disabled
docker build --no-cache -f Dockerfile -t uhambo-ai-engine:1.0.0 .
```

### Running

```bash
# Run with environment file
docker run -d \
  --name ai-engine \
  --env-file .env \
  -p 8000:8000 \
  uhambo-ai-engine:1.0.0

# Run with specific environment variables
docker run -d \
  --name ai-engine \
  -e ENV=production \
  -e DEBUG=false \
  -e OPENAI_API_KEY=sk-... \
  -p 8000:8000 \
  uhambo-ai-engine:1.0.0

# Run with volume mount for logs
docker run -d \
  --name ai-engine \
  --env-file .env \
  -v $(pwd)/logs:/app/logs \
  -p 8000:8000 \
  uhambo-ai-engine:1.0.0
```

### Managing Containers

```bash
# List running containers
docker ps

# List all containers
docker ps -a

# View logs
docker logs ai-engine
docker logs -f ai-engine              # Follow logs
docker logs --tail 50 ai-engine       # Last 50 lines

# Check health status
docker inspect ai-engine | jq '.State.Health'

# Stop container
docker stop ai-engine

# Remove container
docker rm ai-engine

# Restart container
docker restart ai-engine

# Execute command in container
docker exec ai-engine tail logs/ai_engine.log | jq '.'
```

### Registry Operations

```bash
# Tag image for registry
docker tag uhambo-ai-engine:1.0.0 myregistry/uhambo-ai-engine:1.0.0

# Push to registry
docker push myregistry/uhambo-ai-engine:1.0.0

# Pull from registry
docker pull myregistry/uhambo-ai-engine:1.0.0

# Login to registry
docker login myregistry.azurecr.io

# Logout from registry
docker logout
```

## Kubernetes Commands

### Deployment

```bash
# Apply deployment
kubectl apply -f k8s/deployment.yaml

# Check deployment status
kubectl get deployments

# Watch rollout progress
kubectl rollout status deployment/uhambo-ai-engine

# View deployment details
kubectl describe deployment uhambo-ai-engine

# Update deployment image
kubectl set image deployment/uhambo-ai-engine \
  api=myregistry/uhambo-ai-engine:1.0.1

# Rollback to previous version
kubectl rollout undo deployment/uhambo-ai-engine

# Check rollback history
kubectl rollout history deployment/uhambo-ai-engine
```

### Pods

```bash
# List pods
kubectl get pods

# Get pod details
kubectl describe pod <pod-name>

# View pod logs
kubectl logs <pod-name>
kubectl logs -f <pod-name>                    # Follow logs
kubectl logs <pod-name> --tail=50             # Last 50 lines

# Execute command in pod
kubectl exec -it <pod-name> -- /bin/bash

# Check pod resource usage
kubectl top pods
```

### Services

```bash
# List services
kubectl get services

# Get service details
kubectl describe service uhambo-ai-engine

# Port forward to service
kubectl port-forward service/uhambo-ai-engine 8000:80

# Test service endpoint
curl http://localhost:8000/api/health/live
```

### Health & Probes

```bash
# Check liveness probe status
kubectl get events | grep liveness

# Check readiness probe status
kubectl get events | grep readiness

# Manual pod restart (via rolling update)
kubectl rollout restart deployment/uhambo-ai-engine

# Verify pods are ready
kubectl wait --for=condition=ready pod -l app=uhambo-ai-engine --timeout=300s
```

### Debugging

```bash
# Get all events
kubectl get events --sort-by='.lastTimestamp'

# Get pod events
kubectl describe pod <pod-name> | grep Events

# Check resource constraints
kubectl top nodes
kubectl describe nodes

# Check persistent volumes
kubectl get pv
kubectl get pvc
```

## Configuration Commands

### Environment Variables

```bash
# List all environment variables in config
python -c "from app.config import settings; print('\n'.join([f'{k}={v}' for k,v in settings.dict().items()]))"

# Check specific setting
python -c "from app.config import settings; print(f'CORS: {settings.allowed_origins_list}')"

# Validate configuration
python -c "from app.config import settings; print('✅ Configuration valid')" || echo "❌ Configuration error"
```

### Secrets

```bash
# Generate secure secret
python -c "from app.core.security import SecretsManager; print(SecretsManager.generate_secure_secret())"

# Validate secret strength
python -c "
from app.core.security import SecretsManager
secret = input('Enter secret: ')
is_strong = SecretsManager.validate_secret_strength(secret)
print(f'Secure: {is_strong}')
"

# Mask secret for logging
python -c "
from app.core.security import SecretsManager
secret = 'sk-proj-1234567890abcdefghijklmnop'
masked = SecretsManager.mask_secret(secret)
print(f'Original: {secret}')
print(f'Masked:   {masked}')
"
```

## Production Operations

### Health Monitoring

```bash
# Quick health check
curl -s http://localhost:8000/api/health/live

# Detailed health check with component status
curl -s http://localhost:8000/api/health/detailed | jq '.components'

# Monitor provider status
curl -s http://localhost:8000/api/health/detailed | jq '.components.ai_providers'

# Check database connectivity
curl -s http://localhost:8000/api/health/detailed | jq '.components.database'
```

### Performance Monitoring

```bash
# Monitor response times
tail logs/ai_engine.log | jq 'select(.duration_ms) | {path, method, status_code, duration_ms}' | tail -20

# Track error rate
ERROR_COUNT=$(tail logs/ai_engine.log | jq 'select(.level=="ERROR")' | wc -l)
TOTAL_COUNT=$(tail logs/ai_engine.log | jq '.' | wc -l)
echo "Error rate: $(echo "scale=2; $ERROR_COUNT * 100 / $TOTAL_COUNT" | bc)%"

# Monitor rate limiting
tail logs/ai_engine.log | jq 'select(.status_code==429)' | wc -l
```

### Troubleshooting

```bash
# Check if service is running
curl -f http://localhost:8000/api/health/live && echo "✅ Service is running" || echo "❌ Service is down"

# Get recent errors
tail logs/ai_engine_errors.log | jq '.message' | tail -20

# Check specific provider
python -c "
from app.core.health_check import HealthCheckService
import asyncio
service = HealthCheckService()
result = asyncio.run(service._check_openai())
print(f'OpenAI status: {result.get(\"status\")}')
print(f'Error: {result.get(\"error\", \"None\")}')
"

# Monitor specific request
REQUEST_ID='550e8400-e29b-41d4-a716-446655440000'
tail logs/ai_engine.log | jq "select(.request_id==\"$REQUEST_ID\")"
```

## Database Commands

### Azure SQL

```bash
# Test connection
python -c "
import pyodbc
from app.config import settings
try:
    conn = pyodbc.connect(settings.azure_sql_connection_string)
    cursor = conn.cursor()
    cursor.execute('SELECT 1')
    print('✅ Database connected')
    conn.close()
except Exception as e:
    print(f'❌ Connection error: {e}')
"

# Run migration
python -m app.database.migrate

# Check database status
python -c "
from app.core.health_check import HealthCheckService
import asyncio
service = HealthCheckService()
result = asyncio.run(service._check_database())
print(result)
"
```

### SurrealDB

```bash
# Test SurrealDB connection
python -c "
from app.core.health_check import HealthCheckService
import asyncio
service = HealthCheckService()
result = asyncio.run(service._check_surrealdb())
print(result)
"

# Query SurrealDB
python -c "
from surrealdb import Surreal
import asyncio
async def query():
    db = Surreal()
    await db.connect('ws://localhost:8000')
    result = await db.query('SELECT * FROM podcasts')
    print(result)
    await db.close()
asyncio.run(query())
"
```

## Deployment Checklists

### Pre-Deployment (Quick)

```bash
# 1. Check configuration
python -c "from app.config import settings; print(f'✅ {settings.environment}')" || exit 1

# 2. Build Docker image
docker build -f Dockerfile -t uhambo-ai-engine:1.0.0 . || exit 1

# 3. Test locally
docker run --env-file .env -p 8000:8000 uhambo-ai-engine:1.0.0 &
sleep 5
curl -f http://localhost:8000/api/health/live || exit 1

# 4. All checks passed
echo "✅ Ready for deployment"
```

### Post-Deployment (Quick)

```bash
# 1. Check service is running
curl -f http://localhost:8000/api/health/live || exit 1

# 2. Check all components
curl -s http://localhost:8000/api/health/detailed | jq '.status' | grep -q "healthy" || exit 1

# 3. Check no recent errors
ERRORS=$(tail logs/ai_engine_errors.log | wc -l)
if [ $ERRORS -gt 0 ]; then echo "⚠️  Found errors"; tail logs/ai_engine_errors.log; fi

# 4. Service is healthy
echo "✅ Service is healthy and ready"
```

## Useful Aliases

Add to your `.bashrc` or `.zshrc`:

```bash
# AI Engine commands
alias ai-start="python -m uvicorn main:app --reload"
alias ai-logs="tail -f logs/ai_engine.log | jq '.'"
alias ai-errors="tail -f logs/ai_engine_errors.log | jq '.'"
alias ai-health="curl -s http://localhost:8000/api/health/detailed | jq '.'"
alias ai-config="python -c \"from app.config import settings; print(f'Env: {settings.environment}, Debug: {settings.debug}')\""

# Docker commands
alias docker-build="docker build -f Dockerfile -t uhambo-ai-engine:latest ."
alias docker-run="docker run -d --env-file .env -p 8000:8000 uhambo-ai-engine:latest"
alias docker-logs="docker logs -f \$(docker ps -q | head -1)"
alias docker-clean="docker system prune -f"

# Kubernetes commands
alias k-deploy="kubectl apply -f k8s/deployment.yaml"
alias k-logs="kubectl logs -f -l app=uhambo-ai-engine"
alias k-pods="kubectl get pods -l app=uhambo-ai-engine"
alias k-status="kubectl rollout status deployment/uhambo-ai-engine"
```

## Environment Variables Quick Reference

```
# Server
ENV                             development/staging/production
DEBUG                           false (production) / true (dev)
SECRET_KEY                      Generated via SecretsManager
ALLOWED_ORIGINS                 https://yourdomain.com,...

# Database
AZURE_SQL_CONNECTION_STRING     Server=tcp:...
SURREALDB_URL                   ws://localhost:8000

# AI Providers
OPENAI_API_KEY                  sk-...
ANTHROPIC_API_KEY               sk-ant-...
GOOGLE_API_KEY                  ...
GROQ_API_KEY                    gsk-...

# Audio
ELEVENLABS_API_KEY              ...

# Storage
AZURE_STORAGE_CONNECTION_STRING DefaultEndpointsProtocol=https;...

# Logging
LOG_LEVEL                       DEBUG/INFO/WARNING/ERROR/CRITICAL
LOG_FORMAT                      json/text

# Rate Limiting
RATE_LIMIT_ENABLED              true
RATE_LIMIT_REQUESTS_PER_MINUTE  60
```

---

For detailed documentation, see:

- [PRODUCTION_READY.md](PRODUCTION_READY.md) - Overview
- [PRODUCTION_DEPLOYMENT.md](PRODUCTION_DEPLOYMENT.md) - Full deployment guide
- [PRODUCTION_VERIFICATION_CHECKLIST.md](PRODUCTION_VERIFICATION_CHECKLIST.md) - Verification steps
