# Technical Plan: 009-platform-devops-testing-ux

- **Spec Reference:** [`./spec.md`](./spec.md)
- **Constitution Check:** Enforces Principle IV (fail-fast migrations), Principle V (editorial A11y, i18n/RTL, dark mode), Principle VI (complete CI gates, backend/frontend test suites, working Docker prod stack).

---

## 1. Infrastructure & Docker Plan
1. **`docker-compose.prod.yml`:**
   - Replace `postgres:17-alpine` with `mcr.microsoft.com/mssql/server:2022-latest` (`ACCEPT_EULA=Y`, `MSSQL_PID=Express`, `SA_PASSWORD=${MSSQL_SA_PASSWORD}`, persistent volume `mssql_prod_data`, `sqlcmd` healthcheck).
   - Inject `ConnectionStrings__DefaultConnection` (SQL Server), `StripeSettings__SecretKey`, `StripeSettings__WebhookSecret`, `EmailSetting__Host/Port/Username/From/Password/BaseUrl`, `Hangfire__UseInMemory=false`, `Cors__AllowedOrigins__0=https://${DOMAIN}`.
   - Update `.env.example` to match 1:1 with `docker-compose.prod.yml`.
2. **`Caddyfile`:** Route `/hubs/*`, `/api/v1/emails/stream*`, `/api/v1/checkout/webhook`, `/health`, and `/hangfire*` directly to `api:8080`, and all remaining routes to `web:3000`.
3. **`backend/Dockerfile`:** Add `USER $APP_UID` (built-in .NET 10 non-root user) with writable `/app/wwwroot/images` ownership and `HEALTHCHECK CMD curl -f http://localhost:8080/health || exit 1` (or lightweight TCP/HTTP probe).

## 2. Automated Testing Architecture
1. **Backend (`backend.Tests/backend.Tests.csproj`):**
   - Packages: `xunit`, `xunit.runner.visualstudio`, `Microsoft.AspNetCore.Mvc.Testing`, `FluentAssertions`, `Testcontainers.MsSql`, `Testcontainers.Redis` (with lightweight unit tests for validators/services that need no Docker).
   - Structure mirroring vertical slices: `Account/`, `Basket/`, `Categories/`, `Chat/`, `Checkout/`, `Comments/`, `Emails/`, `Favorites/`, `Orders/`, `Products/`, `Admin/`.
2. **Frontend (`frontend/`):**
   - Add `vitest`, `@vitejs/plugin-react`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`.
   - Unit test `apiClient.ts` (401 deduplicated refresh), `store.ts`, `variants.ts`, `BasketDrawer.tsx`, `ProductCard.tsx`, `CheckoutPage.tsx`.
   - Fix `frontend/e2e/full-site.spec.ts`: configure `RateLimiting:Disabled=true` in `Testing` environment to eliminate `setTimeout(25000)` waits, delete `E2E-Cat-*` in `afterAll`, and align `playwright.config.ts` baseURL with `env.PLAYWRIGHT_BASE_URL ?? http://localhost:3000`.
3. **CI Pipeline (`.github/workflows/ci.yml`):**
   - `backend-dotnet`: `dotnet build` + `dotnet test --filter Category!=Docker` (and integration job on Linux runner with Docker Testcontainers).
   - `frontend-nextjs`: `npm ci` + `npm run lint` + `npx tsc --noEmit` + `npm test` + `npm run build`.
   - `mobile-rn`: `npm ci` + `npm run typecheck` + `npm test`.

## 3. Global Web UX, SEO, A11y & Localization
- **Error/Loading Pages:** Add `not-found.tsx`, `error.tsx`, `global-error.tsx`, `loading.tsx` under `frontend/src/app/` styled in the CURATED editorial design system.
- **SEO:** Add `frontend/src/app/sitemap.ts` (dynamically fetching product IDs), `robots.ts` (disallowing `/admin`, `/account`, `/checkout`, `/orders`), and per-route `metadata` / `generateMetadata`.
- **A11y:** Upgrade `BasketDrawer.tsx` with `role="dialog"`, `aria-modal="true"`, Escape listener, backdrop click-to-close, and focus return; associate all `<label htmlFor>` with `<input id>`.
- **i18n/RTL & Dark Mode (`P3`):** Introduce `next-intl` (Web) + `i18next` (Mobile) with `en.json` and `ar.json` (`dir="rtl"`), currency formatting hook, and CSS custom-property dark theme tokens (`--bg-surface`, `--ink-primary`) in `globals.css` and `mobile/src/theme/tokens.ts`.

## 4. Observability Plan
- Add `CorrelationIdMiddleware` (`X-Correlation-Id` header + `ILogger.BeginScope`) and OpenTelemetry (`OpenTelemetry.Extensions.Hosting`, ASP.NET Core + EF Core + HttpClient instrumentation) toggled via `OTEL_EXPORTER_OTLP_ENDPOINT`.
