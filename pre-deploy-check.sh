# Quick deployment checklist script
# Run this before deploying to verify everything is ready

#!/bin/bash

echo "🔍 Uhambo Pre-Deployment Checklist"
echo "=================================="
echo ""

# Check 1: Environment file
echo -n "✓ .env.production exists: "
if [ -f .env.production ]; then
    echo "✅"
else
    echo "❌ MISSING - Create from .env.production.template"
    exit 1
fi

# Check 2: Required environment variables
echo -n "✓ MSSQL_SA_PASSWORD set: "
if grep -q "^MSSQL_SA_PASSWORD=" .env.production && ! grep -q "MSSQL_SA_PASSWORD=YourSecure"; then
    echo "✅"
else
    echo "❌ NOT CONFIGURED"
fi

echo -n "✓ JWT_SECRET set: "
if grep -q "^JWT_SECRET=" .env.production && ! grep -q "JWT_SECRET=your-super"; then
    echo "✅"
else
    echo "❌ NOT CONFIGURED"
fi

echo -n "✓ AZURE_OPENAI_API_KEY set: "
if grep -q "^AZURE_OPENAI_API_KEY=" .env.production && ! grep -q "AZURE_OPENAI_API_KEY=your"; then
    echo "✅"
else
    echo "⚠️  Optional (features may be limited)"
fi

# Check 3: Docker availability
echo -n "✓ Docker installed: "
if command -v docker &> /dev/null; then
    echo "✅"
else
    echo "❌ Docker not found"
    exit 1
fi

echo -n "✓ Docker Compose installed: "
if command -v docker-compose &> /dev/null; then
    echo "✅"
else
    echo "❌ Docker Compose not found"
    exit 1
fi

# Check 4: Required files
echo -n "✓ docker-compose.prod.yml exists: "
[ -f docker-compose.prod.yml ] && echo "✅" || echo "❌"

echo -n "✓ nginx.prod.conf exists: "
[ -f nginx.prod.conf ] && echo "✅" || echo "❌"

echo -n "✓ deploy.sh exists: "
[ -f deploy.sh ] && echo "✅" || echo "❌"

# Check 5: Docker images status
echo ""
echo "📦 Docker Images Status:"
echo -n "  ai-engine build: "
docker images | grep -q "uhambo-ai-engine" && echo "✅" || echo "⏳ (will build)"

echo -n "  backend build: "
docker images | grep -q "uhambo-backend" && echo "✅" || echo "⏳ (will build)"

# Check 6: Port availability
echo ""
echo "🔌 Port Availability (required for deployment):"
echo -n "  Port 80 (HTTP): "
lsof -i :80 &> /dev/null && echo "⚠️  IN USE" || echo "✅ Available"

echo -n "  Port 443 (HTTPS): "
lsof -i :443 &> /dev/null && echo "⚠️  IN USE" || echo "✅ Available"

echo -n "  Port 1433 (SQL): "
lsof -i :1433 &> /dev/null && echo "⚠️  IN USE" || echo "✅ Available"

echo -n "  Port 7071 (Backend): "
lsof -i :7071 &> /dev/null && echo "⚠️  IN USE" || echo "✅ Available"

echo -n "  Port 8000 (AI-Engine): "
lsof -i :8000 &> /dev/null && echo "⚠️  IN USE" || echo "✅ Available"

# Check 7: System resources
echo ""
echo "💾 System Resources:"
echo -n "  Available RAM: "
free -h | awk 'NR==2{print $7}'

echo -n "  Disk Space: "
df -h / | awk 'NR==2{print "Total: " $2 ", Available: " $4}'

echo ""
echo "✅ Pre-deployment checklist complete!"
echo ""
echo "🚀 Next step: ./deploy.sh"
