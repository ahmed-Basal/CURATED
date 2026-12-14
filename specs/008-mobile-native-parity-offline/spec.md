# Feature Specification: 008-mobile-native-parity-offline

- **Feature ID:** `008`
- **Status:** `Partial / Needs Hardening`
- **Priority:** `P1 (Parity & Native Commerce)` / `P2 (Offline, Push & Deep Links)`
- **Platforms:** `Mobile (Expo RN)` · `Native Modules (Kotlin/Swift)` · `Backend (.NET 10)`

---

## 1. Overview & Business Value
Delivers a true native iOS & Android luxury shopping experience via React Native + Expo Router + Redux Toolkit + custom Kotlin/Swift JSI module (`curated-native-bridge`) with full feature parity against the Next.js Web app plus mobile-first capabilities (Push Notifications, Offline Resilience, Biometrics, Universal/App Links).

## 2. Current State (As-Built Audit)
- **Screens (13):** `index`, `products/[id]`, `favorites`, `checkout`, `orders/index`, `orders/[id]`, `account`, `admin`, `chat`, `auth/{login,register,activate,forgot-password}`.
- **Redux + RTK Query (`mobile/src/store/`):** `curatedApi.ts` (41 endpoints, `baseQueryWithReauth`), `authSlice`, `basketSlice`, `chatSlice`, `uiSlice`.
- **Native Module (`mobile/modules/curated-native-bridge/`):** Real Kotlin (`CuratedNativeBridgeModule.kt`) and Swift (`CuratedNativeBridgeModule.swift`) JSI implementations for `getDeviceProfile()`, `isNetworkAvailable()`, and `triggerHaptic(style)` with Web/Expo Go fallback.
- **Tests:** 9 unit tests (`store.test.mjs`, `nativeBridge.test.mjs`) + read-only Expo Web audit script (`e2e/live-roles-audit.mjs`).

## 3. Identified Gaps, Bugs & Missing Capabilities
### Critical & Parity Bugs (`P0`/`P1`)
1. **Broken Bag Quantity Controls** (`BagDrawerModal.tsx:41-48` — tracked in Spec `003`).
2. **Checkout Payment Bypass** (no `@stripe/stripe-react-native` — tracked in Spec `004`).
3. **Admin Comment Delete 403 & Self-Demotion Bug** (`products/[id].tsx:450`, `admin.tsx:729-744` — tracked in Specs `005`/`007`).
4. **Activation Auto-Login Broken on Mobile:** `GET /auth/activate-email` only puts JWTs in cookies, forcing `mobile/app/auth/activate.tsx:45` to redirect back to Login (fixed in Spec `001`).
5. **Product Gallery Width Bug in 430px Web Frame (`mobile/app/products/[id].tsx:39,218`):** Uses `useWindowDimensions().width` for slide width even when `_layout.tsx:102` constrains desktop web to `maxWidth: 430`.

### Web-to-Mobile Parity Gaps (`P2`)
6. **Missing Comment Edit UI** (mutation exists in `curatedApi.ts:454`, no UI).
7. **Missing Standalone `/auth/reset-password` Screen & Unconfirmed-Email Link on Login & `?next=` Post-Login Redirect**.
8. **Variant UX Degradation:** `products/[id].tsx:290-340` displays raw hex strings (`#1A1C1E`) instead of named swatches and doesn't show unavailable options; `admin.tsx:548-583` has only 8 static colors and 6 static sizes (no shoe sizes, no custom picker).
9. **Static Coupon Code Text:** `products/[id].tsx:280-288` lacks tap-to-copy (using `expo-clipboard`) that Web has.
10. **Missing `+not-found.tsx` Screen** & missing `accessibilityRole`/`accessibilityLabel` on interactive `Pressable` elements.
11. **Missing Real Email Event Status Stream** on Admin Emails tab (currently fabricates a local `"queued"` Redux event).

### Missing Native Mobile Capabilities (`P2`–`P3`)
12. **Push Notifications:** `expo-notifications` is not installed; no backend `DeviceTokens` table or Expo Push dispatch for order status changes, price drops, or admin concierge chat replies.
13. **Offline Resilience & Persistence:** `isNetworkAvailable()` is only checked on mount in `NativeBridgeCard.tsx:17-26`—no continuous connectivity listener (`@react-native-community/netinfo`), no global offline banner, and no persisted RTK Query/Redux catalog cache (`redux-persist` / AsyncStorage) for offline browsing.
14. **Universal Links (iOS) & App Links (Android):** `app.json` defines `scheme: "curated"`, but lacks `ios.associatedDomains` and `android.intentFilters` (plus `.well-known/apple-app-site-association` & `assetlinks.json` on Web).
15. **Biometric Authentication (`P3`):** No `expo-local-authentication` (Face ID / Touch ID / Fingerprint) for session unlock or checkout confirmation.
16. **Mobile Test Coverage Gaps:** 0 React Native component/screen tests (`@testing-library/react-native`), 0 `baseQueryWithReauth` / `signalRClient` / `secureStorage` tests, 0 real native Android/iOS E2E tests (Maestro/Detox).

## 4. User Stories & Acceptance Criteria
### US-1: Seamless Mobile Parity & Layout Accuracy
- **As a** Mobile Shopper, **I want** named color swatches, tap-to-copy coupon codes, comment editing, `?next=` login return, and properly sized product galleries across phones and desktop preview frames, **so that** the mobile experience equals or exceeds Web.
- `AC-1.1`: Gallery image width uses `Math.min(windowWidth, Platform.OS === "web" ? 430 : windowWidth)`.
- `AC-1.2`: Tapping a coupon chip copies the code via `expo-clipboard`, fires a native haptic via `CuratedNativeBridge`, and shows a toast.

### US-2: Real-Time Push Notifications for Orders & Concierge Chat
- **As a** Mobile Customer, **I want** native push notifications when my order ships or a concierge replies to my chat, **so that** I stay informed even when the app is backgrounded.
- `AC-2.1`: App registers Expo push token via `POST /api/v1/account/device-tokens` on login and unregisters on logout.
- `AC-2.2`: Order status updates and Admin `ChatHub.SendMessage` enqueue a Hangfire push job dispatching via Expo Push API.

### US-3: Offline Awareness & Cached Browsing
- **As a** Mobile Shopper, **I want** a non-intrusive offline banner and cached storefront/orders when my connection drops, **so that** the app doesn't crash or blank out on spotty mobile networks.
- `AC-3.1`: Dropping network displays a top offline banner and serves cached catalog/order data until connectivity returns, then auto-refetches.

## 5. Functional Requirements
- `FR-01`: Fix gallery width in `mobile/app/products/[id].tsx`, add `+not-found.tsx`, add `expo-clipboard` tap-to-copy coupon, named color lookup, and `accessibilityRole`/`accessibilityLabel` on controls.
- `FR-02`: Add backend `UserDeviceToken` entity (`POST/DELETE /api/v1/account/device-tokens`) + `ExpoPushNotificationService` + Hangfire job integrated with Order status transitions and Chat replies.
- `FR-03`: Add `@react-native-community/netinfo` offline banner + `AsyncStorage`-backed Redux/RTK cache hydration.
- `FR-04`: Configure Universal Links / App Links in `mobile/app.json` and serve `.well-known` manifests from `frontend/public/.well-known/`.
- `FR-05`: Add optional biometric unlock via `expo-local-authentication` (`P3`).

## 6. Non-Functional Requirements
- `NFR-01` (Security): Never log Expo push tokens or JWTs; keep native tokens strictly in `expo-secure-store` (Keychain/Keystore).
- `NFR-02` (Testing): Add RNTL component tests, `baseQueryWithReauth` unit tests, and Maestro E2E flows for Android/iOS.

## 7. Edge Cases & Failure Modes
- User denies push notification permissions → app continues cleanly without repeated prompts.
- Token refresh fails with `401` during offline/online transition → `baseQueryWithReauth` does not clear auth on network errors (only on confirmed `401` refresh rejection).
