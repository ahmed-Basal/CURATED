# Technical Plan: 001-auth-identity-rbac

- **Spec Reference:** [`./spec.md`](./spec.md)
- **Constitution Check:** Enforces Principle I (CQRS handlers for `GetAllUsers`/`UpdateUserRole`), Principle II (Zero-Trust Security, no leaked reset codes, strict CORS/ForwardedHeaders, server-derived identity), Principle IV (indexes & column lengths), Principle V (Web/Mobile parity), Principle VI (xUnit + integration tests).

---

## 1. Architecture & Design Decisions
1. **Split & Hash One-Time Codes:** Replace the shared `AppUser.VerificationCode` / `CodeExpiry` with dedicated hashed fields or a `UserVerificationCode` table (`UserId`, `Purpose` = `EmailVerification | PasswordReset`, `CodeHash`, `ExpiresAt`, `ConsumedAt`, `Attempts`) so registration and forgot-password never collide and brute-force attempts are capped at 5 tries.
2. **Token Lifecycle & Family Reuse Detection:** Add `TokenFamilyId` (`Guid`) and `ReplacedByToken` (`string?`) to `RefreshToken`. Align JWT `Expires` (`60m`) with `authToken` cookie expiry (`60m`). On replay of a revoked token, execute `ExecuteUpdateAsync` revoking all tokens with the same `TokenFamilyId`.
3. **Trusted Proxy Configuration:** Bind `ForwardedHeaders:KnownProxies` / `KnownNetworks` from `appsettings` instead of clearing them unconditionally; on Azure App Service, trust only loopback/App Service ingress proxy headers.
4. **CQRS Compliance:** Refactor `GetAllUsers.cs` and `UpdateUserRole.cs` to use `IQueryHandler` / `ICommandHandler` returning `Result<T>`, and update `ResultExtensions.ToHttpResult()` in `backend/Shared/Result.cs` so `ResultErrorType.Unauthorized` returns `Results.Json(new ApiResponse(401, result.Error), statusCode: 401)`.

## 2. Data Model & Migrations
- **`AspNetUsers` (`AppUser`):**
  - Remove redundant `IsEmailConfirmed` and unused `IsFirstLogin`; add `MaxLength(100)` on `DisplayName`, optional `AvatarUrl` (`nvarchar(500)`).
- **`UserVerificationCodes` (New Table):**
  - `Id`, `AppUserId` (FK Cascade), `Purpose` (`nvarchar(32)`), `CodeHash` (`nvarchar(128)`), `ExpiresAt`, `ConsumedAt?`, `FailedAttempts` (`int`). Index `(AppUserId, Purpose)`.
- **`RefreshTokens`:**
  - Add `TokenFamilyId` (`uniqueidentifier`), `ReplacedByToken` (`nvarchar(256)?`), `UserAgent` (`nvarchar(256)?`), `IpAddress` (`nvarchar(64)?`).
  - Add **Unique Index `IX_RefreshTokens_Token`** on `Token`.
- **`Addresses`:**
  - Drop unique constraint on `AppUserId`; replace with non-unique index `IX_Addresses_AppUserId`.
  - Add `Label` (`nvarchar(50)` e.g. `"Home"`, `"Work"`), `IsDefault` (`bit`), `Phone` (`nvarchar(30)?`), and max lengths (`FirstName`/`LastName`/`City`/`State` `100`, `Street` `200`, `ZipCode` `30`).

## 3. API Contracts
| Method & Route | Auth Policy | Request DTO | Response DTO | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `POST /api/v1/auth/activate-email` | Anonymous; `"auth"` rate limit | `Command(Email, Code)` | `200`: `AuthTokenResponse(Token, RefreshToken, RefreshTokenExpiration)` + cookies | Replaces mutating `GET`; enables Mobile auto-login |
| `POST /api/v1/auth/forgot-password` | Anonymous; `"auth"` rate limit | `Command(Email)` | `200`: `Response(Message, EmailTrackingId?)` | **Removes `Code` from response**; generic message |
| `POST /api/v1/auth/change-password` | `RequireAuthorization()`; `"auth"` | `Command(OldPassword, NewPassword)` | `200`: `ApiResponse` | Derives user from JWT claims; revokes other refresh tokens |
| `PUT /api/v1/account/profile` | `RequireAuthorization()` | `Request(DisplayName, PhoneNumber?)` | `200`: `ProfileResponse` | New endpoint |
| `GET/POST/PUT/DELETE /api/v1/account/addresses` | `RequireAuthorization()` | `AddressRequest(Label, FirstName, LastName, Street, City, State, ZipCode, IsDefault)` | `200/201/204` | Multi-address CRUD (keep `PUT /account/address` as default-address compat) |
| `GET /api/v1/account/sessions` | `RequireAuthorization()` | — | `200`: `SessionDto[]` | Lists active refresh tokens (masked) |
| `DELETE /api/v1/account/sessions/{id:int}` | `RequireAuthorization()` | Route `id` | `204` | Revokes specific session |
| `DELETE /api/v1/account/me` | `RequireAuthorization()`; `"auth"` | `Request(CurrentPassword)` | `204` | Anonymizes orders, revokes tokens, deletes user |

## 4. Client Architecture (Web & Mobile)
- **Web (`frontend/src/account/`):**
  - Update `ForgotPasswordPage.tsx` to redirect to `/auth/reset-password?email=...` (no `code` param).
  - Update `ActivateEmailPage.tsx` to call `POST /api/v1/auth/activate-email`.
  - Update `AccountPage.tsx` with Profile Edit form, Multi-Address Book manager, Active Sessions list, Delete Account modal, and fix red/green status message styling (`lines 184, 221`).
  - Gate quick-fill buttons in `LoginPage.tsx` behind `process.env.NEXT_PUBLIC_ENABLE_DEMO_LOGIN === "true"`.
- **Mobile (`mobile/app/`):**
  - Add standalone `mobile/app/auth/reset-password.tsx` screen; update `activate.tsx` to auto-authenticate from JSON tokens returned by `POST /auth/activate-email`.
  - Add unconfirmed-email link on `login.tsx` and `?next=` return-path handling.
  - Add Profile Edit & Multi-Address Book UI to `mobile/app/account.tsx`.
  - Gate quick-fill buttons in `login.tsx` behind `EXPO_PUBLIC_ENABLE_DEMO_LOGIN`.

## 5. Security, Concurrency & Observability
- `Program.cs`: Enable `ValidateAudience = true` (`ValidAudience = config["Token:Audience"] ?? config["Token:Issuer"]`); fail fast or deny cross-origin when `Cors:AllowedOrigins` is empty in Production.
- `Login.cs`: Check password via `CheckPasswordSignInAsync` before `EmailConfirmed` check (or return generic `"Invalid credentials or unconfirmed account"` with lockout enabled).
- Log security events (failed logins, token reuse detection, password resets, role changes) via structured `ILogger`.

## 6. Verification & Testing Strategy
- **Backend (`backend.Tests/Account/`):** Unit + `WebApplicationFactory` integration tests verifying: `forgot-password` never leaks code, `change-password` rejects anonymous & revokes sessions, `activate-email` rejects `GET` / brute-force, refresh-token reuse revokes family, multi-address default switching, and `UpdateUserRole` error handling.
- **Web & Mobile:** Playwright E2E covering full forgot→reset, change password, profile edit, and multi-address checkout; Mobile RTK Query `baseQueryWithReauth` unit tests.
