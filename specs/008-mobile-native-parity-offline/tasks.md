# Implementation Tasks: 008-mobile-native-parity-offline

- **Spec Reference:** [`./spec.md`](./spec.md)
- **Plan Reference:** [`./plan.md`](./plan.md)

---

## Phase 1 — Mobile Layout, UX & Parity Fixes (`P1`/`P2`)
- [ ] **T001** `[P2]` `[MOB]` Fix product gallery slide width inside the 430px desktop web frame (`mobile/app/products/[id].tsx`).
- [ ] **T002** `[P2]` `[MOB]` Port named color swatches & category-aware size presets to `mobile/src/theme/variants.ts`, add tap-to-copy coupon via `expo-clipboard`, add `mobile/app/+not-found.tsx`, and add `accessibilityRole`/`accessibilityLabel` to interactive `Pressable` controls.
- [ ] **T003** `[P2]` `[INFRA]` Remove hardcoded Admin demo credentials from `.github/workflows/build-android-apk.yml` release notes and wire encrypted release keystore secrets for signed APK builds.

## Phase 2 — Push Notifications & Offline Support (`P2`)
- [ ] **T004** `[P2]` `[BE]` Add `UserDeviceToken` entity, `POST/DELETE /api/v1/account/device-tokens`, and `ExpoPushJob` triggered on order status updates and concierge chat replies (`backend/Notifications/`).
- [ ] **T005** `[P2]` `[MOB]` Integrate `expo-notifications` token registration + deep-link tap handling (`mobile/src/services/pushNotifications.ts`).
- [ ] **T006** `[P2]` `[MOB]` Add `@react-native-community/netinfo` continuous connectivity monitor, `OfflineBanner`, and `AsyncStorage`-persisted catalog/orders cache (`mobile/src/components/OfflineBanner.tsx`, `mobile/src/store/`).

## Phase 3 — Deep Linking, Biometrics & Native Testing (`P2`/`P3`)
- [ ] **T007** `[P2]` `[MOB/WEB]` Configure Universal Links (`associatedDomains`) & Android App Links (`intentFilters`) in `mobile/app.json` and add `.well-known` manifests in `frontend/public/.well-known/`.
- [ ] **T008** `[P1]` `[TEST]` Add unit tests for `baseQueryWithReauth`, `signalRClient`, `secureStorage`, and RNTL component tests for `BagDrawerModal` and `ProductCard`; add real exit-code assertions to `mobile/e2e/live-roles-audit.mjs`.
- [ ] **T009** `[P3]` `[MOB]` Add optional Face ID / Touch ID / Fingerprint unlock via `expo-local-authentication` and `.maestro/` native Android/iOS E2E flows.
