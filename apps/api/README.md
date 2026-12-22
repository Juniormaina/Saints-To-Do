# Saints To-Do BACK END DOCUMENTATION

This document describes the implemented NestJS backend, its PostgreSQL data
model, and the API contract used by the frontend. Unless noted otherwise, API
routes are prefixed with `/api`. The API is JSON over HTTP and uses cookie-based
sessions.

## Architecture

The API Back-end is a NestJS application running on the Express platform adapter.
`src/app.ts` creates a configured application for both the server and tests;
`src/main.ts` starts the HTTP listener. When `apps/web/dist` exists, the same
process also serves the web app (`src/lib/web-app.ts`): page routes return
`index.html`, while `/api` and `/health` stay with the API. The code is grouped by feature:

```text
src/
├── config/                 # Validated runtime environment
├── lib/                    # Prisma provider, validation pipe, shared middleware
├── middleware/             # Origin/body parsing and exception handling
└── modules/
    ├── auth/               # Credentials, sessions, auth guard and user decorator
    ├── lists/              # List routes, schemas and database service
    └── items/              # Item routes, schemas and database service
prisma/
├── migrations/             # Versioned PostgreSQL schema changes
├── schema.prisma           # Data model
└── seed.ts                 # Repeatable judge account and sample data
test/                       # API end-to-end tests
```

Controllers validate HTTP inputs and pass the verified user's ID to feature
services. Services use Prisma's query API. `PrismaService` owns the single
PrismaClient instance and PostgreSQL adapter. The pool is configured for up to
10 connections with a 5-second connection timeout.

### Request processing and security

- Helmet sets HTTP security headers. Responses include
  `Cache-Control: no-store`, except the web app's static files; its hashed
  assets are cached for a year.
- CORS allows the configured `WEB_ORIGIN` and credentials. The frontend must
  send fetch requests with `credentials: 'include'` to use the session cookie.
- `POST`, `PATCH`, and `DELETE` requests under `/api` must have an `Origin`
  equal to `WEB_ORIGIN`. Requests with a body must use
  `Content-Type: application/json`.
- JSON request bodies are limited to 10 KB. Zod schemas reject unknown fields
  and validate resource IDs as UUIDs.
- Auth routes are limited to 10 requests per IP per 15 minutes. Other API routes
  are limited to 300 requests per IP per 15 minutes. The in-memory limiter is
  process-local; use a shared rate-limit store if running multiple API
  instances. The auth limit also counts `GET /api/auth/me`, which the web app
  calls on every page load.
- `TRUST_PROXY_HOPS` configures Express proxy trust. Set it to the actual
  number of trusted proxies in front of the API.

The session cookie is HttpOnly, SameSite=Lax, and has a seven-day lifetime. In
production it is named `__Host-session` and has the Secure attribute; in local
HTTP development it is named `session` without Secure. The API stores only a
SHA-256 hash of the 32-byte random session token. Protected requests look up
the session and check expiry. Expired sessions are removed during startup, on
expiry checks, and by an hourly cleanup timer.

Use a frontend and API deployment whose browser cookie context supports the
configured SameSite=Lax policy. CORS alone does not make cookies available to
unrelated cross-site domains.

### Authentication and data isolation

The user ID used by list and item services comes only from the verified session
cookie. The API does not accept an owner ID from the request body, query, or
path. List operations include both the list ID and user ID in the database
operation. Item operations scope items through their parent list's user ID.
Missing and other-user resources use the same 404 response.

Passwords are not trimmed or otherwise normalized. They must be 12–128 Unicode
code points and are hashed with Argon2id using 19 MiB memory, two iterations,
and parallelism one. Unknown-user login attempts perform a dummy password
verification and use the same public message as a wrong password.

## Database architecture

Prisma ORM 7 manages PostgreSQL schema and migrations. The Prisma 7 CLI
configuration is `prisma.config.ts`; the generated client is written to
`src/generated/prisma/` and is ignored by Git. Apply schema changes by creating
and committing migrations, then use `prisma migrate deploy` in release
environments.

| Model     | Fields                                                                                        | Relationships and constraints                                               |
| --------- | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `User`    | `id` UUID primary key; unique `email`; `passwordHash`; `createdAt`                            | Owns sessions and lists; deleting a user cascades to both.                  |
| `Session` | `id` UUID primary key; unique `tokenHash`; `userId`; `expiresAt`; `createdAt`                 | Belongs to a user with cascade delete. Indexes on `userId` and `expiresAt`. |
| `List`    | `id` UUID primary key; `name`; `userId`; `createdAt`; `updatedAt`                             | Belongs to a user with cascade delete. Index on `userId`.                   |
| `Item`    | `id` UUID primary key; `text`; `isDone` (default `false`); `listId`; `createdAt`; `updatedAt` | Belongs to a list with cascade delete. Index on `listId`.                   |

User email is trimmed and lowercased before registration and login. A list name
is trimmed and limited to 1–100 characters. Item text is trimmed and limited
to 1–500 characters. Each user can have at most 100 lists; each list can have
at most 500 items. List and item creation checks their caps inside serializable
transactions, with bounded retries on serialization conflicts.

`GET /api/lists` returns all of the current user's lists with `openCount`
(items where `isDone` is false), calculated as a relation count in the list
query. Items are ordered with open items first, then by `createdAt` and ID.

## API contract

All successful JSON response dates are ISO-8601 strings. For browser clients,
use `credentials: 'include'` on requests so the browser sends and receives the
HttpOnly session cookie. The browser supplies the `Origin` header on mutations;
non-browser clients must set it explicitly.

### Health

| Method and path | Authentication | Success                     |
| --------------- | -------------- | --------------------------- |
| `GET /health`   | No             | `200`, `{ "status": "ok" }` |

This endpoint reports that the HTTP application is responding; it does not
check database readiness.

### Authentication

| Method and path           | Authentication | Request                                                                   | Success                                                                  |
| ------------------------- | -------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `POST /api/auth/register` | No             | `{ "email": "person@example.com", "password": "at least 12 characters" }` | `201`, public user `{ id, email, createdAt }`, sets session cookie       |
| `POST /api/auth/login`    | No             | Same fields as register                                                   | `200`, public user `{ id, email, createdAt }`, sets a new session cookie |
| `POST /api/auth/logout`   | No             | No body required                                                          | `204`, deletes the presented session if valid and clears the cookie      |
| `GET /api/auth/me`        | Yes            | None                                                                      | `200`, public user `{ id, email, createdAt }`                            |

The API never returns `passwordHash` or the raw session token. Login returns
`401 INVALID_CREDENTIALS` with `Email or password is incorrect.` for either an
unknown email or a wrong password. Logout is idempotent and clears the cookie
even if no valid session is present.

### Lists

| Method and path             | Request              | Success                                           |
| --------------------------- | -------------------- | ------------------------------------------------- |
| `GET /api/lists`            | None                 | `200`, array of list records with `openCount`     |
| `POST /api/lists`           | `{ "name": "Home" }` | `201`, created list record                        |
| `PATCH /api/lists/:listId`  | `{ "name": "Work" }` | `200`, updated list record                        |
| `DELETE /api/lists/:listId` | None                 | `204`, deletes the list and cascades to its items |

A list record has `id`, `name`, `userId`, `createdAt`, and `updatedAt`; records
from `GET /api/lists` also have `openCount`. Create and rename require exactly
one `name` field. Invalid UUIDs or names return `400`.

### Items

| Method and path                 | Request                                                            | Success                             |
| ------------------------------- | ------------------------------------------------------------------ | ----------------------------------- |
| `GET /api/lists/:listId/items`  | None                                                               | `200`, item array, open items first |
| `POST /api/lists/:listId/items` | `{ "text": "Buy groceries" }`                                      | `201`, created item                 |
| `PATCH /api/items/:itemId`      | `{ "text": "Updated task" }`, `{ "isDone": true }`, or both fields | `200`, updated item                 |
| `DELETE /api/items/:itemId`     | None                                                               | `204`, deletes the item             |

An item record has `id`, `text`, `isDone`, `listId`, `createdAt`, and
`updatedAt`. An update must contain at least one of `text` or `isDone`; unknown
fields are rejected. Invalid UUIDs, empty text, or invalid updates return
`400`.

### Error responses

Errors use the same JSON shape:

```json
{
  "error": {
    "code": "INVALID_INPUT",
    "message": "The request is invalid.",
    "fields": {}
  }
}
```

`fields` maps invalid field names to arrays of messages. Codes and typical
statuses are:

| Status | Codes                                                                                                                  | Meaning                                                       |
| ------ | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `400`  | `INVALID_INPUT`                                                                                                        | Invalid JSON, body content type, or schema input              |
| `401`  | `UNAUTHENTICATED`, `INVALID_CREDENTIALS`                                                                               | Missing/invalid/expired session or invalid login              |
| `403`  | `ORIGIN_REJECTED`                                                                                                      | Mutation origin is missing or not configured                  |
| `404`  | `NOT_FOUND`                                                                                                            | Resource does not exist or is not owned by the user           |
| `409`  | `EMAIL_ALREADY_REGISTERED`, `LIST_LIMIT_REACHED`, `ITEM_LIMIT_REACHED`, `LIST_CREATE_CONFLICT`, `ITEM_CREATE_CONFLICT` | Duplicate account, resource cap, or retryable create conflict |
| `429`  | `RATE_LIMITED`                                                                                                         | Route rate limit reached                                      |
| `500`  | `INTERNAL_ERROR`                                                                                                       | Unexpected server error; internal details are not returned    |

## Configuration

The API validates its environment at startup. The root `.env.example` contains
local development values; do not use them for production.

| Variable              | Required                                | Purpose                                                          |
| --------------------- | --------------------------------------- | ---------------------------------------------------------------- |
| `DATABASE_URL`        | Yes                                     | PostgreSQL URL for normal runtime and migrations                 |
| `TEST_DATABASE_URL`   | When `NODE_ENV=test`                    | Separate test database URL; database name must end in `_test`    |
| `NODE_ENV`            | No; defaults to `development`           | `development`, `test`, or `production`; controls cookie settings |
| `API_PORT`            | No; defaults to `3000`                  | HTTP listen port, 1–65535                                        |
| `PORT`                | No; set by Render                       | Overrides `API_PORT`                                             |
| `WEB_ORIGIN`          | No; defaults to `http://localhost:5173` | Exact allowed frontend origin for CORS and mutation checks       |
| `TRUST_PROXY_HOPS`    | No; defaults to `0`                     | Number of trusted reverse proxy hops, 0–10                       |
| `RENDER_EXTERNAL_URL` | No; set by Render                       | Used as `WEB_ORIGIN` when that is unset                          |
| `JUDGES_PASSWORD`     | For seed only                           | Password for the repeatable judge account; 12–128 characters     |

## Local development and commands

From the repository root:

```bash
npm ci
cp .env.example .env
npm run db:up
npm run db:generate
npm run db:migrate
npm run dev:api
```

The frontend origin defaults to `http://localhost:5173`. Start the frontend in
a separate terminal with `npm run dev:web`. To seed the local database, set a
non-production password in the local environment and run:

```bash
JUDGES_PASSWORD='a-local-password-with-12-or-more-chars' npm run db:seed --workspace @saints/api
```

Useful checks:

```bash
npm run format:check
npm run lint
npm test
npm run test:e2e
npm run build
```

The API test suite migrates and uses `TEST_DATABASE_URL`, never the normal
`DATABASE_URL`.

## Production release notes

The repository deploys to Render with Supabase PostgreSQL; follow the steps in
the [root README](../../README.md#deployment). `render.yaml` sets:

| Step   | Command                                                                         |
| ------ | ------------------------------------------------------------------------------- |
| Build  | `npm ci --include=dev && npm run build`                                         |
| Start  | `npm run db:migrate:deploy -w @saints/api && npm run start:prod -w @saints/api` |
| Health | `GET /health`                                                                   |

Migrations run at start because Render's free plan has no pre-deploy step.
`TRUST_PROXY_HOPS` is set to `1`; confirm rate limiting treats different clients
separately on the live service. The rate limiter uses in-memory state and
assumes a single API instance.
