# CITC Foundation Website: Project Specification

An NGO website with its own CMS. Everything a visitor sees (pages, navbar, footer, gallery, content) is managed from the admin panel without code changes.

**Version baseline:** checked 29 December 2026.

---

## 0. Rules for the AI agent (read first)

1. **Study CITC Sapphire before writing code.** It is a read-only reference. Record its folder structure, language (JS or TS), lint and format rules, API and error conventions, auth approach, env handling, Docker and deployment setup, and Git practice in `docs/SAPPHIRE_CONVENTIONS.md`.
2. **Precedence:** this spec wins on scope, database, security and data safety. Sapphire wins on code style and structure. List any conflict and ask.
3. If the Sapphire code is not accessible, say so and ask for it. Never guess its conventions.
4. Copy no secrets, business logic, tech-company content or branding from Sapphire. Never edit its files, containers, volumes, database or server config.
5. Build one phase at a time (section 12). Stop after each for review.
6. Never run destructive commands (`docker compose down -v`, `docker volume rm`, `docker system prune`, `prisma migrate reset`, `DROP`) without explicit approval. Never run them against production.
7. Do not report something as working unless you ran it. Say what was not tested.

---

## 1. Stack

The request was "MERN" with PostgreSQL, so this is **PERN**: PostgreSQL, Express, React, Node.

| Layer | Choice |
|---|---|
| Runtime | Node.js 26 LTS (use 24 LTS if a dependency does not support 26) |
| API | Express 5, REST under `/api/v1` |
| Database | PostgreSQL 18 (`postgres:18-alpine`) |
| ORM | **Prisma 7, pinned.** Do not install Prisma 8 (released 22 Dec 2026, very new, different API) |
| Frontend | React + Vite, React Router, TanStack Query |
| Styling | Tailwind CSS with CSS variables as design tokens |
| Forms and validation | React Hook Form + Zod (schemas shared with the API) |
| Editor | Tiptap (rich text), dnd-kit (drag and drop) |
| Images | Multer + sharp |
| Auth | Server-side sessions in PostgreSQL, httpOnly cookies, argon2id |
| Logging | pino |
| Tests | Vitest, Supertest, Playwright |
| Deploy | Docker Compose behind Nginx with Let's Encrypt |

Pin exact versions and commit the lockfile. Never use `latest` for packages or images.
Prisma note: `npm install prisma` now installs version 8, so install `prisma@7` and `@prisma/client@7` explicitly. Prisma 7 needs `prisma.config.ts`, a PostgreSQL driver adapter and explicit env loading.

---

## 2. Architecture

```
Browser -> Nginx (HTTPS) -> app container (Express)
                              |-- /api/v1/*   JSON API
                              |-- /uploads/*  media files
                              |-- /admin/*    React admin app
                              |-- /*          React public site
                            db container (PostgreSQL, private network only)
```

**SEO:** for public URLs, Express must inject the page's title, description, canonical URL and Open Graph tags into `index.html` before sending it, so shared links preview correctly. Also generate `sitemap.xml` and `robots.txt` from published content. Unknown or unpublished URLs return a real 404.

```
citc-foundation/
  apps/web/            public site
  apps/admin/          admin panel
  apps/api/            Express: routes, controllers, services, middleware
  packages/shared/     Zod schemas, block definitions, types
  packages/blocks/     block renderers used by both site and preview
  prisma/              schema, migrations, seed
  docker/              Dockerfile, nginx config
  scripts/             deploy, backup, restore
  docs/
  compose.yaml  compose.dev.yaml  compose.prod.yaml  .env.example
```

---

## 3. CMS features

### 3.1 Pages
- Create, edit, duplicate, delete (to trash) and restore pages.
- Nested URLs (`/programs/education`) with unique, editable slugs.
- Changing a published slug creates a 301 redirect.
- Status: draft, scheduled, published, archived.
- Preview drafts on desktop, tablet and mobile widths.
- Publishing is separate from saving. Editing a live page changes a draft only.
- Revision history with restore.
- Choose the home page. Templates: default, full width, landing.
- Per-page SEO: title, description, share image, noindex.

### 3.2 Block builder
Pages are an ordered list of blocks: add, reorder, duplicate, hide, delete. Each block has a `type`, a `version` and data validated by Zod on client and server.

Blocks: hero, rich text, image, image with text, gallery, video embed (YouTube/Vimeo only), impact numbers, cards grid, programs list, latest news, upcoming events, team, testimonials, partner logos, timeline, FAQ, call to action, donate details, downloads, form, map, spacer.

Block settings are limited to approved options (background, spacing, alignment) so editors cannot break the layout. No raw HTML or script block.

### 3.3 Navbar and footer
- Menu manager with drag and drop, two levels of dropdowns.
- Items link to a page, post, program, album or external URL.
- Internal links are stored by ID, so renaming a slug does not break them.
- Unpublished targets are hidden on the public site.
- Header: logo, menu, up to two buttons (for example Donate, Volunteer), optional announcement bar.
- Footer: columns, about text, contact details, social links, legal links, copyright line.

### 3.4 Gallery (priority)
- Albums with title, description, cover, date, location and program.
- Bulk upload with progress and per-file errors.
- Drag to reorder, edit caption and alt text, move between albums, bulk delete.
- Public album list with filters by year and program.
- Responsive grid and a lightbox with keyboard and swipe support.
- Lazy loading and pagination.

### 3.5 Media library
- Images (JPG, PNG, WebP) and PDFs. Search, folders, tags.
- Check real file type, size and pixel limits. Random server filenames. No SVG uploads in v1.
- sharp creates thumbnail, medium and large WebP and strips EXIF, including GPS. Public pages never serve originals.
- "Used in" list. Block deleting media that is in use.
- "Consent on file" flag for photos of identifiable people, especially children. Warn before publishing a photo without it.

### 3.6 NGO content types
Each has list and detail views in admin, ordering and draft/publish.
- Programs/projects
- News and stories (categories)
- Events (date, venue, past/upcoming)
- Team and trustees
- Testimonials (with consent flag)
- Partners and supporters
- Documents (annual reports, certificates)

### 3.7 Forms and inbox
- Contact and volunteer forms, plus a simple form builder.
- Submissions saved to the database first, then emailed via SMTP, so a mail failure loses nothing.
- Read/unread, notes, CSV export (escape formula characters).
- Spam protection: honeypot, rate limit, optional Cloudflare Turnstile.
- Collect only needed fields, show a consent notice, allow deletion.

### 3.8 Donations (v1)
Donate page with bank details, UPI ID and QR code. Changes to these are Super Admin only and audit logged. No online payment gateway in v1.

### 3.9 Settings and administration
- Site name, logo, favicon, contacts, address, social links.
- Theme colors (with a contrast warning), default SEO, analytics ID, SMTP test button.
- Redirect manager, maintenance mode.
- Dashboard: drafts, scheduled items, new submissions, recent changes, last backup time.
- Audit log: who changed what and when.
- Concurrent edit protection: reject a save made from a stale version.

### 3.10 Roles
| Role | Access |
|---|---|
| Super Admin | Everything, including users, settings, donation details |
| Editor | Create and publish content, menus, media |
| Author | Create drafts only, cannot publish |

Permissions are enforced in the API, not only hidden in the UI.

---

## 4. Data model (PostgreSQL)

`users`, `sessions`, `password_reset_tokens`, `pages`, `page_revisions`, `menus`, `menu_items`, `media`, `media_folders`, `albums`, `album_items`, `programs`, `posts`, `categories`, `events`, `team_members`, `testimonials`, `partners`, `documents`, `forms`, `form_submissions`, `settings`, `redirects`, `audit_logs`

- Block content in `jsonb` (draft and published kept separately).
- `timestamptz` everywhere, stored in UTC, displayed in Asia/Kolkata.
- `deleted_at` for soft delete. Slug uniqueness enforced by the database.
- Foreign keys, indexes on slug, status and publish date.
- Every schema change is a committed migration.

---

## 5. Security
- argon2id hashes, password reset by expiring single-use token.
- Cookies: httpOnly, Secure, SameSite=Lax. CSRF protection on all writes.
- Rate limit login and forms. Temporary lockout after repeated failures.
- Helmet with a Content Security Policy. Same-origin, so no open CORS.
- Zod validation on every input. Sanitize rich text on the server.
- Reject `javascript:` URLs in links.
- No default password: the first Super Admin is created by a CLI command.
- No secrets in Git or images. Validate env at startup and fail with a clear message.

---

## 6. Frontend

### 6.1 Direction
Warm, credible and people-first. Real photographs carry the design. No tech-company look: no gradient blobs, dashboards or jargon.

**Starting tokens** (replace with official CITC Foundation brand colors and logo if available):

| Token | Value | Use |
|---|---|---|
| ink | `#14213D` | text, footer |
| leaf | `#1F6F4A` | primary actions |
| marigold | `#F2A900` | donate button, highlights (with ink text) |
| mist | `#EEF4F1` | alternate sections |
| white | `#FFFFFF` | background |

**Type:** Anek Latin for headings (its family also covers Devanagari and Gurmukhi), Noto Sans for body. Self-host both. Body 16–18px, line length under 75 characters.

**Layout:** left-aligned text, 1200px container, 8px spacing scale. Vary section layouts; do not make everything a rounded card. Motion only in response to user actions; respect reduced motion.

### 6.2 Seeded pages (all editable)
| Page | Default blocks |
|---|---|
| Home | large photo hero, mission, programs, impact numbers, gallery strip, news, events, partners, call to action |
| About | story, vision, timeline, team |
| Programs | list and detail pages |
| Gallery | albums, album detail, lightbox |
| News & Events | lists and detail pages |
| Get Involved | volunteer information and form |
| Donate | reasons, bank/UPI details, documents |
| Contact | form, details, map |
| Privacy, Terms, 404 | legal and fallback |

Use clearly marked placeholder text. Never invent statistics, registration numbers, tax exemption claims, testimonials or partners.

### 6.3 Admin UI
Sidebar: Dashboard, Pages, Gallery, Media, Content, Menus, Forms, Settings, Users. Page editor has block list, live preview and settings panel. Include autosave of drafts, unsaved-changes warning, confirm on delete, search and pagination, clear empty and error states. Written for non-technical staff.

### 6.4 Quality bar
- Works from 360px wide.
- WCAG 2.2 AA: keyboard use, visible focus, contrast, alt text.
- Lighthouse on mobile: 90+ for performance, accessibility and SEO on Home and Gallery.
- Admin code is split so visitors never download it.

---

## 7. Local setup

Target: a new machine needs only Docker and Git.

```bash
cp .env.example .env
docker compose -f compose.yaml -f compose.dev.yaml up --build
docker compose -f compose.yaml -f compose.dev.yaml exec app npm run db:migrate
docker compose -f compose.yaml -f compose.dev.yaml exec app npm run db:seed
docker compose -f compose.yaml -f compose.dev.yaml exec app npm run admin:create
```

- Hot reload for site, admin and API. Mailpit catches local email.
- Seed is idempotent and never overwrites edited content.
- The agent documents actual URLs and commands in `README.md`.

---

## 8. Environment variables

`.env.example` lists every variable with comments: `NODE_ENV`, `APP_URL`, `APP_PORT`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DATABASE_URL`, `SESSION_SECRET`, `UPLOAD_DIR`, `MAX_UPLOAD_MB`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`, `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET`.

---

## 9. Production (VPS)

Assume the VPS **already runs other projects, possibly CITC Sapphire**.

- Compose project name `citc-foundation`, with its own network, volumes and database.
- Check used ports first. App binds to `127.0.0.1:${APP_PORT}` only. PostgreSQL publishes no port.
- Add a new Nginx server block for this domain. Run `nginx -t` before reload. Do not touch other sites. If Sapphire uses another proxy (Traefik, Caddy), use that instead.
- Multi-stage Dockerfile, non-root user, no dev dependencies in the final image.
- Healthchecks, `restart: unless-stopped`, memory limits, log rotation.
- PostgreSQL 18 volume mounts at `/var/lib/postgresql` (not `/var/lib/postgresql/data`).
- Named volumes `pgdata18` and `uploads`.
- Nginx upload size limit must match `MAX_UPLOAD_MB`.
- Check free RAM and disk before the first build.

### 9.1 Deploy script (`scripts/deploy.sh`)
1. Stop on any error. Refuse to run with uncommitted changes or missing env.
2. Back up database and uploads; verify the files are not empty.
3. Build an image tagged with the Git commit.
4. Run `prisma migrate deploy` as a one-off step. Never `migrate dev` or `db push` in production.
5. Start the new app and check `/api/v1/health` (includes database).
6. If unhealthy, restart the previous image and report failure.

Migrations must stay compatible with the previous release (add first, remove in a later release), so image rollback is safe.

### 9.2 Backups
- Nightly `pg_dump` plus uploads archive; keep 7 daily and 4 weekly.
- Copy off the VPS.
- `scripts/restore.sh` with a typed confirmation. Test a restore into a separate database before launch.

---

## 10. Testing
- Unit: validation, permissions, slug and menu logic.
- API: auth, CSRF, publishing, uploads, forms.
- End to end: log in, create page, add to navbar, publish, see it live; upload album and view it.
- CI runs lint, tests and build on every push.

---

## 11. Not in v1
Online payments, visitor accounts, multi-language content, newsletter sending, two-factor login, comments. Keep the design able to add them later.

---

## 12. Build phases

| Phase | Deliverable | Done when |
|---|---|---|
| 0 | Sapphire notes, plan, open questions | Approved by owner |
| 1 | Scaffold, Docker dev, database, health check | Starts from a clean clone |
| 2 | Auth, roles, users, admin shell, audit log | Permission tests pass |
| 3 | Media library and image processing | Upload limits and variants tested |
| 4 | Pages, block builder, revisions, preview | A page goes from draft to live |
| 5 | Menus, header, footer, settings, redirects | Navbar fully editable |
| 6 | Gallery | Bulk upload and lightbox work on mobile |
| 7 | NGO content types, forms, donate | All admin CRUD works |
| 8 | Public design polish, SEO, accessibility | Section 6.4 met |
| 9 | Production Docker, deploy, backup, restore, docs | Restore and rollback rehearsed locally |

Docs to deliver: `README.md`, `docs/DEPLOYMENT.md`, `docs/BACKUP_RESTORE.md`, `docs/ADMIN_GUIDE.md` (plain language for NGO staff).
