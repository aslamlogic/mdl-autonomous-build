# ASF — Autonomous Software Factory V2.3

Consolidated monorepo for the Autonomous Software Factory: factory engine (Python) + dashboard UI (Next.js).

## Repository Structure

```
mdl-autonomous-build/
├── app.py                    # Factory API (Flask)
├── engine/                   # Build engine core
├── iteration/                # Iteration controller & validators
├── arbitration/              # P0 arbitration logic
├── meta_system/              # Meta-system governance
├── specs/                    # Specification templates
├── dashboard/                # Next.js UI Dashboard (ASF V2.3)
│   ├── app/                  # Next.js App Router pages & API routes
│   ├── components/           # React components (shadcn/ui)
│   ├── lib/                  # Utilities, auth, prisma client
│   ├── prisma/               # Database schema
│   ├── public/               # Static assets
│   ├── scripts/              # Seed scripts
│   ├── types/                # TypeScript type definitions
│   ├── Dockerfile            # Dashboard container build
│   ├── package.json          # Node.js dependencies
│   └── deploy.sh             # Deployment helper
├── docker-compose.yml        # Full-stack orchestration
├── Dockerfile                # Factory API container
└── requirements.txt          # Python dependencies
```

## Quick Start

```bash
# 1. Clone the repo
git clone https://github.com/aslamlogic/mdl-autonomous-build.git
cd mdl-autonomous-build

# 2. Configure environment
cp dashboard/.env.example .env
# Edit .env with your credentials (NEXTAUTH_SECRET, GITHUB_PAT)

# 3. Deploy with Docker
docker compose up -d

# 4. Run database migrations
docker compose exec dashboard npx prisma db push --skip-generate

# 5. Seed default user
docker compose exec dashboard npx tsx scripts/seed.ts
```

### Services

| Service     | Port | Description                     |
|-------------|------|---------------------------------|
| Dashboard   | 3000 | Next.js UI                      |
| Factory API | 5000 | Python build engine             |
| PostgreSQL  | 5432 | Database                        |

### Default Login
- **Email:** john@doe.com
- **Password:** johndoe123

## Development

### Dashboard (Next.js)
```bash
cd dashboard
yarn install
npx prisma generate
yarn dev
```

### Factory API (Python)
```bash
pip install -r requirements.txt
python app.py
```
