# CITC Foundation — Implementation Plan

> Source of truth: [CITC_FOUNDATION_SPEC.md](../CITC_FOUNDATION_SPEC.md)  
> Production domain: `citcfoundation.com`  
> Baseline date: 29 December 2026

---

## 1. Exact Pinned Package & Image Versions

All dependencies are pinned to exact versions (no `^`, `~`, or `latest`) and `pnpm-lock.yaml` will be committed.

### 1.1 Runtime & Docker Images
| Component | Pinned Version / Tag | Notes |
|---|---|---|
| Node.js | `26` LTS (`node:26-alpine`) | Active LTS since Oct 2026 (fallback `24` LTS if any native dep fails) |
| pnpm | `12.18.0` | Matches Sapphire & CI |
| PostgreSQL | `postgres:18.1-alpine` (or `postgres:18-alpine` pinned by digest in prod) | Mounts at `/var/lib/postgresql` per spec §9 |
| Mailpit (dev) | `axllent/mailpit:v1.22.3` | Local SMTP catch-all (`1025` / `8025`) |
| Reverse Proxy (prod) | `caddy:2.9-alpine` (or host Nginx) | Pending confirmation of VPS proxy setup |

### 1.2 Backend (`apps/api` & `packages/config`)
| Package | Pinned Version | Purpose |
|---|---|---|
| `express` | `5.3.0` | HTTP API & SPA/SEO server |
| `prisma` | `7.10.1` | Prisma 7 CLI (devDep) |
| `@prisma/client` | `7.10.1` | Prisma 7 client |
| `@prisma/adapter-pg` | `7.10.1` | Required Prisma 7 PG driver adapter |
| `pg` | `8.23.1` | PostgreSQL driver |
| `zod` | `4.6.7` | Request, env, and block validation |
| `argon2` | `0.45.3` | `argon2id` password hashing |
| `pino` | `10.4.0` | Structured logging |
| `pino-http` | `11.0.0` | Express request logging |
| `helmet` | `9.0.0` | Security headers & CSP |
| `express-rate-limit` | `8.7.6` | Login & form rate limiting |
| `cookie-parser` | `1.4.7` | Session & CSRF cookie parsing |
| `multer` | `2.5.0` | Multipart file uploads |
| `sharp` | `0.35.6` | WebP variants & EXIF stripping |
| `nodemailer` | `11.4.1` | SMTP email delivery |
| `sanitize-html` | `2.19.0` | Server-side rich-text sanitization |
| `dotenv` | `18.0.10` | Explicit env loading (`prisma.config.ts`) |

### 1.3 Frontend (`apps/web`, `apps/admin`, `packages/blocks`)
| Package | Pinned Version | Purpose |
|---|---|---|
| `react` | `19.3.1` | UI library |
| `react-dom` | `19.3.1` | DOM renderer |
| `react-router-dom` | `7.18.8` | Client-side routing |
| `@tanstack/react-query` | `5.109.0` | Server state & caching |
| `react-hook-form` | `7.94.0` | Forms |
| `@hookform/resolvers` | `7.1.0` | Zod resolver for RHF |
| `vite` | `8.4.6` | Bundler & dev server |
| `@vitejs/plugin-react` | `6.4.0` | Vite React plugin |
| `tailwindcss` | `4.3.5` | Styling with CSS variables |
| `@tailwindcss/vite` | `4.3.5` | Tailwind v4 Vite plugin |
| `@tiptap/react` | `3.35.3` | Rich-text editor |
| `@tiptap/starter-kit` | `3.35.3` | Tiptap core extensions |
| `@dnd-kit/core` | `6.3.1` | Drag-and-drop (blocks, menus, gallery) |
| `@dnd-kit/sortable` | `10.0.0` | Sortable lists & grids |
| `lucide-react` | `1.96.0` | Icons |

### 1.4 Tooling & Testing
| Package | Pinned Version | Purpose |
|---|---|---|
| `typescript` | `5.8.3` | Strict TS (pinned to 5.8.x for ecosystem plugin stability) |
| `eslint` | `9.39.5` | Linter (flat config, matches Sapphire) |
| `typescript-eslint` | `8.79.0` | TS ESLint rules |
| `prettier` | `3.10.3` | Code formatter |
| `prettier-plugin-tailwindcss` | `0.8.1` | Class sorting |
| `turbo` | `2.11.18` | Monorepo task runner |
| `tsx` | `4.23.17` | TypeScript runner for seed/CLI |
| `vitest` | `5.1.2` | Unit & API tests |
| `supertest` | `7.3.2` | Express HTTP assertions |
| `@playwright/test` | `1.66.1` | End-to-end browser tests |

---

## 2. Database Schema (PostgreSQL 18 + Prisma 7)

Prisma 7 configuration:
- `prisma.config.ts` at repo root pointing to `prisma/schema.prisma` and `env("DATABASE_URL")`.
- `prisma/schema.prisma` uses `provider = "postgresql"` without `url` in `datasource`, and `PrismaPg` adapter in `apps/api/src/db.ts`.
- All timestamps use `@db.Timestamptz(3)` (stored UTC, formatted `Asia/Kolkata` in UI).
- Soft deletes use `deletedAt DateTime? @db.Timestamptz(3)`.

### Core Models (24 Tables)

1. **`users`** (`User`): `id` (cuid/uuid), `email` (unique), `name`, `passwordHash` (argon2id), `role` (`SUPER_ADMIN | EDITOR | AUTHOR`), `isActive`, `failedLoginAttempts`, `lockedUntil`, `lastLoginAt`, `createdAt`, `updatedAt`, `deletedAt`.
2. **`sessions`** (`Session`): `id` (random token hash or session id), `userId` (FK -> `users`), `csrfToken`, `ip`, `userAgent`, `expiresAt`, `createdAt`, `lastActiveAt`. Index on `userId`, `expiresAt`.
3. **`password_reset_tokens`** (`PasswordResetToken`): `id`, `userId` (FK -> `users`), `tokenHash` (unique), `expiresAt`, `usedAt`, `createdAt`.
4. **`pages`** (`Page`): `id`, `title`, `slug` (unique, supports nested e.g. `programs/education`, `""` or `"home"` for home), `isHome` (boolean), `template` (`DEFAULT | FULL_WIDTH | LANDING`), `status` (`DRAFT | SCHEDULED | PUBLISHED | ARCHIVED`), `version` (int, optimistic concurrency), `draftBlocks` (`Json`), `publishedBlocks` (`Json?`), `seoTitle`, `seoDescription`, `shareImageId` (FK -> `media`), `noindex` (boolean), `scheduledAt`, `publishedAt`, `createdById` (FK -> `users`), `updatedById` (FK -> `users`), `createdAt`, `updatedAt`, `deletedAt`. Indexes on `slug`, `status`, `publishedAt`.
5. **`page_revisions`** (`PageRevision`): `id`, `pageId` (FK -> `pages`), `version`, `title`, `blocks` (`Json`), `createdById` (FK -> `users`), `createdAt`.
6. **`menus`** (`Menu`): `id`, `key` (unique: `header`, `footer`), `name`, `updatedAt`.
7. **`menu_items`** (`MenuItem`): `id`, `menuId` (FK -> `menus`), `parentId` (self-FK -> `menu_items`, max 2 levels), `label`, `linkType` (`PAGE | POST | PROGRAM | ALBUM | EXTERNAL`), `targetId` (nullable string), `externalUrl` (nullable), `openInNewTab`, `sortOrder`. Index on `menuId`, `parentId`, `sortOrder`.
8. **`media_folders`** (`MediaFolder`): `id`, `name`, `parentId` (self-FK), `createdAt`.
9. **`media`** (`Media`): `id`, `folderId` (FK -> `media_folders`), `filename` (random server filename), `originalName`, `mimeType`, `kind` (`IMAGE | PDF`), `sizeBytes`, `width`, `height`, `variants` (`Json` — `{ thumb, medium, large }` WebP paths), `altText`, `caption`, `tags` (`String[]`), `consentOnFile` (boolean, default `false`), `uploadedById` (FK -> `users`), `createdAt`, `updatedAt`, `deletedAt`.
10. **`albums`** (`Album`): `id`, `title`, `slug` (unique), `description`, `coverMediaId` (FK -> `media`), `eventDate`, `location`, `programId` (FK -> `programs`, optional), `status` (`DRAFT | SCHEDULED | PUBLISHED | ARCHIVED`), `publishedAt`, `sortOrder`, `createdAt`, `updatedAt`, `deletedAt`.
11. **`album_items`** (`AlbumItem`): `id`, `albumId` (FK -> `albums`), `mediaId` (FK -> `media`), `caption`, `altTextOverride`, `sortOrder`, `createdAt`. Unique `(albumId, mediaId)`.
12. **`programs`** (`Program`): `id`, `title`, `slug` (unique), `summary`, `body` (`Json` / sanitized HTML), `coverMediaId` (FK -> `media`), `status`, `publishedAt`, `sortOrder`, `seoTitle`, `seoDescription`, `createdAt`, `updatedAt`, `deletedAt`.
13. **`categories`** (`Category`): `id`, `name`, `slug` (unique), `createdAt`.
14. **`posts`** (`Post`): `id`, `title`, `slug` (unique), `excerpt`, `body`, `coverMediaId` (FK -> `media`), `categoryId` (FK -> `categories`), `authorId` (FK -> `users`), `status`, `scheduledAt`, `publishedAt`, `seoTitle`, `seoDescription`, `createdAt`, `updatedAt`, `deletedAt`.
15. **`events`** (`Event`): `id`, `title`, `slug` (unique), `summary`, `body`, `coverMediaId` (FK -> `media`), `venue`, `startAt`, `endAt`, `status`, `publishedAt`, `sortOrder`, `createdAt`, `updatedAt`, `deletedAt`.
16. **`team_members`** (`TeamMember`): `id`, `name`, `roleTitle`, `group` (`TEAM | TRUSTEE`), `bio`, `photoMediaId` (FK -> `media`), `status`, `sortOrder`, `createdAt`, `updatedAt`, `deletedAt`.
17. **`testimonials`** (`Testimonial`): `id`, `quote`, `authorName`, `authorRole`, `photoMediaId` (FK -> `media`), `consentOnFile` (boolean), `status`, `sortOrder`, `createdAt`, `updatedAt`, `deletedAt`.
18. **`partners`** (`Partner`): `id`, `name`, `websiteUrl`, `logoMediaId` (FK -> `media`), `status`, `sortOrder`, `createdAt`, `updatedAt`, `deletedAt`.
19. **`documents`** (`Document`): `id`, `title`, `category` (`ANNUAL_REPORT | CERTIFICATE | POLICY | OTHER`), `fiscalYear`, `mediaId` (FK -> `media` PDF), `status`, `publishedAt`, `sortOrder`, `createdAt`, `updatedAt`, `deletedAt`.
20. **`forms`** (`Form`): `id`, `key` (unique: `contact`, `volunteer`, or custom), `title`, `description`, `fields` (`Json` — Zod-validated field definitions), `notifyEmail`, `consentText`, `status`, `createdAt`, `updatedAt`, `deletedAt`.
21. **`form_submissions`** (`FormSubmission`): `id`, `formId` (FK -> `forms`), `data` (`Json`), `isRead` (boolean), `notes`, `ipHash`, `emailSent` (boolean), `emailError`, `createdAt`, `deletedAt`.
22. **`settings`** (`Setting`): `key` (PK: `site`, `header`, `footer`, `theme`, `seo`, `donate`, `maintenance`), `value` (`Json`), `updatedById` (FK -> `users`), `updatedAt`.
23. **`redirects`** (`Redirect`): `id`, `fromPath` (unique), `toPath`, `statusCode` (default `301`), `isActive`, `createdAt`, `updatedAt`.
24. **`audit_logs`** (`AuditLog`): `id`, `userId` (FK -> `users`, nullable), `action`, `resource`, `resourceId`, `summary`, `before` (`Json?`), `after` (`Json?`), `ip`, `createdAt`. Index on `resource`, `createdAt`.

---

## 3. Block Types (`packages/shared` & `packages/blocks`)

Every block conforms to:
```ts
{
  id: string;        // uuid
  type: BlockType;
  version: 1;
  hidden: boolean;
  settings: {
    background: 'white' | 'mist' | 'ink' | 'leaf';
    spacing: 'compact' | 'normal' | 'spacious';
    alignment: 'left' | 'center';
  };
  data: Record<string, unknown>; // Discriminated-union Zod schema per type
}
```

| # | `type` | Key Data Fields |
|---|---|---|
| 1 | `hero` | `heading`, `subheading`, `mediaId`, `primaryCta { label, link }`, `secondaryCta?` |
| 2 | `rich_text` | `content` (Tiptap JSON / sanitized HTML), `maxWidth` (`narrow \| normal`) |
| 3 | `image` | `mediaId`, `caption?`, `altOverride?`, `aspectRatio` (`auto \| 16:9 \| 4:3`) |
| 4 | `image_with_text` | `heading`, `body`, `mediaId`, `imagePosition` (`left \| right`), `cta?` |
| 5 | `gallery` | `heading?`, `albumId?` or `mediaIds[]`, `columns` (`2 \| 3 \| 4`) |
| 6 | `video_embed` | `provider` (`youtube \| vimeo`), `videoId` (validated ID only), `title`, `caption?` |
| 7 | `impact_numbers` | `heading?`, `items[] { value, label, note? }` (placeholder-safe, never invented) |
| 8 | `cards_grid` | `heading?`, `columns` (`2 \| 3`), `cards[] { title, body, mediaId?, link? }` |
| 9 | `programs_list` | `heading?`, `limit`, `showSummary` |
| 10 | `latest_news` | `heading?`, `categoryId?`, `limit` |
| 11 | `upcoming_events` | `heading?`, `limit`, `includePast` |
| 12 | `team` | `heading?`, `group` (`ALL \| TEAM \| TRUSTEE`) |
| 13 | `testimonials` | `heading?`, `limit` (only `consentOnFile = true` rendered) |
| 14 | `partner_logos` | `heading?`, `limit` |
| 15 | `timeline` | `heading?`, `milestones[] { year, title, description }` |
| 16 | `faq` | `heading?`, `items[] { question, answer }` |
| 17 | `call_to_action` | `heading`, `body?`, `primaryCta`, `secondaryCta?` |
| 18 | `donate_details` | `heading`, `intro`, `showBank`, `showUpi`, `showQr`, `note?` (reads `settings.donate`) |
| 19 | `downloads` | `heading?`, `category?`, `documentIds[]?` |
| 20 | `form` | `formKey`, `heading?`, `intro?` |
| 21 | `map` | `heading?`, `address`, `embedUrl` (validated allowlisted map embed) or `lat`/`lng` |
| 22 | `spacer` | `size` (`sm \| md \| lg`) |

---

## 4. Phased Build Plan

### Phase 1 — Scaffold, Docker Dev, Database, Health Check
- Initialize pnpm monorepo (`pnpm-workspace.yaml`, `turbo.json`, root `package.json`, `.nvmrc`, `tsconfig.base.json`, `eslint.config.mjs`, `.prettierrc.json`).
- Create `packages/config` (Zod env loader), `packages/shared`, `packages/blocks`, `apps/api` (Express 5 + Pino + Helmet + `/api/v1/health`), `apps/web` (Vite + React + Tailwind v4), `apps/admin` (Vite + React + Tailwind v4).
- Set up `prisma.config.ts`, initial `prisma/schema.prisma`, `@prisma/adapter-pg`, `db:migrate`, `db:seed` (idempotent), `admin:create` CLI.
- Add `compose.yaml` + `compose.dev.yaml` (app with hot reload, `postgres:18-alpine`, `mailpit`), `.env.example`, and GitHub Actions `ci.yml`.
- **Done when:** Clean clone boots via Docker Compose, migrations + seed + `admin:create` succeed, `/api/v1/health` returns `{ data: { status: "ok", db: "ok" } }`.

### Phase 2 — Auth, Roles, Users, Admin Shell, Audit Log
- Implement PostgreSQL `sessions` (httpOnly, Secure, SameSite=Lax), CSRF double-submit/header token on writes, `argon2id`, rate limit + 15-min lockout after failed logins, `password_reset_tokens` via SMTP/Mailpit.
- Implement RBAC middleware (`SUPER_ADMIN`, `EDITOR`, `AUTHOR`) enforced on all `/api/v1/admin/*` routes.
- Build Users CRUD (Super Admin), Audit Log viewer, and Admin UI shell (login, forgot/reset password, sidebar navigation, dashboard summary).
- **Done when:** Auth, CSRF, lockout, and RBAC permission tests pass in Vitest + Supertest and login works in browser.

### Phase 3 — Media Library & Image Processing
- Implement `POST /api/v1/admin/media/upload` with Multer (real magic-byte file type check for JPG/PNG/WebP/PDF, size/pixel limits, random server filenames, no SVG).
- Process images with `sharp` into `thumb`, `medium`, `large` WebP variants and strip EXIF/GPS metadata; never serve originals publicly.
- Implement folders, search, tags, `consentOnFile` flag, "Used in" reference tracking, and delete protection when in use.
- Build Media Library UI in `apps/admin`.
- **Done when:** Upload limits, magic-byte validation, EXIF stripping, WebP variants, and in-use delete protection pass tests and work in UI.

### Phase 4 — Pages, Block Builder, Revisions, Preview
- Implement `pages` & `page_revisions` APIs (CRUD, duplicate, soft delete/restore, draft vs published separation, 301 redirect on published slug change, optimistic `version` concurrency check, scheduled status check).
- Build Zod schemas & renderers for all 22 block types in `packages/shared` and `packages/blocks`, with Tiptap rich-text & `sanitize-html`.
- Build Page Editor in `apps/admin` (dnd-kit block list, block settings panel, 10s draft autosave, unsaved-changes warning, desktop/tablet/mobile live preview, revision history & restore).
- **Done when:** A page can be created, edited with blocks, previewed, published, and viewed live.

### Phase 5 — Menus, Header, Footer, Settings, Redirects
- Implement `menus` & `menu_items` (2-level dropdowns, internal ID links hiding unpublished targets, dnd-kit reorder).
- Implement `settings` (`site`, `header`, `footer`, `theme` with contrast warning, `seo`, `maintenance`), `redirects` CRUD, and SMTP test button.
- Wire public header (logo, menu, up to 2 CTA buttons, optional announcement bar) and footer.
- **Done when:** Navbar, header, footer, theme tokens, and redirects are fully editable in admin and reflected on the public site.

### Phase 6 — Gallery (Priority)
- Implement `albums` & `album_items` APIs (album metadata, bulk upload, reorder, caption/alt edit, move between albums, bulk delete, `consentOnFile` publish warning).
- Build Admin Gallery manager and Public Gallery (year/program filters, responsive grid, lazy loading, pagination, accessible lightbox with keyboard + swipe).
- **Done when:** Bulk upload and mobile/desktop lightbox work end-to-end.

### Phase 7 — NGO Content Types, Forms, Donate
- Implement CRUD + ordering + draft/publish for `programs`, `posts` + `categories`, `events`, `team_members`, `testimonials` (consent flag), `partners`, `documents`.
- Implement `forms` builder + `form_submissions` (DB-first save then SMTP notify, honeypot, rate limit, optional Turnstile, CSV export with formula-injection escaping, read/notes/delete).
- Implement `donate` settings (Super Admin only, audit-logged) and public Donate page (bank details, UPI ID, QR code, documents).
- **Done when:** All NGO CRUD, form submission/CSV export, and Super-Admin-only donate updates pass tests and work in UI.

### Phase 8 — Public Design Polish, SEO, Accessibility
- Self-host `Anek Latin` and `Noto Sans`, apply CITC Foundation design tokens (`ink`, `leaf`, `marigold`, `mist`, `white`), 1200px container, varied section layouts, reduced-motion support.
- Implement Express HTML meta/OG injection for public routes, `sitemap.xml`, `robots.txt`, real 404s, and admin code-splitting.
- Seed default pages (Home, About, Programs, Gallery, News & Events, Get Involved, Donate, Contact, Privacy, Terms, 404) with clearly marked placeholder text.
- Run Playwright E2E + Lighthouse mobile/desktop audits (target 90+ Performance, Accessibility, SEO) and WCAG 2.2 AA verification from 360px+.
- **Done when:** Section 6.4 quality bar and Playwright E2E suite pass.

### Phase 9 — Production Docker, Deploy, Backup, Restore, Docs
- Multi-stage production `Dockerfile` (non-root user, no devDeps), `compose.prod.yml` (`citc-foundation` project, `127.0.0.1:${APP_PORT}`, private DB network, `pgdata18` at `/var/lib/postgresql`, `uploads` volume, memory limits, log rotation).
- Add proxy config for `citcfoundation.com` (`MAX_UPLOAD_MB` matched), `scripts/deploy.sh` (dirty-check, backup, commit-tagged build, `prisma migrate deploy`, healthcheck + rollback), `scripts/backup.sh` (7 daily / 4 weekly), `scripts/restore.sh` (typed confirmation).
- Deliver `README.md`, `docs/DEPLOYMENT.md`, `docs/BACKUP_RESTORE.md`, and `docs/ADMIN_GUIDE.md`.
- Rehearse backup, restore into a separate DB, and rollback locally.
- **Done when:** Production stack, backup/restore, and rollback rehearsal succeed.
