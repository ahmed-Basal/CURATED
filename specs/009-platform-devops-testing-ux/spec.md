# Feature Specification: 009-platform-devops-testing-ux

- **Feature ID:** `009`
- **Status:** `Partial / Broken Prod Compose & Zero Backend/Web Unit Tests`
- **Priority:** `P0 (Broken Prod Docker & Missing Test Gates)` / `P2 (SEO, A11y, Error Pages)` / `P3 (i18n/RTL & Dark Mode)`
- **Platforms:** `Infra (Docker/Caddy/CI/Azure)` · `Backend (.NET 10)` · `Web (Next.js 15)` · `Mobile (Expo RN)`

---

## 1. Overview & Business Value
Ensures CURATED is genuinely production-ready, self-hostable, verifiable in CI, accessible, discoverable by search engines, and globally extensible across languages and themes.

## 2. Current State (As-Built Audit)
- **Docker & Deploy:** `docker-compose.yml` (local dev SQL Server 2022 + Redis 7 + API + Web), `docker-compose.prod.yml` (Caddy + Postgres + Redis + API + Web), `Caddyfile`, `deploy/setup-vm.sh`, `backend/Dockerfile`, `frontend/Dockerfile`.
- **CI/CD:** `.github/workflows/ci.yml` (runs `dotnet build`, Next.js `tsc` + `build`, Mobile `typecheck` + `npm test`), `.github/workflows/build-android-apk.yml`.
- **Testing:**
  - Backend: **0 unit tests, 0 integration tests** (only `backend/api.csproj` exists in `CURATED.slnx`).
  - Frontend: **0 unit/component tests**; 1 Playwright E2E file (`frontend/e2e/full-site.spec.ts`, 500 lines).
  - Mobile: 9 `node:test` unit tests; 1 non-asserting web audit script.
- **Global Web UX:** Static root metadata only, light-only theme, English/USD only, no `not-found.tsx`/`error.tsx`/`loading.tsx`.

## 3. Identified Gaps, Bugs & Missing Capabilities
### Critical Infrastructure & Quality Blockers (`P0`)
1. **Broken `docker-compose.prod.yml` & `.env.example` (`docker-compose.prod.yml:19-68`):** Provisions `postgres:17-alpine` with an Npgsql connection string even though `backend/api.csproj` was migrated exclusively to SQL Server (`Microsoft.EntityFrameworkCore.SqlServer`). Running `deploy/setup-vm.sh` crashes immediately. Also omits `StripeSettings__*`, `EmailSetting__Host/Port`, `Hangfire__UseInMemory`, and `AdminSeed/CustomerSeed` env vars.
2. **Zero Backend Automated Tests:** No xUnit / `WebApplicationFactory` project exists anywhere in the repo, and `.github/workflows/ci.yml` never runs `dotnet test`.
3. **Zero Frontend Unit/Component Tests & Flaky Playwright E2E:**
   - No Vitest/Jest/RTL in `frontend/package.json`.
   - `frontend/e2e/full-site.spec.ts:252,375,430` relies on brittle `setTimeout(22000)`/`25000` waits, leaks `E2E-Cat-*` categories without cleanup (`lines 450-460`), defaults `playwright.config.ts:15` to port `3002` instead of `3000`, and is not run in CI.
4. **Startup Migration Swallowing & Container Hardening:**
   - `backend/Program.cs:310-324` swallows fatal migration exceptions and starts serving requests against a broken DB; `line 58` suppresses `PendingModelChangesWarning`.
   - `backend/Dockerfile` runs as `root` with no `HEALTHCHECK`; `backend/api.csproj:8` sets `<DockerDefaultTargetOS>Windows</DockerDefaultTargetOS>` and includes redundant `Microsoft.AspNetCore.OpenApi` alongside Swashbuckle.
   - `Caddyfile` only routes `/hubs/*` and `/api/v1/emails/stream*` to `api:8080`, missing `/health`, `/hangfire`, and `/api/v1/checkout/webhook` if hit directly.

### Missing Production UX & Enterprise Features (`P2`–`P3`)
5. **Missing Next.js Error & Loading Boundaries (`frontend/src/app/`):** No `not-found.tsx`, `error.tsx`, `global-error.tsx`, or route `loading.tsx`.
6. **Missing SEO Infrastructure (`frontend/`):** No `sitemap.ts`, `robots.ts`, dynamic `generateMetadata` per route/product, OpenGraph/Twitter cards, or JSON-LD structured data; `next.config.ts` disables image optimization globally.
7. **Accessibility (WCAG AA) Gaps:**
   - Web `BasketDrawer.tsx` lacks `role="dialog"`, `aria-modal="true"`, Escape-key close, backdrop-click close, and focus trap.
   - Web form `<label>` tags are not bound to `<input>` via `htmlFor`/`id`.
8. **Internationalization (i18n) & RTL (Arabic) (`P3`):** All strings are hardcoded English and currency is hardcoded USD (`formatUsd`). Zero `next-intl` / `i18next` or `dir="rtl"` layout support.
9. **Dark Mode (`P3`):** Light-only palette on Web and Mobile (`userInterfaceStyle: "light"`).
10. **Observability (`P2`–`P3`):** No OpenTelemetry tracing/metrics export, no structured correlation ID middleware, and no Sentry/Application Insights error reporting.

## 4. User Stories & Acceptance Criteria
### US-1: Working Self-Hosted Production Docker Stack
- **As a** Self-Hoster, **I want** `docker compose -f docker-compose.prod.yml up -d --build` to boot SQL Server 2022, Redis 7, API, Web, and Caddy cleanly on the first try, **so that** VPS deployment works as documented.
- `AC-1.1`: `docker-compose.prod.yml` uses `mcr.microsoft.com/mssql/server:2022-latest` with healthcheck, full Stripe/SMTP/Hangfire env vars, non-root `api` container with `HEALTHCHECK`, and updated `Caddyfile` & `.env.example`.

### US-2: Full-Stack CI Quality Gates
- **As a** Maintainer, **I want** CI to execute Backend xUnit integration tests, Frontend Vitest unit tests + lint + build, and Mobile unit tests on every push/PR, **so that** regressions like broken cart math or leaked reset codes are caught automatically.
- `AC-2.1`: `dotnet test CURATED.slnx` runs a dedicated `backend.Tests` project covering all 10 feature slices.
- `AC-2.2`: `frontend` runs `npm run lint`, `npm run typecheck`, and `npm test` (Vitest + RTL) in `.github/workflows/ci.yml`.

### US-3: Resilient Web UX, SEO & Accessibility
- **As a** Shopper, **I want** branded 404/error recovery pages, keyboard-accessible drawers (`Escape`, focus trap), proper form labels, and rich social previews when sharing product links, **so that** CURATED feels truly luxury-grade.
- `AC-3.1`: Pressing `Escape` or clicking the backdrop closes `BasketDrawer`; every form input has an accessible label; `/nonexistent` renders branded `not-found.tsx`.

## 5. Functional Requirements
- `FR-01`: Rewrite `docker-compose.prod.yml`, `.env.example`, and `Caddyfile` for SQL Server 2022 + complete env vars + `/health` & `/api/v1/checkout/webhook` routing.
- `FR-02`: Harden `backend/Dockerfile` (non-root user + `HEALTHCHECK`), fix `<DockerDefaultTargetOS>Linux</DockerDefaultTargetOS>`, remove unused `Microsoft.AspNetCore.OpenApi`, and make `Program.cs` fail fast on fatal migration errors.
- `FR-03`: Create `backend.Tests/` (xUnit + `WebApplicationFactory` + Testcontainers SQL Server/Redis or SQLite/in-memory harness) and add to `CURATED.slnx`.
- `FR-04`: Add Vitest + React Testing Library to `frontend/` and clean up Playwright E2E (dedicated test rate-limit bypass header/config in Test env instead of `setTimeout(25000)`, teardown created test entities).
- `FR-05`: Add `frontend/src/app/{not-found,error,global-error,loading,sitemap,robots}.tsx|ts` and WCAG AA fixes to `BasketDrawer` and forms.
- `FR-06` (`P3`): Add i18n/RTL (`en` + `ar`, currency formatter), Dark Mode tokens across Web & Mobile, and OpenTelemetry / Application Insights correlation IDs.

## 6. Non-Functional Requirements
- `NFR-01` (Security): Non-root containers, pinned base image digests/versions, zero secrets in repo or release notes.
- `NFR-02` (Reliability): Zero `setTimeout` sleeps in E2E suites; clean test teardown leaves DB untouched.

## 7. Edge Cases & Failure Modes
- Database unavailable during container startup → `Program.cs` retries transient errors (`EnableRetryOnFailure`), then exits non-zero if migration fails permanently so orchestrator restarts container instead of serving broken traffic.
