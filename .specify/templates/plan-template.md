# Technical Plan: <NNN-feature-name>

- **Spec Reference:** `./spec.md`
- **Constitution Compliance Check:** Verify alignment with Principles I–VI in `.specify/memory/constitution.md`.

---

## 1. Architecture & Design Decisions
Key technical choices, state transitions, and invariants.

## 2. Data Model & Migrations
- Entities added/modified, column constraints, foreign keys, indexes, and EF Core migration notes.

## 3. API & Real-Time Contracts
| Method & Route | Auth Policy | Request DTO | Response DTO | Notes |
| :--- | :--- | :--- | :--- | :--- |

## 4. Client Architecture (Web & Mobile)
- **Web (`frontend/src/`):** Pages, components, API hooks, Zustand/TanStack Query updates.
- **Mobile (`mobile/`):** Expo Router screens, RTK Query endpoints, Redux slices, native bridges.

## 5. Security, Concurrency & Observability
- Threat mitigations, rate limiting, validation rules, cache eviction, audit logs.

## 6. Verification & Testing Strategy
- Backend xUnit / integration tests
- Frontend Vitest + Playwright E2E
- Mobile `node:test` + RNTL / E2E
