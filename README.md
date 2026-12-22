# Saints To-Do

Saints To-Do is a team-built task management web application for personal lists
and tasks. Accounts, private lists and tasks work end to end: the React app
talks to the NestJS API, which stores data in PostgreSQL.

## Features

- Email and password registration, login, logout, and seven-day sessions.
- Private lists you can create, rename and delete, with open-task counts.
- Tasks you can create, edit, complete, reopen, delete, filter and search.
- Server-side authorization, so users can only access their own data.
- Input validation, rate limiting and confirmation before deleting.

## Technology

- Frontend: React, TypeScript, Vite, and Tailwind CSS.
- Backend: NestJS and TypeScript.
- Database: PostgreSQL with Prisma ORM.
- Tests: Vitest and Supertest.
- Package manager: npm workspaces.
- Hosting: Render, with Supabase PostgreSQL.

## Repository structure

```text
.
├── apps/
│   ├── api/                 # NestJS API and Prisma schema
│   └── web/                 # React/Vite frontend
├── packages/
│   └── shared/              # Reserved for shared contracts when needed
├── docs/                    # Technical decisions and project notes
├── .github/
│   ├── workflows/ci.yml
│   └── pull_request_template.md
├── .env.example
├── docker-compose.yml
├── render.yaml              # Render Blueprint
├── CONTRIBUTING.md
└── README.md
```

The shared folder is intentionally not an empty npm package. Add a workspace
package there when the frontend and backend have real contracts to share.

## Team

| Contributor         | Responsibility                      |
| ------------------- | ----------------------------------- |
| Junior Antony Maina | Full-Stack Engineering Lead         |
| Sam Okello          | Backend Development                 |
| Allison Rwamba      | UI/UX and Frontend Development      |
| Namvula Hamisi      | Frontend Implementation and Testing |
| Innocent Mbedegwana | Quality Assurance and Documentation |

## Development setup

Requirements:

- Node.js 20.19 or newer (Node.js 22 LTS recommended).
- npm 9 or newer.
- Docker with the Docker Compose plugin, or a local PostgreSQL server.

1. Clone the repository and install dependencies:

   ```bash
   git clone https://github.com/Juniormaina/Saints-To-Do.git
   cd Saints-To-Do
   npm install
   ```

2. Create your local environment file:

   ```bash
   cp .env.example .env
   ```

   `.env` is ignored by Git. The example values are for local development only;
   replace them as appropriate for your own PostgreSQL installation.

3. Start the local PostgreSQL database if using Docker:

   ```bash
   npm run db:up
   ```

4. Generate the Prisma client and apply the database schema:

   ```bash
   npm run db:generate
   npm run db:migrate
   ```

   The Prisma schema is at `apps/api/prisma/schema.prisma`. It defines users,
   sessions, lists and tasks.

## Run locally

In separate terminals, start the API and frontend:

```bash
npm run dev:api
npm run dev:web
```

The API listens on `http://localhost:3000` and the Vite development server on
`http://localhost:5173`. Root `.env` settings can override the API port,
frontend origin, database URL, and frontend API base URL. Passwords must be
12–128 characters.

API routes and data models are described in
[apps/api/README.md](./apps/api/README.md), and the overall design in
[docs/architecture.md](./docs/architecture.md).

## Checks and tests

```bash
npm run format:check
npm run lint
npm test
npm run build
```

Run API end-to-end tests with `npm run test:e2e`. Both test commands need the
test database named by `TEST_DATABASE_URL`. The web app has no automated tests
yet. CI runs these checks, a production dependency audit and a Docker Compose
validation.

## Collaboration

Use `develop` for integration and create focused feature/fix branches from it.
Open reviewed pull requests targeting `develop`; promote release-ready changes
to `main` through a pull request. Read [CONTRIBUTING.md](./CONTRIBUTING.md) for
the full workflow. Branch protection and required reviews must be enabled in
GitHub by a repository administrator.

## Deployment

`render.yaml` defines one web service that serves both the API and the web app,
backed by Supabase PostgreSQL.

1. In Supabase, create a project in an EU region close to Frankfurt. Under
   **Connect**, copy the **Session pooler** string (port 5432) and append
   `?uselibpqcompat=true&sslmode=require`. This encrypts the connection but does
   not verify the server certificate.
2. In Render, choose **New > Blueprint**, pick this repository and the `main`
   branch, and paste the string as `DATABASE_URL` when asked. `render.yaml` must
   already be on the branch you pick.
3. Each start applies pending migrations before the server boots. Check
   `/health`, then register an account on the service URL.

Render redeploys when CI checks pass. `WEB_ORIGIN` defaults to the Render URL;
set it if you add a custom domain. The free service sleeps when idle, so the
first request afterwards is slow. Production cookies use the `__Host-session`
name and require HTTPS. Never use local example credentials in production.

### Judge account

Seeding is a separate, manual step. From your own machine, after
`npm ci`, set `DATABASE_URL` to the production string and `JUDGES_PASSWORD` to a
12–128 character secret, then run:

```bash
cd apps/api
npx prisma generate
npx prisma db seed
```

The seed can be repeated: it upserts `judges@example.com`, hashes the supplied
password with Argon2id, and refreshes the `Judge's Demo List` with one completed
and one open item. Reseeding replaces the items in that demo list. Do not put
the password in source control or command history.
