#!/usr/bin/env bash
# VENUS NEXUS — Ubuntu 22.04 KVM2 VPS Provisioning Script (2GB RAM)
# Run as root once on a fresh VPS: sudo bash deploy/vps-setup.sh
set -euo pipefail

echo "==> [1/7] Configuring 2GB swap file..."
if ! swapon --show | grep -q '/swapfile'; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
  sysctl vm.swappiness=10
  echo 'vm.swappiness=10' >> /etc/sysctl.conf
fi

echo "==> [2/7] Updating system & installing baseline security tools..."
apt-get update && apt-get upgrade -y
apt-get install -y curl git ufw fail2ban nginx certbot python3-certbot-nginx age rclone logrotate

echo "==> [3/7] Configuring UFW firewall (allow 22, 80, 443 ONLY)..."
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

echo "==> [4/7] Enabling fail2ban..."
systemctl enable --now fail2ban

echo "==> [5/7] Installing Node.js 20 LTS & PM2..."
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs
npm install -g pm2
pm2 install pm2-logrotate
pm2 set pm2-logrotate:max_size 25M
pm2 set pm2-logrotate:retain 7

echo "==> [6/7] Installing Redis (bind 127.0.0.1, 256MB, AOF)..."
apt-get install -y redis-server
cp deploy/redis.conf /etc/redis/venus-override.conf
grep -q "venus-override.conf" /etc/redis/redis.conf || echo "include /etc/redis/venus-override.conf" >> /etc/redis/redis.conf
systemctl restart redis-server
systemctl enable redis-server

echo "==> [7/7] Creating application directory & backups folder..."
mkdir -p /opt/venus-nexus /var/backups/venus-nexus /var/log/venus-nexus
echo "VPS provisioning complete. Next steps:"
echo "  1. Install MongoDB 7 and apply deploy/mongod.conf (wiredTiger cacheSizeGB: 0.25, auth enabled)"
echo "  2. Set strong requirepass in /etc/redis/venus-override.conf"
echo "  3. Copy deploy/nginx.conf to /etc/nginx/sites-available/venus-nexus and run certbot --nginx"
