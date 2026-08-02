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
