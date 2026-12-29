# CITC Foundation Website & CMS

An NGO website and content management system for **CITC Foundation** (`citcfoundation.com`), built on PostgreSQL 18, Express 5, React 19 + Vite, Tailwind CSS v4, and Prisma 7.

## Quick Start (Local Development)

Prerequisites: **Docker** and **Git**.

```bash
cp .env.example .env
docker compose -f compose.yaml -f compose.dev.yaml up --build
```

In a second terminal, initialize the database and create your first Super Admin user:

```bash
docker compose -f compose.yaml -f compose.dev.yaml exec app npm run db:migrate
docker compose -f compose.yaml -f compose.dev.yaml exec app npm run db:seed
docker compose -f compose.yaml -f compose.dev.yaml exec app npm run admin:create
```

### Local URLs
- **Public Site:** http://localhost:5173
- **Admin Panel:** http://localhost:5174/admin/
- **API & Health Check:** http://localhost:4100/api/v1/health
- **Mailpit (local email inbox):** http://localhost:8025

## Common Commands
- `pnpm lint` — run ESLint across all workspaces
- `pnpm typecheck` — run TypeScript checks
- `pnpm build` — build all packages, API, web, and admin
- `docker compose -f compose.yaml -f compose.dev.yaml exec -T app pnpm test` — run unit & API tests
- `npx playwright test` — run browser E2E tests

## Documentation
- [Sapphire Conventions](docs/SAPPHIRE_CONVENTIONS.md)
- [Implementation Plan](docs/IMPLEMENTATION_PLAN.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [Backup & Restore](docs/BACKUP_RESTORE.md)
- [Admin Guide for NGO Staff](docs/ADMIN_GUIDE.md)
