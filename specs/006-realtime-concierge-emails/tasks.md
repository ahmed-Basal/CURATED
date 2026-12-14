# Implementation Tasks: 006-realtime-concierge-emails

- **Spec Reference:** [`./spec.md`](./spec.md)
- **Plan Reference:** [`./plan.md`](./plan.md)

---

## Phase 1 — Critical Security & Bug Fixes (`P0`)
- [ ] **T001** `[P0]` `[BE]` Add `.RequireAuthorization("AdminOnly")` to `POST /api/v1/emails/send` (`backend/Emails/Commands/SendEmail.cs`).
- [ ] **T002** `[P0]` `[BE]` Add `.RequireAuthorization()` to `GET /api/v1/emails/stream` and scope non-Admin subscribers strictly to their JWT email claim (`backend/Emails/Queries/StreamEmailEvents.cs`).
- [ ] **T003** `[P0]` `[WEB]` Forward `cookie` and `authorization` headers in `frontend/src/app/api/v1/emails/stream/route.ts` and move `EmailSseToast.tsx` so it never overlaps `CustomerChatWidget.tsx`.
- [ ] **T004** `[P0]` `[BE]` Fix `GetChatHistory.cs` to fetch the **latest** messages (`OrderByDescending(m => m.Id).Take(limit)` then reverse) with `beforeId`/`afterId` cursor pagination, and paginate `GET /chat/conversations` (`backend/Chat/Queries/GetChatHistory.cs`).
- [ ] **T005** `[P0]` `[BE]` Fix `EmailService.cs` to authenticate SMTP using `EmailSetting:Username` falling back to `EmailSetting:From` (`backend/Emails/EmailService.cs`).

## Phase 2 — Hub Hardening & Real-Time Features (`P1`/`P2`)
- [ ] **T006** `[P1]` `[BE/WEB]` Implement short-lived `POST /api/v1/chat/hub-token` (60s `purpose=signalr`) and update `frontend/src/app/api/hub-token/route.ts` so the `HttpOnly` session JWT is never exposed to browser JS.
- [ ] **T007** `[P2]` `[BE]` Deduplicate `ChatHub` broadcasts with single `Clients.Groups(...)`, broadcast `MessagesRead` from `MarkAsRead`, and add `SendTyping` (`backend/Chat/ChatHub.cs`).
- [ ] **T008** `[P2]` `[BE]` Persist email delivery audit history (`EmailLogs` table) and refactor `GetChatHistory`/`StreamEmailEvents` to CQRS handlers (`backend/Emails/`, `backend/Chat/`).
- [ ] **T009** `[P2]` `[WEB/MOB]` Wire `"Load older messages"`, typing indicators, read receipts, and real Mobile Admin email status feed across Web & Mobile.

## Phase 3 — Scale-Out & Tests (`P1`/`P3`)
- [ ] **T010** `[P1]` `[TEST]` Add backend xUnit tests for Email RBAC/SSE isolation, SMTP username selection, and Chat latest-message cursor pagination (`backend.Tests/Emails/`, `backend.Tests/Chat/`).
- [ ] **T011** `[P3]` `[BE]` Add optional SignalR Redis backplane and Redis Pub/Sub for `EmailEventBroadcaster` for multi-instance deployments (`backend/Program.cs`, `backend/Emails/EmailEventStream.cs`).
