#!/bin/bash
# Uhambo Deployment Script for Hostinger VPS
# Usage: chmod +x deploy.sh && ./deploy.sh

set -e

echo "🚀 Starting Uhambo deployment to Hostinger..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if .env.production exists
if [ ! -f .env.production ]; then
    echo -e "${RED}❌ Error: .env.production not found!${NC}"
    echo "Create .env.production from .env.production.template:"
    echo "  cp .env.production.template .env.production"
    echo "  # Edit .env.production with your actual values"
    exit 1
fi

echo -e "${YELLOW}📋 Step 1: Pulling latest code...${NC}"
git pull origin main || echo "Not a git repository, skipping pull"

echo -e "${YELLOW}📋 Step 2: Building Docker images...${NC}"
docker-compose -f docker-compose.prod.yml build --no-cache

echo -e "${YELLOW}📋 Step 3: Creating SSL directories...${NC}"
mkdir -p certbot/conf certbot/www

echo -e "${YELLOW}📋 Step 4: Starting Docker containers...${NC}"
docker-compose -f docker-compose.prod.yml up -d

echo -e "${YELLOW}⏳ Waiting for services to stabilize...${NC}"
sleep 15

echo -e "${YELLOW}📋 Step 5: Setting up SSL certificates (Let's Encrypt)...${NC}"
if [ ! -f "certbot/conf/live/uhambo.io/fullchain.pem" ]; then
    echo "First-time SSL setup, requesting certificate..."
    docker-compose -f docker-compose.prod.yml run --rm certbot certonly \
        --webroot -w /var/www/certbot \
        -d uhambo.io -d www.uhambo.io \
        --agree-tos --no-eff-email --email admin@uhambo.io || echo "⚠️ SSL setup may need manual verification"
    
    # Reload nginx after certificate is obtained
    docker-compose -f docker-compose.prod.yml exec -T nginx nginx -s reload || true
else
    echo "✅ SSL certificates already exist"
fi

echo -e "${YELLOW}⏳ Waiting for services to be healthy...${NC}"
sleep 10

# Health checks
echo -e "${YELLOW}📋 Step 6: Checking service health...${NC}"

if curl -sf http://localhost:7071/api/health > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Azure Functions Backend is healthy${NC}"
else
    echo -e "${YELLOW}⚠️  Azure Functions Backend not responding yet (may still be starting)${NC}"
fi

if curl -sf http://localhost:8000/health > /dev/null 2>&1; then
    echo -e "${GREEN}✅ AI Engine is healthy${NC}"
else
    echo -e "${YELLOW}⚠️  AI Engine not responding yet (may still be starting)${NC}"
fi

if curl -sf http://localhost:80/health > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Nginx Proxy is healthy${NC}"
else
    echo -e "${YELLOW}⚠️  Nginx Proxy might not be ready yet (this is normal on first deploy)${NC}"
fi

echo -e "${YELLOW}📋 Step 7: Displaying service status...${NC}"
docker-compose -f docker-compose.prod.yml ps

echo ""
echo -e "${GREEN}✅ Deployment complete!${NC}"
echo ""
echo "📝 Next steps:"
echo "1. Verify DNS is pointing to this server"
echo "2. Check SSL status: curl -I https://uhambo.io"
echo "3. View logs: docker-compose -f docker-compose.prod.yml logs -f"
echo ""
echo "🌐 Your app is live at: https://uhambo.io"
