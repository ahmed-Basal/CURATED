# Technical Plan: 006-realtime-concierge-emails

- **Spec Reference:** [`./spec.md`](./spec.md)
- **Constitution Check:** Enforces Principle I (CQRS for Chat/Emails), Principle II (lock down open relay, PII SSE stream, short-lived hub ticket), Principle IV (cursor pagination on chat), Principle V (Mobile SSE + Push parity).

---

## 1. Architecture & Design Decisions
1. **Email Endpoint Authorization:**
   - `POST /api/v1/emails/send` → `.RequireAuthorization("AdminOnly")`.
   - `GET /api/v1/emails/stream` → `.RequireAuthorization()`. Inside handler, if `!user.IsInRole(Roles.Admin)`, force `filterEmail = user.GetEmail()` regardless of query param.
   - `frontend/src/app/api/v1/emails/stream/route.ts`: Forward incoming `cookie` and `authorization` headers upstream to `${API_ORIGIN}/api/v1/emails/stream`.
2. **Short-Lived Hub Token Exchange:** Add `POST /api/v1/chat/hub-token` (`.RequireAuthorization()`) that mints a 60-second JWT with `Claim("purpose", "signalr")`. `Program.cs` `OnMessageReceived` for `/hubs/chat` accepts `?access_token=` tokens with `purpose == "signalr"` (or regular Bearer for native mobile). Update `frontend/src/app/api/hub-token/route.ts` to call `POST /api/v1/chat/hub-token` server-side instead of leaking the raw `authToken` cookie.
3. **Chat Cursor Pagination & Broadcast Deduplication:**
   - `GET /api/v1/chat/messages?userId=&beforeId=&afterId=&limit=50` returns `{ items: ChatMessageDto[], hasMore: bool }`.
   - `ChatHub.SendMessage` uses `Clients.Groups([$"chat:{conversationUserId}", "chat:admins"]).SendAsync("ReceiveMessage", dto)` (SignalR deduplicates connections belonging to multiple groups in a single `Clients.Groups` call).
   - `ChatHub.MarkAsRead` emits `MessagesRead({ conversationUserId, readByRole })` to both groups.
4. **Scale-Out Readiness (`P3`):** Support `SignalR:UseRedisBackplane=true` (`Microsoft.AspNetCore.SignalR.StackExchangeRedis`) and Redis Pub/Sub channel `curated:email-events` in `EmailEventBroadcaster` when `Redis` is connected.

## 2. Data Model & Migrations
- **`ChatMessages`:** Add optional `AttachmentUrl` (`nvarchar(500)?`), `ProductId` (`int?` for sharing product cards in concierge chat), and FK `ConversationUserId -> AspNetUsers(Id)` (`DeleteBehavior.Cascade`).
- **`EmailLogs` (New Optional Table — `P2`):** Persist sent/failed transactional emails (`Id`, `TrackingId`, `To`, `Subject`, `Status`, `Error`, `CreatedAt`, `SentAt?`) so Admins can inspect historical email delivery beyond ephemeral in-memory SSE events.

## 3. API & Hub Contracts
| Route / Hub Method | Auth Policy | Payload | Response / Event |
| :--- | :--- | :--- | :--- |
| `POST /api/v1/emails/send` | `AdminOnly` | `Command(To, Subject, HtmlBody)` | `202`: `Response(TrackingId, Status, To, Subject)` |
| `GET /api/v1/emails/stream` | `RequireAuthorization()` | Optional `email?` (Admin only) | `text/event-stream` (`EmailStatusEvent`) |
| `POST /api/v1/chat/hub-token` | `RequireAuthorization()` | — | `200`: `{ Token, ExpiresInSeconds: 60 }` |
| `GET /api/v1/chat/messages` | `RequireAuthorization()` | `userId?, beforeId?, afterId?, limit=50` | `200`: `{ Items[], HasMore }` |
| `GET /api/v1/chat/conversations` | `AdminOnly` | `PageNumber=1, PageSize=20, Search?` | `PagedResponse<ChatConversationDto>` |
| Hub `SendTyping` | `[Authorize]` | `(conversationUserId, isTyping)` | Broadcasts `UserTyping` |
| Hub `MarkAsRead` | `[Authorize]` | `(conversationUserId)` | Broadcasts `MessagesRead` |

## 4. Client Architecture (Web & Mobile)
- **Web:**
  - Forward auth headers in `frontend/src/app/api/v1/emails/stream/route.ts`.
  - Update `frontend/src/app/api/hub-token/route.ts` to call backend `/api/v1/chat/hub-token`.
  - Move `EmailSseToast.tsx` to `top-20 right-4` so it doesn't overlap `CustomerChatWidget.tsx`.
  - Add `"Load older messages"` button, typing indicator, and live read-receipt badge to `CustomerChatWidget.tsx` and Admin Chat tab.
- **Mobile:**
  - Add `"Load older messages"` pagination, typing indicator, and `MessagesRead` listener in `mobile/src/services/signalRClient.ts` & `mobile/app/chat.tsx`.
  - Add SSE/polling email delivery status feed for Admin Emails tab (`mobile/app/admin.tsx`) instead of local synthetic `"queued"` status.

## 5. Verification & Testing Strategy
- Backend xUnit tests: `POST /emails/send` returns `401` anonymous / `403` Customer / `202` Admin; `GET /emails/stream` returns `401` anonymous and enforces Customer email isolation; `GetChatHistory` returns *latest* N messages with `beforeId` cursor; `EmailService` uses `Username` when configured.
- Web Playwright E2E: Live SignalR Customer ↔ Admin message exchange and SSE email status verification.
