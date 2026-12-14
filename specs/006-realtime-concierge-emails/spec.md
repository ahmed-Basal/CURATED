# Feature Specification: 006-realtime-concierge-emails

- **Feature ID:** `006`
- **Status:** `Partial / Needs Hardening`
- **Priority:** `P0 (Open Email Relay & PII Leak)` / `P1 (Chat History Bug & SMTP)`
- **Platforms:** `Backend (.NET 10)` · `Web (Next.js 15)` · `Mobile (Expo RN)`

---

## 1. Overview & Business Value
Provides real-time Customer ↔ Admin luxury concierge chat via SignalR (`/hubs/chat`) and asynchronous transactional email delivery via MailKit + Hangfire with live Server-Sent Events (SSE) tracking (`queued → sending → sent | failed`).

## 2. Current State (As-Built Audit)
- **Backend (`backend/Chat/`, `backend/Emails/`):**
  - SignalR Hub: `/hubs/chat` (`ChatHub.cs`) with groups `chat:{userId}` and `chat:admins`, methods `SendMessage(content, targetUserId?)` and `MarkAsRead(conversationUserId)`.
  - HTTP Chat Endpoints: `GET /chat/messages?userId=` and `GET /chat/conversations` (`AdminOnly`).
  - Email Endpoints: `POST /emails/send`, `POST /emails/subscribe`, `GET /emails/stream` (native .NET 10 `TypedResults.ServerSentEvents`).
  - Email Pipeline: `EmailService.cs` (MailKit), `EmailBackgroundJob.cs` (Hangfire, 3 retries: 10s/30s/60s), `EmailEventBroadcaster` (`Channel<EmailStatusEvent>` cap 100).
- **Web (`frontend/src/chat/`, `frontend/src/emails/`):**
  - `CustomerChatWidget.tsx`, `useChatHub.ts` (uses `/api/hub-token` bridge), `useEmailStream.ts`, `EmailNotificationBell.tsx`, `EmailSseToast.tsx`, plus Chat & Emails tabs in `AdminDashboardPage.tsx`.
- **Mobile (`mobile/app/chat.tsx`, `mobile/src/services/signalRClient.ts`, `mobile/src/store/slices/chatSlice.ts`):**
  - Live SignalR chat screen + Admin Chat tab; Admin Emails tab only fakes a local `"queued"` state (no SSE).

## 3. Identified Gaps, Bugs & Missing Capabilities
### Critical Security Vulnerabilities (`P0`)
1. **Unauthenticated Open Email Relay (`backend/Emails/Commands/SendEmail.cs:41-53`):** `POST /api/v1/emails/send` has **ZERO authorization**—anyone on the internet can send arbitrary HTML spam/phishing via the app's SMTP server.
2. **Unauthenticated Real-Time PII Leak (`backend/Emails/Queries/StreamEmailEvents.cs:14-57`):** `GET /api/v1/emails/stream` has **ZERO authorization**—connecting without `?email=` streams every user's email address, subject line (verifications, resets, order receipts), and SMTP errors live. Furthermore, `frontend/src/app/api/v1/emails/stream/route.ts:15-19` does not forward `cookie`/`authorization` headers to the backend.
3. **HttpOnly JWT Exposed to Browser JS (`/api/hub-token`):** `frontend/src/app/api/hub-token/route.ts` hands the long-lived `authToken` JWT to client-side JavaScript so SignalR can connect cross-origin—defeating `HttpOnly` XSS protection if an XSS bug occurs.

### High-Impact Functional Bugs (`P0`/`P1`)
4. **Chat History Returns OLDEST 100 Messages (`backend/Chat/Queries/GetChatHistory.cs:37-41`):** `.OrderBy(m => m.SentAt).Take(100)` loads the first 100 messages ever sent; once a thread passes 100 messages, recent messages vanish on reload.
5. **SMTP Authentication Ignores `EmailSetting:Username` (`backend/Emails/EmailService.cs:57`):** Calls `smtp.AuthenticateAsync(from, password, ct)` instead of `username ?? from`, breaking SendGrid, SES, Brevo, and Mailgun.
6. **Duplicate SignalR Delivery to Admins & Silent `MarkAsRead` (`backend/Chat/ChatHub.cs:90-91, 95-113`):** Broadcasts to both `chat:{conversationUserId}` and `chat:admins` (duplicating events if an admin messages themselves or overlaps groups), and `MarkAsRead` updates SQL without emitting a `MessagesRead` event to clients.
7. **Web UI Overlap (`CustomerChatWidget.tsx:77` & `EmailSseToast.tsx:35`):** Both render at `fixed bottom-20 right-4 z-50 md:bottom-6 md:right-6`, colliding visually.

### Missing Features & Scale Gaps (`P2`–`P3`)
8. **No Chat Pagination, Typing Indicators, Presence, or Image Attachments:** Cannot scroll back past 100 messages; no `"Concierge is typing..."` indicator, no online/offline badge, no image/product-link attachment in chat.
9. **Mobile Email SSE & Push Notifications Missing:** Mobile has zero real-time email event subscription and zero native push notifications (`expo-notifications`) for chat replies or order status changes.
10. **Multi-Instance Scale-Out Gaps:** `AddSignalR()` lacks Redis backplane (`AddStackExchangeRedis`) and `EmailEventBroadcaster` is process-local in-memory, so events drop across multiple backend replicas.
11. **Missing DB Constraints & CQRS:** `ChatMessages` has no FK to `AspNetUsers`, `GetChatHistory`/`StreamEmailEvents` bypass CQRS, and `GET /chat/conversations` is unpaginated.

## 4. User Stories & Acceptance Criteria
### US-1: Locked-Down Email Relay & Scoped SSE Stream
- **As a** Platform Admin, **I want** `POST /emails/send` restricted strictly to `AdminOnly` and `GET /emails/stream` restricted to authenticated users scoped to their own email (or all emails for Admins), **so that** attackers cannot abuse SMTP or spy on customer PII.
- `AC-1.1`: Anonymous requests to `POST /api/v1/emails/send` or `GET /api/v1/emails/stream` return `401 Unauthorized`.
- `AC-1.2`: Authenticated `Customer` connecting to `/api/v1/emails/stream` only receives events matching their JWT `Email` claim (ignoring any spoofed `?email=` query).

### US-2: Reliable Latest-First Paginated Chat History
- **As a** Customer or Admin, **I want** chat history to load the *latest* 50 messages and let me load older messages on scroll-up, **so that** active conversations never lose recent messages.
- `AC-2.1`: `GET /api/v1/chat/messages?beforeId=&limit=50` returns the most recent 50 messages ordered chronologically, plus `hasMore`.

### US-3: Short-Lived Scoped SignalR Ticket
- **As a** Security Engineer, **I want** `/api/hub-token` to exchange the `HttpOnly` cookie for a short-lived (60-second) SignalR-scoped ticket rather than exposing the full session JWT to JS, **so that** XSS cannot steal session credentials.
- `AC-3.1`: `POST /api/v1/chat/negotiate-token` issues a 60s single-purpose JWT (`purpose = "signalr"`) accepted only on `/hubs/chat`.

## 5. Functional Requirements
- `FR-01`: Require `"AdminOnly"` on `POST /api/v1/emails/send`; require `.RequireAuthorization()` on `GET /api/v1/emails/stream` and enforce email scoping by JWT claims; forward `cookie`/`authorization` headers in `frontend/src/app/api/v1/emails/stream/route.ts`.
- `FR-02`: Fix `EmailService.cs` to authenticate with `config["EmailSetting:Username"] ?? config["EmailSetting:From"]`.
- `FR-03`: Fix `GetChatHistory.cs` to query `.OrderByDescending(m => m.Id).Take(limit)` then reverse, adding `beforeId` cursor pagination, and paginate `GET /chat/conversations`.
- `FR-04`: Deduplicate `ChatHub` broadcasts (`Clients.Groups(...)` single call), emit `MessagesRead` on `MarkAsRead`, and add `SendTyping(conversationUserId, isTyping)`.
- `FR-05`: Fix `EmailSseToast.tsx` positioning (`top-20 right-4`) so it never overlaps `CustomerChatWidget.tsx`.
- `FR-06`: Add optional Redis backplane for SignalR and Redis Pub/Sub backing `EmailEventBroadcaster` when scaling beyond 1 instance.

## 6. Non-Functional Requirements
- `NFR-01` (Security): Never expose long-lived `HttpOnly` JWTs to client JS; sanitize/validate email HTML templates.
- `NFR-02` (Reliability): SignalR auto-reconnects with exponential backoff and syncs missed messages via `afterId` query on reconnect.

## 7. Edge Cases & Failure Modes
- Admin sends a message in their own test thread → `Clients.Groups(new[] { userGroup, adminGroup })` delivers each message once, not twice.
- SMTP password missing in Dev → fails cleanly with structured `failed` SSE event and Hangfire retry logging.
