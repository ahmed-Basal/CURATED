#!/usr/bin/env bash
set -euo pipefail

# Add 2GB swap so B1s (1GB RAM) builds and runs Docker Compose smoothly
if [ ! -f /swapfile ]; then
  sudo fallocate -l 2G /swapfile
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
fi

# Install Docker Engine + Compose plugin
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sudo sh
  sudo usermod -aG docker "$USER"
fi

# Clone or update repository
APP_DIR="$HOME/Luxury"
if [ ! -d "$APP_DIR" ]; then
  git clone https://github.com/ahmed-Basal/Luxury.git "$APP_DIR"
else
  git -C "$APP_DIR" pull origin main
fi

cd "$APP_DIR/shopping-asp-main-main"
if [ ! -f .env ]; then
  echo "Create .env from .env.example before starting production stack."
  exit 1
fi

sudo docker compose -f docker-compose.prod.yml up -d --build
