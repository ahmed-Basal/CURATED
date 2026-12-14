# Feature Specification: 001-auth-identity-rbac

- **Feature ID:** `001`
- **Status:** `Partial / Needs Hardening`
- **Priority:** `P0 (Critical)`
- **Platforms:** `Backend (.NET 10)` · `Web (Next.js 15)` · `Mobile (Expo RN)`

---

## 1. Overview & Business Value
Manages user registration, email verification, authentication (JWT + rotating 64-byte refresh tokens), password lifecycle, user profile & address book, session security, and Role-Based Access Control (`Admin`, `Customer`).

## 2. Current State (As-Built Audit)
- **Backend (`backend/Account/`):**
  - Entities: `AppUser : IdentityUser`, `Address` (1:1 unique on `AppUserId`), `RefreshToken`.
  - Endpoints (13): `POST /auth/register`, `GET /auth/activate-email`, `POST /auth/login`, `POST /auth/refresh-token`, `POST /auth/revoke-token`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `POST /auth/change-password`, `POST /auth/resend-verification`, `GET /account/me`, `PUT /account/address`, `GET /admin/users`, `PUT /admin/users/{userId}/role`.
  - Background Jobs: `ExpiredTokenCleanupJob` (daily cleanup of expired/revoked refresh tokens >30d and expired verification codes >20m).
  - Helpers: `AuthHelpers.cs` (HMAC-SHA512 JWT + 64-byte refresh token + `HttpOnly`, `SameSite=Lax` cookies), `RoleSeeder.cs`.
- **Web (`frontend/src/account/`):**
  - Pages: `LoginPage`, `RegisterPage`, `ActivateEmailPage`, `ForgotPasswordPage`, `ResetPasswordPage`, `AccountPage`.
  - BFF Proxy (`frontend/src/app/api/v1/[...path]/route.ts`) & `apiClient.ts` deduplicated 401 refresh.
- **Mobile (`mobile/app/auth/`, `mobile/app/account.tsx`):**
  - Screens: `login.tsx`, `register.tsx`, `activate.tsx`, `forgot-password.tsx` (with inline reset step), `account.tsx`.
  - Storage: `secureStorage.ts` (`expo-secure-store` on native, `localStorage` on web), RTK Query `baseQueryWithReauth`.

## 3. Identified Gaps, Bugs & Missing Capabilities
### Security Vulnerabilities (`P0`)
1. **Password Reset Account Takeover:** `backend/Account/Commands/ForgotPassword.cs:14,44-47` returns the generated 6-digit `Code` directly in the unauthenticated HTTP 200 JSON response, and `frontend/src/account/pages/ForgotPasswordPage.tsx:19` puts it in the URL query string.
2. **Unauthenticated `change-password`:** `backend/Account/Commands/ChangePassword.cs:48-60` has no `.RequireAuthorization()`, no `"auth"` rate limit, takes `Email` from body instead of JWT, and reveals `"User not found."`.
3. **State-Changing `GET /auth/activate-email`:** `backend/Account/Commands/ActivateEmail.cs:75-97` mutates user state and issues tokens via GET with no `"auth"` rate limit (brute-forceable 6-digit code) and only sets cookies (blocking mobile auto-login).
4. **Rate-Limiter IP Spoofing:** `backend/Program.cs:111-127` clears `KnownNetworks`/`KnownProxies`, trusting arbitrary client-supplied `X-Forwarded-For` headers to bypass both global (`80/30s`) and `"auth"` (`15/60s`) rate limits.
5. **Permissive Production CORS Fallback:** `backend/Program.cs:149-151` allows any origin with credentials if `Cors:AllowedOrigins` is omitted.
6. **Hardcoded Seeded Credentials & Demo Buttons:** `backend/Account/RoleSeeder.cs:24-25,52-53` seeds `admin@shopping.com`/`Admin@123456` in all environments; Web `LoginPage.tsx:138-162` & Mobile `login.tsx:123-149` hardcode quick-fill admin credentials in production UI.
7. **JWT & Refresh Token Hygiene:**
   - `ValidateAudience = false` (`Program.cs:83`).
   - JWT expires in 24h (`AuthHelpers.cs:39`) while `authToken` cookie expires in 1h (`AuthHelpers.cs:77`).
   - `ResetPassword`, `ChangePassword`, and `UpdateUserRole` do **not** revoke active refresh tokens.
   - No refresh-token reuse detection (replay of revoked token does not invalidate token family).
   - `ForgotPassword` and `Register` collide on the single `AppUser.VerificationCode` column.
   - `Login.cs:39-46` mutates `IsFirstLogin` and checks `EmailConfirmed` *before* validating password (user enumeration).
   - `UpdateUserRole.cs:39-46` ignores `IdentityResult.Succeeded`.
   - `ResultErrorType.Unauthorized` drops error messages (`Shared/Result.cs:61`).

### Missing Features (`P1`–`P3`)
8. **Profile Management:** Cannot update `DisplayName`, `PhoneNumber`, or avatar (`PUT /api/v1/account/profile` missing).
9. **Multi-Address Book:** `Addresses` enforces 1:1 unique index on `AppUserId` — users cannot save multiple addresses (Home, Work, Billing) or pick a default.
10. **Account Deletion & GDPR Export:** No `DELETE /api/v1/account/me` or personal data export endpoint.
11. **Active Sessions Management:** Users cannot view or revoke active sessions/devices (`GET /api/v1/account/sessions`, `DELETE /api/v1/account/sessions/{id}`).
12. **OAuth / Social Login & 2FA/MFA (`P3`):** No Google/Apple sign-in and no TOTP authenticator 2FA (especially important for Admin accounts).
13. **Schema & UI Polish:** Missing index on `RefreshTokens.Token`; unused `AppUser.IsFirstLogin` & redundant `IsEmailConfirmed`; Web `AccountPage.tsx:184,221` displays errors in green; Mobile lacks `?next=` post-login redirect and unconfirmed-email link on Login.

## 4. User Stories & Acceptance Criteria
### US-1: Secure Password Reset Without Code Leakage
- **As a** Customer, **I want** password reset codes sent strictly via email and never returned in API responses, **so that** attackers cannot hijack my account.
- `AC-1.1`: `POST /api/v1/auth/forgot-password` returns a generic `200 OK` message (`"If an account exists, a reset code has been sent."`) without `code`, whether or not the email exists.
- `AC-1.2`: `POST /api/v1/auth/reset-password` revokes all active `RefreshTokens` for that user upon success.

### US-2: Authenticated Password Change & Session Revocation
- **As a** Customer, **I want** `change-password` to require my active session and log out other compromised sessions, **so that** my account stays protected.
- `AC-2.1`: `POST /api/v1/auth/change-password` requires JWT auth, reads `UserId` from claims (ignoring any body email), is rate-limited by `"auth"`, and revokes all other active refresh tokens.

### US-3: Profile Editing & Multi-Address Book
- **As a** Customer, **I want** to edit my display name/phone and save multiple shipping addresses with one marked default, **so that** checkout is fast for home or office deliveries.
- `AC-3.1`: `PUT /api/v1/account/profile` updates `DisplayName` and `PhoneNumber` with FluentValidation.
- `AC-3.2`: `GET/POST/PUT/DELETE /api/v1/account/addresses` allows saving up to 10 addresses per user with a single `IsDefault = true` toggle.

### US-4: Self-Service Account Deletion & Active Sessions
- **As a** Customer, **I want** to see my active sessions and delete my account if I choose, **so that** I control my privacy.
- `AC-4.1`: `DELETE /api/v1/account/me` requires current password confirmation, anonymizes historical orders (`BuyerEmail = "deleted@curated.invalid"`), revokes all tokens, and soft/hard deletes PII.

## 5. Functional Requirements
- `FR-01`: Remove `Code` from `ForgotPassword.Response` and use separate columns/purposes for email verification vs. password reset tokens (hashed at rest with SHA-256).
- `FR-02`: Change `activate-email` to `POST /api/v1/auth/activate-email` (keep temporary deprecated redirect/compat if needed), apply `"auth"` rate limiter, and return `{ token, refreshToken, refreshTokenExpiration }` in JSON alongside HttpOnly cookies so Mobile can auto-login.
- `FR-03`: Apply `"auth"` rate limiter to `refresh-token`, `revoke-token`, `activate-email`, and `change-password`.
- `FR-04`: Check `IdentityResult.Succeeded` in `UpdateUserRole` and revoke target user's refresh tokens upon role change.
- `FR-05`: Add `PUT /api/v1/account/profile`, multi-address CRUD (`/api/v1/account/addresses`), session management (`/api/v1/account/sessions`), and account deletion (`DELETE /api/v1/account/me`).
- `FR-06`: Gate demo quick-fill buttons behind `NEXT_PUBLIC_ENABLE_DEMO_LOGIN=true` / `EXPO_PUBLIC_ENABLE_DEMO_LOGIN=true`, and skip default hardcoded password seeding in Production unless `Seed:EnableDemoAccounts=true`.

## 6. Non-Functional Requirements
- `NFR-01` (Security): Validate JWT `Audience`, align access token lifetime (`15m`–`60m`) with cookie expiry, implement refresh-token reuse detection (revoking entire token family on replay), and fail closed on empty `Cors:AllowedOrigins` in Production.
- `NFR-02` (Performance): Add unique non-clustered index on `RefreshTokens.Token`.
- `NFR-03` (Parity): Both Web and Mobile support profile editing, multi-address selection, `?next=` redirect, and standalone `/auth/reset-password`.

## 7. Edge Cases & Failure Modes
- Expired or already-used 6-digit code returns `400` without leaking whether the user exists.
- Replayed revoked refresh token revokes all active tokens for that `AppUserId` and returns `401`.
- Deleting the default address promotes the next most recent address (if any) to default.
