# Authentication and User API

Responses use `{ "success": true|false, "message": "...", "data": {} }`; errors contain `errors`. Protected routes require `Authorization: Bearer <accessToken>`.

## Authentication

- `POST /auth/login`: `email`, `password`; returns user and token pair.
- `POST /auth/refresh`: `refreshToken`; rotates the token pair.
- `POST /auth/logout`: access token plus `refreshToken`; revokes the session.
- `POST /auth/change-password`: access token plus `currentPassword`, `newPassword`; revokes all refresh sessions.

Passwords are 8-72 characters. New passwords require upper/lowercase, number, and special character.

## User management

Requires `administrator` or `manager` role.

- `GET /api/users?page=1&limit=20&search=&status=active`
- `GET /api/users/roles`
- `GET /api/users/:id`
- `POST /api/users`: `name`, `email`, `password`, `roleId`, optional `status`
- `PATCH /api/users/:id`: optional `name`, `email`, `roleId`, `status`
- `DELETE /api/users/:id`

Statuses: `active`, `inactive`, `suspended`. Password hashes and token digests are never returned.

```bash
curl -X POST http://localhost:3000/auth/login -H "Content-Type: application/json" -d '{"email":"admin@seco.com.np","password":"Admin@123"}'
```

## Customer chat widget contract

- `POST /api/chat/start` accepts `visitorId` and returns `conversationId`.
- `POST /api/chat/message` accepts `conversationId`, `visitorId`, and `message`; returns `reply`.
- `GET /api/chat/history/:conversationId?visitorId=<uuid>` returns `messages`.

Each history message contains `message`, `sender` (`visitor`, `system`, `agent`, or `assistant`), and `createdAt`. The API checks the visitor UUID against conversation ownership on all operations to prevent cross-visitor access. Apply migration `004_create_customer_chat.sql` before using these endpoints.

## AI gateway

- `GET /api/ai/providers` returns provider names and whether each is configured; no credentials are exposed.
- `GET /api/ai/health` returns `OK`, `ERROR`, or `NOT_CONFIGURED` for OpenAI, Gemini, and Claude.
- `GET /api/ai/usage?limit=100` requires an Administrator or Manager access token.

Usage records include provider, model, prompt/completion tokens, estimated USD cost, latency, status, timestamp, and conversation ID. Apply migrations 005 and 006 before using the gateway.
