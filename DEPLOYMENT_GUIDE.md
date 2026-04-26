# Uhambo Deployment Guide for Hostinger
# Complete step-by-step instructions for deploying to uhambo.io

## 📋 Prerequisites

Before deploying, ensure you have:
- [ ] Hostinger account with VPS or high-performance hosting
- [ ] SSH access to your Hostinger server
- [ ] Docker and Docker Compose installed on the server
- [ ] Domain `uhambo.io` pointed to your Hostinger nameservers
- [ ] All production secrets and API keys

## 🔧 Step 1: Configure DNS on Hostinger

### Update Nameservers
1. Log into your Hostinger account
2. Go to **Domains** → **uhambo.io** → **Nameservers**
3. Set nameservers to:
   - **apollo.dns-parking.com**
   - **athena.dns-parking.com**
4. Wait 24 hours for DNS propagation (check with: `nslookup uhambo.io`)

### Point Domain to Your Server
1. In Hostinger DNS settings, add an **A Record**:
   - Type: A
   - Name: @ (or blank)
   - Value: Your VPS IP address
   - TTL: 3600

2. Add **CNAME Record** for www:
   - Type: CNAME
   - Name: www
   - Value: uhambo.io
   - TTL: 3600

**Verify DNS:**
```bash
nslookup uhambo.io
dig uhambo.io
ping uhambo.io
```

## 🔐 Step 2: Prepare Secrets and Environment

### Generate Security Keys
```bash
# Generate JWT secret (256-bit)
openssl rand -hex 32
# Example output: a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6

# Generate MSSQL password
openssl rand -base64 24
# Example output: A1b2C3d4E5f6G7h8I9j0K1l2M3n4
```

### Create Production Environment File
```bash
# On your local machine:
cp .env.production.template .env.production

# Edit .env.production with:
nano .env.production

# Essential values to update:
MSSQL_SA_PASSWORD=your-generated-password
AZURE_SQL_CONNECTION_STRING=Server=mssql,1433;Initial Catalog=Uhambo;User ID=sa;Password=your-generated-password;Encrypt=false;Connection Timeout=30;
JWT_SECRET=your-generated-jwt-secret
AZURE_SPEECH_KEY=your-azure-speech-key
AZURE_OPENAI_API_KEY=your-azure-openai-key
AZURE_OPENAI_ENDPOINT=https://your-openai-instance.openai.azure.com/
AZURE_STORAGE_CONNECTION_STRING=your-azure-storage-connection-string
```

## 🚀 Step 3: Deploy to Hostinger VPS

### Connect to Your Server
```bash
# SSH into your Hostinger VPS
ssh root@your-vps-ip
# or: ssh admin@your-vps-ip (depending on Hostinger setup)
```

### Clone or Upload Project
```bash
# Option 1: Clone from Git repository
git clone https://github.com/yourusername/uhambo-studio.git
cd uhambo-studio

# Option 2: Upload via SCP
scp -r ./* root@your-vps-ip:/home/uhambo/
cd /home/uhambo
```

### Copy Production Environment File
```bash
# Copy from your local machine to the server
scp .env.production root@your-vps-ip:/home/uhambo/

# Or create it directly on server:
nano .env.production
# Paste the contents and save
```

### Install Docker (if not already installed)
```bash
# Ubuntu/Debian
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# Add user to docker group
sudo usermod -aG docker $USER
newgrp docker

# Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose
```

### Run Deployment Script
```bash
# Make script executable
chmod +x deploy.sh

# Run deployment
./deploy.sh
```

The script will:
1. ✅ Pull latest code (if using Git)
2. ✅ Build Docker images
3. ✅ Setup SSL with Let's Encrypt
4. ✅ Start all containers
5. ✅ Verify health of all services
6. ✅ Configure SSL auto-renewal

## 🔒 Step 4: SSL Certificate (Let's Encrypt)

### First-Time SSL Setup
The deployment script handles this automatically. It will:
1. Request a certificate for `uhambo.io` and `www.uhambo.io`
2. Place it in `certbot/conf/live/uhambo.io/`
3. Configure Nginx to use it

### SSL Auto-Renewal
The script sets up a cron job to renew certificates automatically:
```bash
# Verify cron is set:
crontab -l

# Manual renewal:
docker-compose -f docker-compose.prod.yml run --rm certbot renew
```

## 📊 Step 5: Monitor and Verify Deployment

### Check Service Status
```bash
# View all running containers
docker-compose -f docker-compose.prod.yml ps

# View logs
docker-compose -f docker-compose.prod.yml logs -f

# View specific service logs
docker-compose -f docker-compose.prod.yml logs -f backend
docker-compose -f docker-compose.prod.yml logs -f ai-engine
docker-compose -f docker-compose.prod.yml logs -f nginx
```

### Test Endpoints
```bash
# Check main website
curl -I https://uhambo.io

# Check SSL certificate
curl -v https://uhambo.io 2>&1 | grep "subject="

# Test API endpoints
curl https://uhambo.io/api/health
curl https://uhambo.io/ai/health

# Check SSL with online tool
# https://www.sslchecker.com/sslchecker?host=uhambo.io
```

## 🔄 Step 6: Continuous Updates

### Deploy Updates
```bash
# Pull latest code
git pull origin main

# Rebuild and restart
docker-compose -f docker-compose.prod.yml down
docker-compose -f docker-compose.prod.yml up -d --build
```

### Zero-Downtime Updates
```bash
# Build new images
docker-compose -f docker-compose.prod.yml build

# Restart services one by one
docker-compose -f docker-compose.prod.yml up -d --no-deps --build backend
docker-compose -f docker-compose.prod.yml up -d --no-deps --build ai-engine
docker-compose -f docker-compose.prod.yml restart nginx
```

## 🛠️ Troubleshooting

### Container Won't Start
```bash
# Check logs
docker-compose -f docker-compose.prod.yml logs backend

# Restart container
docker-compose -f docker-compose.prod.yml restart backend

# Remove and recreate
docker-compose -f docker-compose.prod.yml down backend
docker-compose -f docker-compose.prod.yml up -d backend
```

### SSL Certificate Issues
```bash
# Check certificate expiration
echo | openssl s_client -servername uhambo.io -connect localhost:443 2>/dev/null | openssl x509 -noout -dates

# Manually renew
docker-compose -f docker-compose.prod.yml run --rm certbot renew --force-renewal

# Reload nginx after renewal
docker-compose -f docker-compose.prod.yml exec nginx nginx -s reload
```

### Database Connection Issues
```bash
# Test SQL Server connection
docker-compose -f docker-compose.prod.yml exec mssql /opt/mssql-tools/bin/sqlcmd -S localhost -U sa -P $MSSQL_SA_PASSWORD -Q "SELECT 1"

# View database logs
docker-compose -f docker-compose.prod.yml logs mssql
```

### Performance Issues
```bash
# Check Docker resource usage
docker stats

# Check disk space
df -h

# Clean up unused Docker resources
docker system prune -a
```

## 📞 Support

For issues or questions:
1. Check application logs: `docker-compose -f docker-compose.prod.yml logs`
2. Verify DNS propagation: `dig uhambo.io`
3. Test SSL: `curl -I https://uhambo.io`
4. Check firewall: `sudo ufw status` (allow ports 80, 443)

## 🎯 Post-Deployment Checklist

- [ ] DNS is pointing to your server (verified with `dig`)
- [ ] HTTPS is working (`curl -I https://uhambo.io` returns 200)
- [ ] SSL certificate is valid (not self-signed)
- [ ] All services are running (`docker ps`)
- [ ] Database is initialized and accessible
- [ ] Frontend loads correctly
- [ ] API endpoints respond
- [ ] Logs show no critical errors
- [ ] SSL renewal cron is configured
- [ ] Backups are scheduled (optional but recommended)

---

**Deployment Status: ✅ Ready for Production**

Your Uhambo application is now live on **https://uhambo.io**!
