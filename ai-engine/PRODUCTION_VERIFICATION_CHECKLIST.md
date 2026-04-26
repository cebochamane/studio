# Production Deployment Verification Checklist

## Pre-Deployment Verification

### ✅ Code Quality & Security

- [ ] Review `.gitignore` to ensure secrets are not committed:

  ```bash
  git check-ignore -v .env .env.production logs/
  ```

- [ ] Verify no hardcoded secrets in code:

  ```bash
  grep -r "sk-" . --include="*.py" --include="*.env"
  grep -r "AKIA" . --include="*.py" --include="*.env"
  ```

- [ ] Check debug mode is false in production config:
  ```bash
  grep "DEBUG=false" .env.production
  ```

### ✅ Dependencies

- [ ] Verify all requirements are pinned to specific versions:

  ```bash
  pip install -r requirements.txt
  pip list | grep -E "fastapi|pydantic|python-json-logger"
  ```

- [ ] Check for vulnerable packages:

  ```bash
  pip install safety
  safety check --file requirements.txt
  ```

- [ ] Verify new dependencies installed:
  ```python
  python -c "from app.core.logging import setup_logging; from app.core.exceptions import UhamboException; print('✅ All imports successful')"
  ```

### ✅ Configuration

- [ ] Generate secure secret key:

  ```bash
  python -c "from app.core.security import SecretsManager; print('SECRET_KEY=' + SecretsManager.generate_secure_secret())"
  ```

- [ ] Copy to production config:

  ```bash
  # Add output to .env.production
  ```

- [ ] Verify all required environment variables:

  ```bash
  python -c "from app.config import settings; print('✅ Configuration loaded successfully')"
  ```

- [ ] Check CORS origins are restricted:
  ```bash
  grep "ALLOWED_ORIGINS" .env.production | grep -v "localhost"
  ```

## Local Testing

### ✅ Service Startup

- [ ] Start application without errors:

  ```bash
  python -m uvicorn main:app --reload
  ```

- [ ] Verify startup logs appear:

  ```
  INFO: Uvicorn running on http://0.0.0.0:8000
  INFO: 🚀 Uhambo AI Engine starting
  INFO: ✅ Database initialized successfully
  ```

- [ ] Check logs directory is created:
  ```bash
  ls -la logs/
  ```

### ✅ Health Endpoints

- [ ] Test liveness probe:

  ```bash
  curl -s http://localhost:8000/api/health/live | jq '.'
  # Expected: {"status": "alive", ...}
  ```

- [ ] Test readiness probe:

  ```bash
  curl -s http://localhost:8000/api/health/ready | jq '.'
  # Expected: {"status": "ready"} or {"status": "not_ready"}
  ```

- [ ] Test detailed health check:

  ```bash
  curl -s http://localhost:8000/api/health/detailed | jq '.components'
  # Verify all components listed
  ```

- [ ] Test main health endpoint:
  ```bash
  curl -s http://localhost:8000/api/health | jq '.status'
  ```

### ✅ Error Handling

- [ ] Test error response format:

  ```bash
  curl -s -X POST http://localhost:8000/api/chat \
    -H "Content-Type: application/json" \
    -d '{"invalid": "payload"}' | jq '.error'
  # Expected: error_code, message, request_id, details
  ```

- [ ] Test not found error:

  ```bash
  curl -s http://localhost:8000/api/podcasts/nonexistent | jq '.'
  # Expected: 404 with NOT_FOUND error code
  ```

- [ ] Verify request_id is returned:
  ```bash
  curl -s -i http://localhost:8000/api/health | grep "X-Request-ID"
  # Should see X-Request-ID header
  ```

### ✅ Logging

- [ ] Check JSON log format:

  ```bash
  tail -5 logs/ai_engine.log | jq '.'
  # Each line should be valid JSON
  ```

- [ ] Verify error logs go to error file:

  ```bash
  # Trigger an error and check:
  tail logs/ai_engine_errors.log | jq 'select(.level=="ERROR")'
  ```

- [ ] Test request_id in logs:
  ```bash
  curl http://localhost:8000/api/health
  # Check logs for request_id
  tail logs/ai_engine.log | jq '.request_id'
  ```

### ✅ Security Headers

- [ ] Check security headers are present:

  ```bash
  curl -s -i http://localhost:8000/api/health | grep -E "X-Content-Type|X-Frame|HSTS"
  # Should see security headers
  ```

- [ ] Verify HSTS header:

  ```bash
  curl -s -i http://localhost:8000/api/health | grep "Strict-Transport"
  # Expected: max-age=31536000
  ```

- [ ] Test CORS headers:
  ```bash
  curl -s -i -H "Origin: https://example.com" \
    http://localhost:8000/api/health | grep "Access-Control"
  ```

### ✅ Rate Limiting

- [ ] Test rate limit threshold:
  ```bash
  for i in {1..65}; do curl -s http://localhost:8000/api/health; done
  # After 60 requests, should return 429 Too Many Requests
  ```

## Docker Testing

### ✅ Image Build

- [ ] Build Docker image:

  ```bash
  docker build -f Dockerfile -t uhambo-ai-engine:test .
  ```

- [ ] Verify build completes without errors:

  ```bash
  # Should see "Successfully tagged uhambo-ai-engine:test"
  ```

- [ ] Check image size (should be optimized):
  ```bash
  docker images | grep uhambo-ai-engine
  # Should be < 500MB
  ```

### ✅ Container Startup

- [ ] Run container:

  ```bash
  docker run -d \
    --name test-ai-engine \
    --env-file .env.production \
    -p 8000:8000 \
    uhambo-ai-engine:test
  ```

- [ ] Verify container is running:

  ```bash
  docker ps | grep test-ai-engine
  ```

- [ ] Check container logs:

  ```bash
  docker logs test-ai-engine | head -20
  # Should show startup messages
  ```

- [ ] Test health from outside container:
  ```bash
  curl -s http://localhost:8000/api/health/live | jq '.'
  ```

### ✅ Health Check Endpoint

- [ ] Verify healthcheck is configured:

  ```bash
  docker inspect test-ai-engine | jq '.Config.Healthcheck'
  # Should see HEALTHCHECK command
  ```

- [ ] Wait for healthcheck to pass:

  ```bash
  docker ps | grep test-ai-engine | grep healthy
  ```

- [ ] Check health status:
  ```bash
  docker inspect test-ai-engine | jq '.State.Health'
  ```

### ✅ Container Logs

- [ ] Verify JSON logs in container:

  ```bash
  docker exec test-ai-engine tail logs/ai_engine.log | head -1 | jq '.'
  # Should be valid JSON
  ```

- [ ] Test error logging in container:
  ```bash
  curl -s http://localhost:8000/api/podcasts/invalid | jq '.error.code'
  docker exec test-ai-engine tail logs/ai_engine_errors.log | jq 'select(.error_code)'
  ```

### ✅ Container Security

- [ ] Verify non-root user:

  ```bash
  docker exec test-ai-engine whoami
  # Should output: appuser (not root)
  ```

- [ ] Check file permissions:
  ```bash
  docker exec test-ai-engine ls -la | grep logs
  # appuser should own logs directory
  ```

### ✅ Container Cleanup

- [ ] Stop and remove test container:
  ```bash
  docker stop test-ai-engine
  docker rm test-ai-engine
  ```

## Production Environment Verification

### ✅ Azure Resources

- [ ] Azure SQL Database connectivity:

  ```bash
  # Configure connection string and test
  python -c "
  from app.core.health_check import HealthCheckService
  import asyncio
  service = HealthCheckService()
  result = asyncio.run(service._check_database())
  print(f'Database status: {result.get(\"status\")}')"
  ```

- [ ] Azure Storage connectivity:

  ```bash
  # Test blob container access
  python -c "
  from azure.storage.blob import BlobServiceClient
  from app.config import settings
  client = BlobServiceClient.from_connection_string(
      settings.azure_storage_connection_string
  )
  containers = list(client.list_containers())
  print(f'✅ Found {len(containers)} containers')"
  ```

- [ ] SurrealDB connectivity:
  ```bash
  python -c "
  from app.core.health_check import HealthCheckService
  import asyncio
  service = HealthCheckService()
  result = asyncio.run(service._check_surrealdb())
  print(f'SurrealDB status: {result.get(\"status\")}')"
  ```

### ✅ AI Provider Connectivity

- [ ] OpenAI:

  ```bash
  python -c "
  from app.core.health_check import HealthCheckService
  import asyncio
  service = HealthCheckService()
  result = asyncio.run(service._check_openai())
  print(f'OpenAI status: {result.get(\"status\")}')"
  ```

- [ ] Anthropic:

  ```bash
  python -c "
  from app.core.health_check import HealthCheckService
  import asyncio
  service = HealthCheckService()
  result = asyncio.run(service._check_anthropic())
  print(f'Anthropic status: {result.get(\"status\")}')"
  ```

- [ ] Google:

  ```bash
  python -c "
  from app.core.health_check import HealthCheckService
  import asyncio
  service = HealthCheckService()
  result = asyncio.run(service._check_google())
  print(f'Google status: {result.get(\"status\")}')"
  ```

- [ ] Groq:

  ```bash
  python -c "
  from app.core.health_check import HealthCheckService
  import asyncio
  service = HealthCheckService()
  result = asyncio.run(service._check_groq())
  print(f'Groq status: {result.get(\"status\")}')"
  ```

- [ ] ElevenLabs:
  ```bash
  python -c "
  from app.core.health_check import HealthCheckService
  import asyncio
  service = HealthCheckService()
  result = asyncio.run(service._check_elevenlabs())
  print(f'ElevenLabs status: {result.get(\"status\")}')"
  ```

### ✅ Full Health Check

- [ ] Run comprehensive health check:
  ```bash
  python -c "
  from app.core.health_check import HealthCheckService
  import asyncio
  import json
  service = HealthCheckService()
  result = asyncio.run(service.check_health(force_refresh=True))
  print(json.dumps(result, indent=2))"
  ```

## Kubernetes Deployment Verification

### ✅ Deployment

- [ ] Apply deployment manifest:

  ```bash
  kubectl apply -f k8s/deployment.yaml
  ```

- [ ] Wait for rollout:

  ```bash
  kubectl rollout status deployment/uhambo-ai-engine
  ```

- [ ] Verify replicas:
  ```bash
  kubectl get deployment uhambo-ai-engine
  # Should show 3 replicas ready
  ```

### ✅ Pods

- [ ] Check pod status:

  ```bash
  kubectl get pods -l app=uhambo-ai-engine
  # All pods should be Running
  ```

- [ ] Check pod logs:

  ```bash
  kubectl logs -l app=uhambo-ai-engine --tail=20
  ```

- [ ] Check specific pod:
  ```bash
  kubectl logs <pod-name> | jq 'select(.level=="ERROR")'
  ```

### ✅ Service

- [ ] Verify service is created:

  ```bash
  kubectl get service uhambo-ai-engine
  ```

- [ ] Test service endpoint:
  ```bash
  kubectl port-forward service/uhambo-ai-engine 8000:80
  curl http://localhost:8000/api/health/live
  ```

### ✅ Health Probes

- [ ] Verify liveness probe working:

  ```bash
  kubectl describe pod <pod-name> | grep -A 5 "Liveness"
  ```

- [ ] Verify readiness probe working:
  ```bash
  kubectl describe pod <pod-name> | grep -A 5 "Readiness"
  ```

## Post-Deployment Monitoring

### ✅ Metrics

- [ ] Monitor response times:

  ```bash
  # Check logs for duration_ms
  kubectl logs <pod-name> | jq 'select(.duration_ms > 1000)'
  ```

- [ ] Monitor error rate:

  ```bash
  # Count errors in logs
  kubectl logs <pod-name> | jq 'select(.level=="ERROR")' | wc -l
  ```

- [ ] Check rate limiting:
  ```bash
  # Look for 429 responses
  kubectl logs <pod-name> | jq 'select(.status_code==429)'
  ```

### ✅ Logs

- [ ] Verify structured logging:

  ```bash
  kubectl logs <pod-name> | jq 'keys' | head -1
  # Should show: request_id, level, timestamp, etc.
  ```

- [ ] Check for errors:

  ```bash
  kubectl logs <pod-name> | jq 'select(.level=="ERROR")'
  ```

- [ ] Verify request tracing:
  ```bash
  # All logs should have request_id
  kubectl logs <pod-name> | jq 'select(.request_id==null)'
  # Should return nothing (all have request_id)
  ```

## Final Checklist

- [ ] All environment variables configured
- [ ] Secret key generated and stored securely
- [ ] CORS origins restricted to production domains
- [ ] Debug mode disabled
- [ ] Logging configured to JSON format
- [ ] Health checks return proper status
- [ ] Error responses have error_code and request_id
- [ ] Security headers present in responses
- [ ] Database connectivity verified
- [ ] All AI providers configured and accessible
- [ ] Rate limiting working
- [ ] Docker image builds successfully
- [ ] Container runs without errors
- [ ] Container health check passes
- [ ] Kubernetes deployment successful
- [ ] Service is accessible
- [ ] Pods are healthy and ready
- [ ] Logs are structured and traceable
- [ ] Monitoring alerts are configured

## Rollback Procedure

If issues occur:

```bash
# Local: Restart service
pkill -f "uvicorn main:app"
python -m uvicorn main:app --reload

# Docker: Switch to previous image
docker run -d \
  --env-file .env.production \
  -p 8000:8000 \
  uhambo-ai-engine:1.0.0-previous

# Kubernetes: Rollback deployment
kubectl rollout undo deployment/uhambo-ai-engine
kubectl rollout status deployment/uhambo-ai-engine
```

## Support & Troubleshooting

See [PRODUCTION_DEPLOYMENT.md](PRODUCTION_DEPLOYMENT.md) for:

- Complete troubleshooting guide
- Common issues and solutions
- Performance optimization tips
- Scaling procedures
- Incident response procedures

---

**Verification Status**: Use this checklist before deploying to production.
All items should be checked (✅) before considering the deployment complete.
