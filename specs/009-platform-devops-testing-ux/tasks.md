# Implementation Tasks: 009-platform-devops-testing-ux

- **Spec Reference:** [`./spec.md`](./spec.md)
- **Plan Reference:** [`./plan.md`](./plan.md)

---

## Phase 1 — Critical Infrastructure & CI Fixes (`P0`)
- [ ] **T001** `[P0]` `[INFRA]` Fix `docker-compose.prod.yml` and `.env.example` to replace PostgreSQL with SQL Server 2022 (`mssql/server:2022-latest`), add missing Stripe/SMTP/Hangfire/Seed env vars, and update `Caddyfile` routes (`docker-compose.prod.yml`, `.env.example`, `Caddyfile`).
- [ ] **T002** `[P0]` `[INFRA/BE]` Harden `backend/Dockerfile` with non-root `$APP_UID` and `HEALTHCHECK`, fix `<DockerDefaultTargetOS>Linux</DockerDefaultTargetOS>`, remove redundant `Microsoft.AspNetCore.OpenApi`, and make `Program.cs` fail fast on fatal migration errors (`backend/Dockerfile`, `backend/api.csproj`, `backend/Program.cs`).
- [ ] **T003** `[P0]` `[TEST]` Create `backend.Tests/backend.Tests.csproj` (xUnit + `WebApplicationFactory`), add it to `CURATED.slnx`, and add `dotnet test` to `.github/workflows/ci.yml`.
- [ ] **T004** `[P0]` `[TEST]` Add Vitest + React Testing Library to `frontend/` with initial tests for `apiClient`, `store`, `variants`, and `BasketDrawer`, and run `npm run lint` + `npm test` in `.github/workflows/ci.yml`.

## Phase 2 — E2E Hardening, Error Pages, SEO & A11y (`P2`)
- [ ] **T005** `[P2]` `[TEST]` Remove brittle `setTimeout(22000/25000)` waits from `frontend/e2e/full-site.spec.ts` (using `Testing` env rate-limit config), clean up created `E2E-Cat-*` test data, and align `playwright.config.ts` default port.
- [ ] **T006** `[P2]` `[WEB]` Add branded `not-found.tsx`, `error.tsx`, `global-error.tsx`, and `loading.tsx` in `frontend/src/app/`.
- [ ] **T007** `[P2]` `[WEB]` Add `frontend/src/app/sitemap.ts`, `robots.ts`, OpenGraph/Twitter tags, and dynamic route metadata.
- [ ] **T008** `[P2]` `[WEB]` Fix WCAG AA accessibility in `BasketDrawer.tsx` (`role="dialog"`, `aria-modal`, Escape key, backdrop click, focus trap) and bind all form `<label htmlFor>` to `<input id>`.

## Phase 3 — Observability, Dark Mode & i18n/RTL (`P3`)
- [ ] **T009** `[P3]` `[BE]` Add `CorrelationIdMiddleware` and optional OpenTelemetry OTLP tracing/metrics instrumentation (`backend/Shared/`, `backend/Program.cs`).
- [ ] **T010** `[P3]` `[WEB/MOB]` Implement Dark Mode theme toggle with CSS custom properties (`frontend/src/app/globals.css`) and dynamic tokens (`mobile/src/theme/tokens.ts`).
- [ ] **T011** `[P3]` `[WEB/MOB]` Add i18n (`en` + `ar` with `RTL` layout support) and multi-currency formatting across Web and Mobile.
