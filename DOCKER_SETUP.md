# Docker Setup for Uhambo

## Quick Start

### 1. **Build and Run All Services**

```bash
# Using environment file
docker-compose --env-file .env.docker up --build

# Or with defaults
docker-compose up --build
```

### 2. **Services Available**

- **Frontend**: http://localhost (or http://localhost:3000 for dev)
- **Backend API**: http://localhost:7071/api
- **Database**: localhost:1433 (SQL Server)
- **Azure Storage Emulator**: localhost:10000-10002

### 3. **Stop Services**

```bash
docker-compose down
```

---

## Detailed Setup

### **Prerequisites**

- Docker Desktop installed
- Docker Compose (included with Docker Desktop)

### **Environment Variables**

Copy `.env.docker` and customize:

```bash
cp .env.docker .env
```

Key variables:

- `MSSQL_SA_PASSWORD` - Database admin password
- `AZURE_SPEECH_KEY` - Real Azure Speech Services key (get from Azure Portal)
- `AZURE_OPENAI_API_KEY` - Real Azure OpenAI key (get from Azure Portal)

### **Database Initialization**

The database schema is automatically initialized from `azure-functions/src/database/schema.sql` on first run.

To manually initialize:

```bash
docker-compose exec mssql /opt/mssql-tools/bin/sqlcmd -S localhost -U sa -P Uhambo@2024Secure -i /docker-entrypoint-initdb.d/schema.sql
```

### **View Logs**

```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f backend
docker-compose logs -f frontend
docker-compose logs -f mssql
```

### **Access Database**

Using Azure Data Studio or SQL Server Management Studio:

- **Server**: localhost,1433
- **Username**: sa
- **Password**: Uhambo@2024Secure

Or via command line:

```bash
docker-compose exec mssql /opt/mssql-tools/bin/sqlcmd -S localhost -U sa -P Uhambo@2024Secure
```

### **Local File Volumes**

Backend code is mounted for live reloading:

```yaml
volumes:
  - ./azure-functions/src:/app/azure-functions/src
```

Restart backend to apply changes:

```bash
docker-compose restart backend
```

---

## Production Deployment

### **Build Images for Azure Container Registry**

```bash
# Set variables
$registry = "yourregistry.azurecr.io"
$tag = "v1.0.0"

# Build and push backend
docker build -f Dockerfile.backend -t $registry/uhambo-backend:$tag .
docker push $registry/uhambo-backend:$tag

# Build and push frontend
docker build -f Dockerfile.frontend -t $registry/uhambo-frontend:$tag .
docker push $registry/uhambo-frontend:$tag
```

### **Deploy to Azure Container Instances**

```bash
az container create \
  --resource-group myResourceGroup \
  --name uhambo-backend \
  --image yourregistry.azurecr.io/uhambo-backend:v1.0.0 \
  --environment-variables \
    AZURE_SQL_CONNECTION_STRING="your-connection-string" \
    AZURE_OPENAI_API_KEY="your-key" \
  --ports 80
```

---

## Troubleshooting

### **SQL Server Connection Fails**

```bash
# Check if container is running
docker-compose ps

# Check logs
docker-compose logs mssql

# Restart database
docker-compose restart mssql
```

### **Backend Won't Start**

```bash
# Check logs
docker-compose logs backend

# Rebuild
docker-compose build --no-cache backend
```

### **Frontend Not Loading**

```bash
# Check nginx logs
docker-compose logs frontend

# Try health check
curl http://localhost/health
```

### **Port Already in Use**

Change ports in `docker-compose.yml`:

```yaml
ports:
  - "8080:80" # Frontend on 8080
  - "7072:7071" # Backend on 7072
```

---

## Best Practices

1. **Use `.env` file** for secrets, never commit to git
2. **Mount volumes** for code during development (auto-reload)
3. **Use separate compose files** for production
4. **Set resource limits** for containers
5. **Add health checks** to ensure service stability
6. **Use image tags** for version control (v1.0.0, not latest)

---

## Architecture

```
┌─────────────────────────────────────────────────┐
│          Docker Network (uhambo-network)        │
├────────────────┬──────────────┬────────────────┤
│                │              │                │
│  ┌──────────┐  │ ┌──────────┐ │ ┌────────────┐ │
│  │ Frontend │  │ │ Backend  │ │ │  Database  │ │
│  │ (nginx)  │──┼─│ (Azure   │ │ │  (MSSQL)   │ │
│  │ Port 80  │  │ │ Functions)  │ │ Port 1433  │ │
│  └────────┬─┘  │ │Port 7071 │ │ └────────────┘ │
│           │    │ └────┬────┘ │                │
│           │    │      │      │                │
│           │    │  ┌───┴──────┴──────────────┐ │
│           │    │  │   Azure Storage Emu    │ │
│           │    │  │   (Azurite)            │ │
│           │    │  │   Ports 10000-10002    │ │
│           │    │  └────────────────────────┘ │
└────────────────┴──────────────┴────────────────┘
```

---

## Next Steps

1. Configure Azure credentials in `.env`
2. Run: `docker-compose up --build`
3. Open http://localhost
4. Test API at http://localhost:7071/api
