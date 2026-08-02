/**
 * Architecture overview for the SECO AI Platform.
 * @module docs/ARCHITECTURE
 */

# Architecture Overview

## Overview

The SECO AI Platform is implemented as a CommonJS Express MVC application designed for Node.js 22+ and cPanel-compatible hosting.

## Runtime Stack

- Node.js 22+
- Express 5
- CommonJS
- MySQL via `mysql2/promise`
- Winston for structured logging
- JWT via `jsonwebtoken`
- `dotenv` for environment-driven configuration

## MVC Structure

```text
app.js
config/
controllers/
middleware/
models/
routes/
services/
```

## Request Lifecycle

1. Incoming HTTP request enters the Express application.
2. Security middleware applies rate limiting, Helmet, CORS, body parsing, and request logging.
3. Route handlers dispatch to controller actions.
4. Controllers call services. Service calls may use model access or external AI providers.
5. Responses follow the standard JSON envelope.
6. Errors are centralized in the global error middleware.

## Core Directories

### `config/`

Contains environment configuration, logger initialization, AI config, and database pooling.

### `controllers/`

Receives HTTP requests and creates responses.

### `middleware/`

Contains authentication, authorization, validation, request logging, rate limiting, response helpers, and the global error handler.

### `models/`

Represents empty persistence model shells for future ORM or raw SQL integration.

### `services/`

Contains the AI provider placeholder services and knowledge service placeholder.

### `routes/`

Defines the route tree for health, auth, admin, chat, knowledge, and API endpoints.

## Deployment Considerations

- Use environment variables instead of hardcoded secrets.
- Keep the runtime small and cPanel-friendly.
- Avoid Docker dependencies.
- Keep all source JavaScript-only for compatibility.

## Future Extensions

- Add MySQL repository layer with model-specific queries.
- Replace placeholder AI provider services with real SDK integrations.
- Add JWT login issuance and refresh-token support.
