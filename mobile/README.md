<h1 align="center">CURATED Mobile (React Native + Redux Toolkit)</h1>

<p align="center">
  <strong>Full-parity luxury e-commerce mobile client built with React Native, Expo Router, Redux Toolkit + RTK Query, and real-time SignalR — deployed live on Microsoft Azure ($0/mo).</strong>
</p>

<p align="center">
  <a href="https://github.com/ahmed-Basal/CURATED/releases/latest/download/CURATED-Mobile-Android.apk"><img src="../docs/assets/badges/download-android-apk.svg" alt="Download Standalone Android APK" /></a>
  <a href="https://curated-egypt-mobile.azurewebsites.net"><img src="../docs/assets/badges/live-mobile-azure.svg" alt="Live Mobile Preview" /></a>
  <a href="modules/curated-native-bridge"><img src="../docs/assets/badges/native-kotlin-swift.svg" alt="Native Modules Kotlin and Swift" /></a>
  <a href="../.github/workflows/build-android-apk.yml"><img src="../docs/assets/badges/ci-multiplatform.svg" alt="CI/CD Android APK and iOS Swift" /></a>
  <img src="../docs/assets/badges/react-native-expo.svg" alt="React Native Expo 58" />
  <img src="../docs/assets/badges/redux-toolkit.svg" alt="Redux Toolkit" />
  <img src="../docs/assets/badges/redux-tests.svg" alt="9/9 Mobile Unit Tests" />
</p>

---

## Live Preview, Android APK & Demo Accounts

> [!TIP]
> **Download Standalone Android APK:** [**`CURATED-Mobile-Android.apk`** (v1.0.0 — 50 MB)](https://github.com/ahmed-Basal/CURATED/releases/latest/download/CURATED-Mobile-Android.apk) — signed Hermes Release build (`arm64-v8a` + `armeabi-v7a`) published on [GitHub Releases](https://github.com/ahmed-Basal/CURATED/releases/tag/v1.0.0-mobile) with SHA-256 checksum.

- **Direct Android APK Download:** https://github.com/ahmed-Basal/CURATED/releases/latest/download/CURATED-Mobile-Android.apk
- **Live Mobile App (Azure F1 Free):** https://curated-egypt-mobile.azurewebsites.net
- **Backend API (.NET 10 on Azure):** https://curated-egypt-api.azurewebsites.net/swagger

On desktop browsers, the app automatically renders inside a centered **430px phone preview frame**; on physical phones (browser or **Expo Go**) it runs full-screen.

| Role | Email | Password | Access |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@shopping.com` | `Admin@123456` | Full 5-tab `/admin` command center (Products + photo upload, Categories, Users RBAC, Live Client Chat, Hangfire Emails) |
| **Customer** | `customer@shopping.com` | `Customer@123456` | Storefront, wishlist, reviews, Redis bag drawer, coupon checkout, orders, SignalR concierge chat (blocked from `/admin`) |
| **Guest** | *(no sign-in required)* | — | Editorial storefront, search/sort/category filters, product details & reviews |

> Both **Customer Demo** and **Admin Demo** have one-tap **Quick-Fill** buttons directly on `/auth/login`.

---

## Visual Showcase (Captured Live from Azure)

<p align="center">
  <img src="../docs/assets/screenshots/mobile/mobile-desktop-frame.png" alt="CURATED Mobile Desktop Preview Frame" width="840" />
</p>

<table>
  <tr>
    <td align="center" width="33%">
      <img src="../docs/assets/screenshots/mobile/mobile-product-detail.png" alt="Product Detail" width="220" />
      <br /><sub><b>Product Detail</b></sub>
    </td>
    <td align="center" width="33%">
      <img src="../docs/assets/screenshots/mobile/mobile-bag-drawer.png" alt="Redis Bag Drawer" width="220" />
      <br /><sub><b>Redis Bag Drawer</b></sub>
    </td>
    <td align="center" width="33%">
      <img src="../docs/assets/screenshots/mobile/mobile-checkout.png" alt="Checkout" width="220" />
      <br /><sub><b>Checkout Flow</b></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <img src="../docs/assets/screenshots/mobile/mobile-signalr-chat.png" alt="SignalR Live Concierge" width="220" />
      <br /><sub><b>SignalR Live Hub</b></sub>
    </td>
    <td align="center" width="33%">
      <img src="../docs/assets/screenshots/mobile/mobile-admin-products.png" alt="Admin Products Tab" width="220" />
      <br /><sub><b>Admin Center (5 Tabs)</b></sub>
    </td>
    <td align="center" width="33%">
      <img src="../docs/assets/screenshots/mobile/mobile-admin-users.png" alt="Admin Users RBAC" width="220" />
      <br /><sub><b>Users RBAC Matrix</b></sub>
    </td>
  </tr>
</table>

---

## Redux Toolkit & Mobile Engineering Highlights

- **RTK Query + Mutex Refresh Rotation ([`curatedApi.ts`](src/store/api/curatedApi.ts)):** Automatically attaches `Authorization: Bearer <token>`, intercepts `401`, deduplicates concurrent refresh calls through a shared mutex, rotates 64-byte refresh tokens via `/api/v1/auth/refresh-token`, persists to `expo-secure-store`, and replays failed requests transparently.
- **4 Dedicated Redux Slices:**
  - [`authSlice.ts`](src/store/slices/authSlice.ts) — JWT credentials, session hydration guard (`selectIsHydratingSession`), and RBAC selectors (`selectIsAdmin`).
  - [`basketSlice.ts`](src/store/slices/basketSlice.ts) — Redis-synced shopping bag with memoized subtotal and product-scoped coupon discount selectors (`selectBasketDiscount`).
  - [`chatSlice.ts`](src/store/slices/chatSlice.ts) — Live SignalR hub status & deduplicated conversation threads connected via [`signalRClient.ts`](src/services/signalRClient.ts) (`WebSockets | LongPolling` for Hermes compatibility).
  - [`uiSlice.ts`](src/store/slices/uiSlice.ts) — Catalog filters, sort/pagination, bag drawer visibility, toasts, and email dispatch feed.
- **Custom Kotlin & Swift Native Module ([`curated-native-bridge`](modules/curated-native-bridge)):** Native JSI bridge exposing hardware haptic feedback (`VibrationEffect` / `UIImpactFeedbackGenerator`), device telemetry (`Build` / `UIDevice`), and live reachability (`ConnectivityManager` / `NWPathMonitor`), with a safe Web fallback and live diagnostics card on `/account`.
- **Resilience & Performance:** Root [`AppErrorBoundary`](src/components/AppErrorBoundary.tsx) with crash recovery + `React.memo` and tuned `FlatList` windowing (`initialNumToRender`, `removeClippedSubviews`).
- **Hermes-Safe Mobile Hardening:** Zero `URLSearchParams.set()` crashes (pure `buildQueryString()`), safe `Intl.NumberFormat` fallback, reactive `useWindowDimensions()`, `textAlignVertical="top"` for Android multiline inputs, and cross-platform `expo-image-picker` `FormData` uploads.

---

## Run Locally (Expo Go or Web)

```bash
cd mobile
cp .env.example .env      # Defaults to live Azure API
npm install
npx expo start            # Scan QR in Expo Go, or press 'w' for Web
```

## Verification Commands

```bash
cd mobile
npm run typecheck         # TypeScript strict check (0 errors)
npm test                  # 9/9 Redux Toolkit & Native Bridge unit tests
node e2e/live-roles-audit.mjs   # Full 3-role (Guest/Customer/Admin) live Playwright audit
```

## Android APK Build (Optional via EAS)

`eas.json` is pre-configured with a `preview` profile (`buildType: "apk"`):

```bash
cd mobile
npx eas login
npx eas build -p android --profile preview
```
