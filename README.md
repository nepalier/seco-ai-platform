# SECO AI Platform

A production-ready Express MVC starter for the SECO AI Platform.

## Stack

- Node.js 22+
- Express 5
- CommonJS
- MySQL via `mysql2/promise`
- Winston logging
- JWT middleware via `jsonwebtoken`
- Rate limiting with `express-rate-limit`
- cPanel-compatible hosting pattern

## Project structure

```text
app.js
config/
controllers/
docs/
middleware/
models/
routes/
services/
tests/
```

## Installation

```bash
npm install
```

## Environment setup

Copy the example file and update secrets:

```bash
copy .env.example .env
```

Required variables include:

- `PORT`
- `APP_NAME`
- `APP_ENV`
- `JWT_SECRET`
- `DB_HOST`
- `DB_PORT`
- `DB_NAME`
- `DB_USER`
- `DB_PASS`

## Running

Start the server:

```bash
npm start
```

Development mode:

```bash
npm run dev
```

## Core endpoints

- `GET /` — root status payload
- `GET /health` — health check
- `GET /api/status` — API status
- `POST /auth/login` — login placeholder
- `GET /admin/dashboard` — admin placeholder
- `POST /chat/message` — chat placeholder
- `GET /knowledge/search` — knowledge placeholder

## Security notes

- JWT authentication middleware reads a Bearer token from the `Authorization` header.
- Expired tokens return `403`.
- Invalid tokens return `401`.
- All failures are logged through Winston.

## Documentation

- [docs/API.md](docs/API.md)
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

## Step 3: authentication setup

Run `database/migrations/*.sql` in numeric order and then `npm run seed`. The idempotent seed creates Administrator, Support, Manager, and Customer roles and the default `admin@seco.com.np` account. Its initial `Admin@123` password is bcrypt-hashed at runtime and never stored as plaintext; change it after first login.

Authentication endpoints are `/auth/login`, `/auth/refresh`, `/auth/logout`, and `/auth/change-password`. Role-protected CRUD is under `/api/users`; Administrator and Manager may use it. Refresh tokens are stored only as SHA-256 digests, rotated on refresh, and revoked on logout or password change.

For cPanel, choose Node.js 22, set `app.js` as the startup file, copy the variables from `.env.example`, run `npm ci --omit=dev`, apply migrations and seed, then restart the application.

## Step 4: customer chat widget

Apply `database/migrations/004_create_customer_chat.sql`, then embed the production loader with one script. It discovers and loads its stylesheet and SDK automatically:

```html
<script src="https://support.example.com/widget/widget.js"></script>
<script>
  SECOChat.init({
    apiBaseUrl: 'https://support.example.com',
    title: 'SECO AI Assistant',
    logoUrl: 'https://support.example.com/images/seco-logo.png'
  });
</script>
```

Or use a literal single tag with automatic initialization:

```html
<script src="https://support.example.com/widget/widget.js" data-auto-init="true" data-api-url="https://support.example.com" defer></script>
```

For a strict Content Security Policy, use the data-attribute form or host initialization in an external JavaScript file. The SDK exposes `SECOChat.init()`, `open()`, `close()`, `send(message)`, and `destroy()`. It stores the visitor UUID, current conversation, and up to ten session IDs in `localStorage`; messages remain authoritative in MySQL and are restored from the API.

The widget expects these public JSON endpoints:

- `POST /api/chat/start` with `{ "visitorId": "uuid" }`
- `POST /api/chat/message` with `{ "conversationId": "id", "visitorId": "uuid", "message": "text" }`
- `GET /api/chat/history/:conversationId?visitorId=uuid`

The backend implements these endpoints using the standard `{ "success": true, "message": "...", "data": {} }` envelope. It is AI-agnostic; Step 5 can replace the neutral acknowledgement inside `ConversationService` without changing the widget.
