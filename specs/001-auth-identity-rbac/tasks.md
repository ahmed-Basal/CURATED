# Implementation Tasks: 001-auth-identity-rbac

- **Spec Reference:** [`./spec.md`](./spec.md)
- **Plan Reference:** [`./plan.md`](./plan.md)

---

## Phase 1 — Critical Security Remediation (`P0`)
- [ ] **T001** `[P0]` `[BE]` Remove `Code` from `ForgotPassword.Response` and return generic non-enumerating 200 response (`backend/Account/Commands/ForgotPassword.cs`).
- [ ] **T002** `[P0]` `[BE]` Add `.RequireAuthorization()` and `.RequireRateLimiting("auth")` to `ChangePassword`, derive user from JWT `NameIdentifier` claim instead of request `Email`, and revoke other active refresh tokens (`backend/Account/Commands/ChangePassword.cs`).
- [ ] **T003** `[P0]` `[BE]` Convert `ActivateEmail` to `POST /api/v1/auth/activate-email` with FluentValidation, `"auth"` rate limiting, and JSON token payload alongside cookies (`backend/Account/Commands/ActivateEmail.cs`).
- [ ] **T004** `[P0]` `[BE]` Separate & SHA-256 hash verification vs. password-reset codes in a `UserVerificationCode` entity with 5-attempt lockout (`backend/Account/` + EF migration).
- [ ] **T005** `[P0]` `[BE]` Fix `Login.cs` order of checks (remove pre-auth `IsFirstLogin` write; verify password/lockout safely) and align JWT expiry (`60m`) with `authToken` cookie expiry (`backend/Account/Commands/Login.cs`, `backend/Account/AuthHelpers.cs`).
- [ ] **T006** `[P0]` `[BE]` Fix `Program.cs` security config: enable `ValidateAudience = true`, fail closed on empty `Cors:AllowedOrigins` in Production, restrict `ForwardedHeaders` trusted proxies, and apply `"auth"` rate limiting to `RefreshTokenEndpoint` and `RevokeToken` (`backend/Program.cs`).
- [ ] **T007** `[P0]` `[BE]` Implement refresh-token family reuse detection and revoke all user refresh tokens on `ResetPassword`, `ChangePassword`, and `UpdateUserRole`; validate `IdentityResult` in `UpdateUserRole` (`backend/Account/`).
- [ ] **T008** `[P0]` `[BE]` Guard `RoleSeeder.cs` so hardcoded demo passwords are only seeded in Development or when `Seed:EnableDemoAccounts=true`, and fix `ResultErrorType.Unauthorized` to preserve error messages (`backend/Account/RoleSeeder.cs`, `backend/Shared/Result.cs`).
- [ ] **T009** `[P0]` `[WEB/MOB]` Remove `?code=` from `ForgotPasswordPage.tsx`, switch activation calls to `POST`, and gate hardcoded admin/customer quick-fill buttons behind env flags (`frontend/src/account/pages/LoginPage.tsx`, `ForgotPasswordPage.tsx`, `ActivateEmailPage.tsx`, `mobile/app/auth/login.tsx`, `activate.tsx`).

## Phase 2 — Core Missing Account Features (`P1`)
- [ ] **T010** `[P1]` `[BE]` Add unique index on `RefreshTokens.Token`, drop unique constraint on `Addresses.AppUserId`, add `Label`/`IsDefault`/`Phone` columns and max lengths via EF migration (`backend/Account/Address.cs`, `RefreshToken.cs`).
- [ ] **T011** `[P1]` `[BE]` Implement `PUT /api/v1/account/profile`, multi-address CRUD (`/api/v1/account/addresses`), active sessions (`GET/DELETE /api/v1/account/sessions`), and `DELETE /api/v1/account/me` (`backend/Account/`).
- [ ] **T012** `[P1]` `[BE]` Refactor `GetAllUsers` and `UpdateUserRole` to standard `IQueryHandler`/`ICommandHandler` slices (`backend/Account/`).

## Phase 3 — Web & Mobile Parity & UI Fixes (`P2`)
- [ ] **T013** `[P2]` `[WEB]` Build Profile Edit, Multi-Address Book, Active Sessions, and Delete Account UI in `AccountPage.tsx`; fix green-colored error text bug (`frontend/src/account/pages/AccountPage.tsx`).
- [ ] **T014** `[P2]` `[MOB]` Add standalone `mobile/app/auth/reset-password.tsx`, auto-login on activation, `?next=` redirect support, unconfirmed-email link on login, and Profile/Multi-Address UI in `mobile/app/account.tsx`.

## Phase 4 — Enterprise Auth & Automated Tests (`P1`/`P3`)
- [ ] **T015** `[P1]` `[TEST]` Write backend xUnit + `WebApplicationFactory` integration tests covering all 13+ Account endpoints, security regressions, and token rotation (`backend.Tests/Account/`).
- [ ] **T016** `[P3]` `[BE/WEB/MOB]` Design and implement Google/Apple OAuth login and optional TOTP 2FA (mandatory option for `Admin` accounts).
