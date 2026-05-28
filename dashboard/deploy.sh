#!/bin/bash
# ASF V2.3 Dashboard — Deployment Script for DO Droplet
# Run from repository root: ./dashboard/deploy.sh
set -e

# Navigate to repo root
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(dirname "$SCRIPT_DIR")"
cd "$REPO_ROOT"

echo "🏗️  ASF V2.3 — Deploying from consolidated repo"
echo "============================================================"

# Check for .env file
if [ ! -f .env ]; then
  echo "⚠️  No .env file found. Copying from dashboard/.env.example..."
  cp dashboard/.env.example .env
  echo "📝 Please edit .env with your credentials before continuing."
  echo "   Required: NEXTAUTH_SECRET, GITHUB_PAT"
  exit 1
fi

# Build and start
echo "🐳 Building Docker images..."
docker compose build

echo "🚀 Starting services..."
docker compose up -d

# Wait for DB to be ready
echo "⏳ Waiting for database..."
sleep 5

# Run migrations
echo "📊 Running database migrations..."
docker compose exec dashboard npx prisma db push --skip-generate

# Seed if needed
echo "🌱 Seeding database..."
docker compose exec dashboard npx tsx scripts/seed.ts 2>/dev/null || echo "Seed already applied or skipped."

echo ""
echo "✅ ASF V2.3 is now running!"
echo "🌐 Dashboard:    http://$(hostname -I | awk '{print $1}'):3000"
echo "🔑 Default Login: john@doe.com / johndoe123"
echo ""
echo "📋 Services:"
echo "   Dashboard:   http://localhost:3000"
echo "   Factory API: http://localhost:5000"
echo "   PostgreSQL:  localhost:5432"
echo ""
echo "🛑 To stop: docker compose down"
echo "📜 To view logs: docker compose logs -f dashboard"
