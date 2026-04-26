# Production Deployment Guide

## Overview

This guide covers deploying the Uhambo AI Engine to production with enterprise-grade security, monitoring, and reliability.

## Pre-Deployment Checklist

### Configuration & Secrets Management

- [ ] Generate secure `SECRET_KEY`:

  ```bash
  python -c "from app.core.security import SecretsManager; print(SecretsManager.generate_secure_secret())"
  ```

- [ ] Configure environment variables in `.env.production`:
  - OpenAI API key: `OPENAI_API_KEY`
  - Anthropic API key: `ANTHROPIC_API_KEY`
  - Google API key: `GOOGLE_API_KEY`
  - Groq API key: `GROQ_API_KEY`
  - ElevenLabs API key: `ELEVENLABS_API_KEY`
  - Azure SQL connection string: `AZURE_SQL_CONNECTION_STRING`
  - Azure Storage connection string: `AZURE_STORAGE_CONNECTION_STRING`
  - SurrealDB credentials: `SURREALDB_URL`, `SURREALDB_USER`, `SURREALDB_PASS`

- [ ] Restrict CORS origins:

  ```
  ALLOWED_ORIGINS=https://yourdomain.com,https://app.yourdomain.com
  ```

- [ ] Set environment to production:
  ```
  ENV=production
  DEBUG=false
  ```

### Security Hardening

- [ ] Enable API key authentication (optional but recommended):

  ```
  API_KEY_ENABLED=true
  ```

- [ ] Enable rate limiting:

  ```
  RATE_LIMIT_ENABLED=true
  RATE_LIMIT_REQUESTS_PER_MINUTE=60
  ```

- [ ] Review and update security headers in `app/core/middleware.py`:
  - HSTS max-age (currently 31536000 seconds = 1 year)
  - Content-Security-Policy directives
  - X-Frame-Options settings

### Database Setup

- [ ] Create Azure SQL Database:

  ```bash
  # Run migration script
  python -m app.database.migrate
  ```

- [ ] Setup SurrealDB:

  ```bash
  # Run SurrealDB container
  docker run -d -p 8000:8000 surrealdb/surrealdb:latest start --log full
  ```

- [ ] Verify database connectivity:
  ```bash
  curl http://localhost:8000/api/health/detailed
  ```

### Docker Build & Registry

- [ ] Build production image:

  ```bash
  docker build -f Dockerfile -t uhambo-ai-engine:1.0.0 .
  ```

- [ ] Push to container registry:
  ```bash
  docker tag uhambo-ai-engine:1.0.0 your-registry/uhambo-ai-engine:1.0.0
  docker push your-registry/uhambo-ai-engine:1.0.0
  ```

## Deployment Architecture

### Recommended Infrastructure

```
┌─────────────────────────────────────────────────────┐
│                   Azure Load Balancer               │
└──────────────┬──────────────────────────────────────┘
               │
┌──────────────┴──────────────────────────────────────┐
│            Azure Container Instances                │
│  (or AKS for higher scale)                          │
│                                                      │
│  ┌─────────────────────────────────────────────┐   │
│  │  Uhambo AI Engine Container (Port 8000)    │   │
│  │  ✓ Structured logging (JSON)                │   │
│  │  ✓ Health checks (liveness/readiness)       │   │
│  │  ✓ Error handling middleware                │   │
│  │  ✓ Request logging & tracing                │   │
│  └─────────────────────────────────────────────┘   │
└──────────────┬──────────────────────────────────────┘
               │
    ┌──────────┼──────────┐
    │          │          │
    ▼          ▼          ▼
  ┌──┐      ┌──┐      ┌──┐
  │SQL│      │Surreal  │Blob
  │DB │      │DB       │Storage
  └──┘      └──┘      └──┘
```

### Kubernetes Deployment Example

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: uhambo-ai-engine
  namespace: default
spec:
  replicas: 3
  selector:
    matchLabels:
      app: uhambo-ai-engine
  template:
    metadata:
      labels:
        app: uhambo-ai-engine
    spec:
      containers:
        - name: api
          image: your-registry/uhambo-ai-engine:1.0.0
          ports:
            - containerPort: 8000
              name: http
              protocol: TCP

          # Environment configuration
          envFrom:
            - configMapRef:
                name: uhambo-config
            - secretRef:
                name: uhambo-secrets

          # Resource limits
          resources:
            requests:
              memory: "512Mi"
              cpu: "500m"
            limits:
              memory: "1Gi"
              cpu: "1000m"

          # Health probes
          livenessProbe:
            httpGet:
              path: /api/health/live
              port: 8000
            initialDelaySeconds: 10
            periodSeconds: 10
            timeoutSeconds: 5
            failureThreshold: 3

          readinessProbe:
            httpGet:
              path: /api/health/ready
              port: 8000
            initialDelaySeconds: 5
            periodSeconds: 5
            timeoutSeconds: 5
            failureThreshold: 3

          # Graceful shutdown
          lifecycle:
            preStop:
              exec:
                command: ["/bin/sh", "-c", "sleep 15"]

---
apiVersion: v1
kind: Service
metadata:
  name: uhambo-ai-engine
spec:
  selector:
    app: uhambo-ai-engine
  ports:
    - protocol: TCP
      port: 80
      targetPort: 8000
  type: LoadBalancer
```

## Monitoring & Observability

### Logging

All requests and errors are logged in structured JSON format:

```bash
# View logs
docker logs <container-id> | jq '.'

# Filter by level
docker logs <container-id> | jq 'select(.level=="ERROR")'

# Filter by module
docker logs <container-id> | jq 'select(.module=="podcast_service")'
```

### Health Checks

```bash
# Quick liveness check (Kubernetes)
curl http://localhost:8000/api/health/live

# Readiness check (before routing traffic)
curl http://localhost:8000/api/health/ready

# Detailed health check (diagnostics)
curl http://localhost:8000/api/health/detailed | jq '.'
```

### Metrics to Monitor

1. **Response Times**
   - Target: p99 < 2 seconds
   - Alert: p99 > 5 seconds

2. **Error Rate**
   - Target: < 0.1%
   - Alert: > 1%

3. **AI Provider Health**
   - Monitor each provider's connectivity
   - Set alerts for provider unavailability

4. **Database Connections**
   - Current pool size
   - Connection wait time
   - Alert on exhaustion

5. **Memory Usage**
   - Target: < 800MB
   - Alert: > 900MB

### Azure Application Insights Integration

```python
# In main.py
from azure.monitor.opentelemetry import configure_azure_monitor
from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor

configure_azure_monitor(
    connection_string=os.getenv("APPLICATIONINSIGHTS_CONNECTION_STRING")
)
FastAPIInstrumentor().instrument_app(app)
```

## Security Hardening

### Network Security

- [ ] Enable HTTPS only (use Azure Application Gateway with SSL)
- [ ] Configure WAF (Web Application Firewall)
- [ ] Use Azure DDoS Protection
- [ ] Restrict inbound IPs to necessary services

### API Security

- [ ] Implement API key authentication for production
- [ ] Use Azure API Management for rate limiting and throttling
- [ ] Enable request signing for webhook verification

### Data Security

- [ ] Enable Azure SQL Transparent Data Encryption (TDE)
- [ ] Enable Azure Storage encryption at rest
- [ ] Use Azure Key Vault for secrets management
- [ ] Rotate API keys regularly (recommend: monthly)

### Access Control

- [ ] Use Azure AD for authentication
- [ ] Implement role-based access control (RBAC)
- [ ] Enable audit logging for all API calls
- [ ] Restrict container registry access

## Performance Optimization

### Caching Strategy

```python
# Health checks are cached for 30 seconds
# Configure in app/core/health_check.py
self.cache_timeout = 30  # seconds
```

### Database Connection Pooling

```
SQL_POOL_SIZE=20          # Base pool size
SQL_MAX_OVERFLOW=10       # Additional connections under load
SQL_POOL_RECYCLE=3600    # Recycle connections after 1 hour
```

### Request Timeout Configuration

```
OPENAI_TIMEOUT=30        # API call timeout
ELEVENLABS_TIMEOUT=30    # TTS generation timeout
DEFAULT_TIMEOUT=30       # Default for all requests
```

## Scaling Considerations

### Horizontal Scaling

1. **Multiple Replicas**
   - Deploy 3+ instances for high availability
   - Use load balancer to distribute traffic

2. **Database Connection Pooling**
   - Increase `SQL_POOL_SIZE` for more concurrent connections
   - Monitor connection exhaustion

3. **Rate Limiting**
   - Consider Redis-based rate limiting for distributed systems
   - Current in-memory implementation works for single/few instances

### Vertical Scaling

- Increase CPU and memory limits in Kubernetes
- Monitor resource utilization
- Consider reserved instances for cost savings

## Disaster Recovery

### Backup Strategy

- [ ] Daily backups of Azure SQL Database
- [ ] SurrealDB data replication
- [ ] Blob Storage redundancy (geo-redundant storage)

### Failover Plan

1. **Database Failover**
   - Use Azure SQL Failover Groups
   - Automatic failover to secondary region

2. **Service Failover**
   - Multiple container instances across availability zones
   - Load balancer routes traffic to healthy instances

3. **Recovery Procedure**
   ```bash
   # Rollback to previous image version
   docker run -d \
     -e ENV=production \
     --env-file .env.production \
     your-registry/uhambo-ai-engine:1.0.0-previous
   ```

## Troubleshooting

### Service Not Responding

1. Check health endpoint:

   ```bash
   curl http://localhost:8000/api/health/live
   ```

2. Check logs:

   ```bash
   docker logs <container-id> | jq 'select(.level=="ERROR")'
   ```

3. Verify environment variables:
   ```bash
   docker inspect <container-id> | jq '.Config.Env'
   ```

### High Response Times

1. Check database connections:
   - Monitor connection pool usage
   - Check for slow queries

2. Check AI provider timeouts:
   - Verify API key validity
   - Check rate limits

3. Check container resources:
   - CPU usage
   - Memory usage

### High Error Rate

1. Check AI provider status:

   ```bash
   curl http://localhost:8000/api/health/detailed | jq '.components.ai_providers'
   ```

2. Check database connectivity:

   ```bash
   curl http://localhost:8000/api/health/detailed | jq '.components.database'
   ```

3. Review error logs:
   ```bash
   docker logs <container-id> | jq 'select(.level=="ERROR")' | tail -50
   ```

## Maintenance

### Regular Tasks

- **Weekly**: Review error logs and performance metrics
- **Monthly**: Rotate API keys, review security logs
- **Quarterly**: Update dependencies, security patches
- **Annually**: Full security audit, disaster recovery drill

### Updating the Service

1. Build new image:

   ```bash
   docker build -f Dockerfile -t your-registry/uhambo-ai-engine:1.0.1 .
   ```

2. Push to registry:

   ```bash
   docker push your-registry/uhambo-ai-engine:1.0.1
   ```

3. Update deployment (Kubernetes):

   ```bash
   kubectl set image deployment/uhambo-ai-engine \
     api=your-registry/uhambo-ai-engine:1.0.1
   ```

4. Monitor rollout:
   ```bash
   kubectl rollout status deployment/uhambo-ai-engine
   ```

## Support & Escalation

### Alert Escalation Policy

- **Critical (Database down)**: Page on-call engineer immediately
- **High (Error rate > 5%)**: Alert team, page if > 10 minutes
- **Medium (Response time degradation)**: Daily digest
- **Low (Info logs)**: Weekly summary

### Incident Response

1. Detect: Health checks and monitoring alerts
2. Notify: PagerDuty/alerting system
3. Diagnose: Review logs, check components
4. Remediate: Restart container, scale up, rollback
5. Post-mortem: Document root cause, prevent recurrence

## Cost Optimization

1. Use reserved instances for predictable workloads
2. Auto-scale based on CPU/memory metrics
3. Use spot instances for non-critical components
4. Monitor and optimize database queries
5. Clean up unused storage regularly

---

For additional information, see:

- [README.md](README.md) - Project overview
- [IMPLEMENTATION_SUMMARY.md](IMPLEMENTATION_SUMMARY.md) - Architecture details
- [config.py](app/config.py) - Configuration reference
