# Production Deployment Guide (`citcfoundation.com`)

## 1. VPS Prerequisites
- Docker Engine & Docker Compose plugin
- Git
- Existing reverse proxy (CITC Sapphire's `caddy:2-alpine` on ports 80/443, or Nginx)
- Check free RAM and disk before the first build (`free -h && df -h`).

## 2. Initial Server Setup
1. Clone the repository into a dedicated directory (do not touch `/citcbuild` or other projects).
2. Create `.env` from `.env.example`:
   - Set `NODE_ENV=production`
   - Set `APP_URL=https://citcfoundation.com`
   - Set `APP_PORT=4100` (verify port is free with `ss -tulpn | grep 4100`)
   - Set strong `POSTGRES_PASSWORD` and `SESSION_SECRET` (`openssl rand -base64 32`)
   - Set `DATABASE_URL=postgresql://<user>:<password>@db:5432/<db>`
   - Configure SMTP credentials (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`).
3. Start PostgreSQL and build the production app:
   ```bash
   docker compose -f compose.yaml -f compose.prod.yaml up -d db
   docker compose -f compose.yaml -f compose.prod.yaml build app
   docker compose -f compose.yaml -f compose.prod.yaml run --rm --no-deps app npx prisma migrate deploy
   docker compose -f compose.yaml -f compose.prod.yaml run --rm --no-deps app npm run db:seed
   docker compose -f compose.yaml -f compose.prod.yaml run --rm --no-deps app npm run admin:create
   docker compose -f compose.yaml -f compose.prod.yaml up -d app
   ```
4. Add the site block from `docker/Caddyfile.snippet` (or `docker/nginx.conf` + `nginx -t && systemctl reload nginx`). Never modify other sites.

## 3. Deploying Updates
Run:
```bash
./scripts/deploy.sh
```
This script refuses to run with uncommitted changes or missing `.env`, backs up the DB and uploads first, builds a commit-tagged image, runs `prisma migrate deploy`, checks `/api/v1/health`, and automatically rolls back to the previous image if unhealthy.
