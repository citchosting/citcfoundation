# CITC Sapphire Conventions & Reuse Plan

> Reference codebase studied (read-only): `D:\citcbuild` (CITC Sapphire)  
> Target project: **CITC Foundation** (`citcfoundation.com`)  
> Precedence rule (`CITC_FOUNDATION_SPEC.md` §0.2): The CITC Foundation spec wins on scope, database, security, and data safety. Sapphire wins on code style and structure.

---

## 1. Summary of CITC Sapphire (`D:\citcbuild`)

| Area | Sapphire Practice Observed |
|---|---|
| **Repo & Tooling** | pnpm workspace (`pnpm@12.18.0`) + Turborepo (`turbo@^2.5.4`), Node `>=24.0.0` (CI uses Node 22). |
| **Language & TS Config** | TypeScript `^5.8.3` with `strict: true`, `target: ES2022`, `module: NodeNext`, `moduleResolution: NodeNext`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true`, `skipLibCheck: true`. |
| **Lint & Format** | ESLint 9 flat config (`eslint.config.mjs`) with `typescript-eslint` recommended (`no-unused-vars` warn with `^_` ignore, `no-explicit-any` warn); Prettier (`semi: true`, `singleQuote: true`, `trailingComma: "all"`, `printWidth: 100`, `tabWidth: 2`, `prettier-plugin-tailwindcss`). |
| **Apps & Packages** | `apps/api` (NestJS), `apps/web` (Next.js), `apps/admin` (Next.js); `packages/config`, `packages/db` (Prisma 6), `packages/shared`, `packages/editor`, `packages/renderer`, `packages/sections`, `packages/theme`, `packages/tsconfig`, `packages/ui`, `packages/eslint-config`. |
| **API & Error Format** | Success: `{ data, meta? }` (`meta: { page, pageSize, total }`). Error: `{ error: { code, message, details? } }`. Standard list query params (`page`, `pageSize`, `search`, `status`, `sort`). |
| **Auth & Security** | `argon2` password hashing, rate limiting + 15-minute lockout after 10 failed logins, Helmet, `cookie-parser`, Zod fail-fast env validation in `packages/config`, TOTP 2FA, JWT access (15m) + DB-backed refresh token cookie (30d), `APP_ENCRYPTION_KEY` for DB secrets. |
| **Database** | PostgreSQL (`postgres:17-alpine`), Prisma ORM (`^6.9.0`), migrations via `prisma migrate dev` (local) / `prisma migrate deploy` (prod), `db:reset` guarded against `NODE_ENV=production`. |
| **Docker & Dev** | `docker-compose.yml` for local infra (`postgres`, `redis`, `mailpit`), `docker-compose.prod.yml` for full prod stack with `migrate` one-off service, `api`, `worker`, `web`, `admin`, `caddy`, `backup`. Multi-stage Dockerfiles with non-root user (`citc:nodejs`). |
| **Deployment & Proxy** | VPS deployment via GitHub Actions (`.github/workflows/deploy.yml`) + Caddy (`caddy:2-alpine`, `Caddyfile`) handling TLS and serving `/uploads/*` directly; `scripts/backup.sh` & `scripts/restore.sh`. |
| **Git Practice** | Conventional commits with scopes: `feat(scope): ...`, `fix(scope): ...`, `chore(scope): ...`, `test(scope): ...`. Lockfile committed (`pnpm-lock.yaml`). |

---

## 2. What We Will Reuse (and Why)

1. **TypeScript, ESLint, and Prettier Conventions**
   - Strict TypeScript settings (`strict: true`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `ES2022`, `NodeNext`).
   - ESLint 9 flat config with `^_` unused-var allowance and Prettier formatting (`100` chars, single quotes, trailing commas, `prettier-plugin-tailwindcss`).
   - *Why:* Clean, consistent code style across API, frontend, and shared packages; matches Sapphire's team standards.

2. **pnpm Workspace + Turborepo Monorepo Structure (Adapted to Spec)**
   - Root `pnpm-workspace.yaml`, `turbo.json`, and shared `tsconfig` conventions.
   - *Why:* Cleanly separates `apps/web`, `apps/admin`, `apps/api`, `packages/shared`, and `packages/blocks` as defined in `CITC_FOUNDATION_SPEC.md` §2, with fast cached builds/lint/tests.

3. **Fail-Fast Zod Environment Validation (`packages/config` pattern)**
   - Load `.env` from workspace root and validate every required variable at boot with `zod`, exiting with a clear human-readable list of missing/invalid keys. Never read `process.env` directly across app code.
   - *Why:* Directly satisfies `CITC_FOUNDATION_SPEC.md` §5 ("Validate env at startup and fail with a clear message") and prevents silent misconfiguration.

4. **Standardized REST Response & Error Envelope**
   - Success: `{ data, meta? }` with `{ page, pageSize, total }` pagination metadata.
   - Error: `{ error: { code, message, details? } }` with proper HTTP status codes.
   - *Why:* Consistent, predictable contract between Express API and React/TanStack Query clients.

5. **Security Patterns (Hashing, Lockout, Upload Blocking, Non-Root Docker)**
   - `argon2` (argon2id) password hashing, login rate limiting, temporary account lockout after repeated failures, Helmet security headers, blocking `/uploads/private/*` at middleware/proxy level.
   - Multi-stage Dockerfiles with non-root user and `json-file` log rotation.
   - *Why:* Proven hardening patterns that align with `CITC_FOUNDATION_SPEC.md` §5 and §9.

6. **Database Safety & Backup/Restore Script Patterns**
   - `prisma migrate dev` locally, `prisma migrate deploy` as a one-off step in production, `NODE_ENV=production` guard on destructive reset scripts, `pg_dump -Fc` + `tar.gz` uploads backup/restore scripts.
   - *Why:* Prevents accidental data loss in production and satisfies `CITC_FOUNDATION_SPEC.md` §9.1–9.2.

7. **Conventional Commits & CI Quality Gates**
   - Conventional commits (`feat:`, `fix:`, `chore:`, `docs:`, `test:`) and CI running typecheck, lint, unit/API tests, build, and Playwright E2E.
   - *Why:* Clear history and automated regression protection.

---

## 3. What We Will NOT Reuse (and Why)

1. **NestJS (`apps/api`) and Next.js (`apps/web`, `apps/admin`)**
   - *Why:* `CITC_FOUNDATION_SPEC.md` §1–2 mandates **Express 5** (REST under `/api/v1`) and **React + Vite** (`apps/web` and `apps/admin` served by Express in production, with Express injecting SEO meta tags into `index.html`). This is much simpler and lighter for an NGO site than running 3 separate SSR/API servers.

2. **JWT Access/Refresh Tokens & TOTP 2FA**
   - *Why:* `CITC_FOUNDATION_SPEC.md` §1 & §5 specify **server-side sessions stored in PostgreSQL** with `httpOnly`, `Secure`, `SameSite=Lax` cookies and CSRF protection on writes. §11 explicitly excludes two-factor login from v1.

3. **Redis & BullMQ Worker Container**
   - *Why:* `CITC_FOUNDATION_SPEC.md` §1–2 does not include Redis or a separate worker process. Image processing (`sharp`) runs synchronously on upload (with clear size/pixel limits), and scheduled publishing/cleanup can run via lightweight in-process intervals or PostgreSQL-backed checks without adding Redis operational overhead.

4. **Multi-Site / Tenant Scoping (`siteId`, `X-Site-Id`, `PUBLIC_API_TOKEN`, `REVALIDATE_SECRET`)**
   - *Why:* CITC Foundation is a single-site NGO website served from one Express origin. There is no Next.js ISR revalidation or multi-site tenant switching.

5. **Prisma 6 (`^6.9.0`) & PostgreSQL 17**
   - *Why:* `CITC_FOUNDATION_SPEC.md` §1 mandates **Prisma 7** (pinned, with `prisma.config.ts` and `@prisma/adapter-pg`) and **PostgreSQL 18** (`postgres:18-alpine` mounting at `/var/lib/postgresql`).

6. **Sapphire's Business Domain, Branding, & Tech-Company Sections**
   - *Why:* `CITC_FOUNDATION_SPEC.md` §0.4 & §6.1 forbid copying Sapphire's tech-company content, branding, or business logic (e.g. `industries`, `careers`, `counselling-leads`). CITC Foundation has its own NGO domain models (`programs`, `albums`, `events`, `team_members`, `testimonials`, `partners`, `documents`, `donations` info).

7. **3-Subdomain Architecture (`citcmohali.com`, `admin.citcmohali.com`, `api.citcmohali.com`)**
   - *Why:* `CITC_FOUNDATION_SPEC.md` §2 uses a **single origin** (`citcfoundation.com`, with `/api/v1/*`, `/uploads/*`, `/admin/*`, `/*` routed through Express), which eliminates CORS complexity and keeps session cookies strictly same-origin.

---

## 4. Proxy Note (Caddy vs. Nginx)

- `CITC_FOUNDATION_SPEC.md` §1 mentions Nginx, and §9 states: *"Add a new Nginx server block for this domain... If Sapphire uses another proxy (Traefik, Caddy), use that instead."*
- Sapphire (`D:\citcbuild\Caddyfile` and `docker-compose.prod.yml`) uses **Caddy (`caddy:2-alpine`)** on ports `80` and `443`.
- Therefore, in Phase 9 we will configure a Caddy site block for `citcfoundation.com` (and `www.citcfoundation.com`) rather than installing a conflicting Nginx instance, unless you confirm the VPS uses Nginx or a host-level proxy.
