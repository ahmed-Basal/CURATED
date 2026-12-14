# Technical Plan: 008-mobile-native-parity-offline

- **Spec Reference:** [`./spec.md`](./spec.md)
- **Constitution Check:** Enforces Principle V (Web/Mobile parity, editorial tokens, WCAG accessibility) and Principle VI (RNTL + RTK Query + Maestro tests).

---

## 1. Architecture & Design Decisions
1. **Shared Color/Size Dictionary:** Port `frontend/src/products/variants.ts` naming helpers into `mobile/src/theme/variants.ts` so `#1A1C1E` displays as `"Obsidian"` and unavailable variants show crossed-out states identically to Web.
2. **Expo Push Pipeline:** Add `backend/Notifications/` vertical slice (`UserDeviceToken`, `RegisterDeviceToken`, `UnregisterDeviceToken`, `ExpoPushJob` via Hangfire) posting batches to `https://exp.host/--/api/v2/push/send`.
3. **Offline-First Network Layer:** Subscribe to `@react-native-community/netinfo` (backed by native `isNetworkAvailable()`) in `BootstrapGate.tsx`, dispatch `uiSlice.setOffline(bool)`, render `OfflineBanner`, and persist read-only catalog/orders snapshots in `AsyncStorage` so cold launches offline still render.
4. **Release Signing Hygiene:** Update `.github/workflows/build-android-apk.yml` to sign production APKs with a GitHub Secret release keystore (instead of debug keystore) and remove plaintext admin credentials from public GitHub release notes.

## 2. Data Model & Migrations
- **`UserDeviceTokens` (New Table):**
  - `Id`, `AppUserId` (FK Cascade), `Token` (`nvarchar(256)`, unique), `Platform` (`iOS | Android`), `UpdatedAt` (`datetime2`). Index `IX_UserDeviceTokens_AppUserId`.

## 3. API Contracts
| Method & Route | Auth Policy | Request DTO | Response DTO |
| :--- | :--- | :--- | :--- |
| `POST /api/v1/account/device-tokens` | `RequireAuthorization()` | `Request(Token, Platform)` | `200`: `ApiResponse` |
| `DELETE /api/v1/account/device-tokens` | `RequireAuthorization()` | `Request(Token)` | `204` |

## 4. Client Architecture (`mobile/`)
- `mobile/app/+not-found.tsx`: Branded 404 screen returning to Storefront.
- `mobile/src/components/OfflineBanner.tsx`: Sticky offline indicator.
- `mobile/src/services/pushNotifications.ts`: Requests permissions, fetches Expo Push Token, registers on login, handles notification tap deep-link navigation (`orders/[id]`, `chat`).
- `mobile/src/theme/variants.ts`: Named color swatches & category-aware size presets.
- `mobile/app.json`: Add `ios.associatedDomains`, `android.intentFilters`, and `expo-notifications` plugin config.

## 5. Verification & Testing Strategy
- Expand `mobile/src/store/__tests__/` with tests for `baseQueryWithReauth` (401 mutex refresh, network error non-logout), `signalRClient`, and `secureStorage`.
- Add `@testing-library/react-native` tests for `BagDrawerModal`, `ProductCard`, and `ProductDetail`.
- Convert `mobile/e2e/live-roles-audit.mjs` into an asserting test suite (non-zero exit code on errors) and add `.maestro/` flows for real Android APK verification.
